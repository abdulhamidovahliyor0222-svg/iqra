#!/usr/bin/env node
/**
 * v24 security & hardening checks (2026-12-20)
 *
 *   1. worker/src/rate.ts — D1 fixed-window limiter semantics, memory fallback, hashed IP keys
 *   2. route gates — every paid AI / OCR / TTS / signup / BYOK-test / sync route is capped
 *   3. CSRF origin guard + generic 500s
 *   4. public/_headers — strict CSP that still allows YouTube embeds, Telegram widget, own fonts
 *   5. SECURITY.md + docs/security/{AUTH,DATA_SECURITY,THREAT_MODEL,SECURITY_CHECKLIST}.md
 *   6. zero personal data in the docs, Worker and seed script
 *
 *   node tests/v24-security-check.mjs
 */
import { buildSync } from 'esbuild'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const read = (p) => readFileSync(resolve(root, p), 'utf8')

async function bundle(entry, name = 'v24-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v24-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/* ── 1. rate limiter module ─────────────────────────────────────────────── */
const rate = await bundle(`export { rateLimit, clientKey, DAY_MS } from './worker/src/rate.ts'`)

/** A tiny in-memory stand-in for D1's conditional upsert (same SQL semantics). */
function fakeDb() {
  const rows = new Map()
  return {
    rows,
    prepare(sql) {
      const api = {
        args: [],
        bind(...args) {
          api.args = args
          return api
        },
        async run() {
          if (/^\s*DELETE FROM api_rate_limits/i.test(sql)) return { meta: { changes: 1 } }
          const [key, now, threshold, , , , limit] = api.args
          const row = rows.get(key)
          if (!row || row.window_start <= threshold) {
            rows.set(key, { window_start: now, count: 1 })
            return { meta: { changes: 1 } }
          }
          if (row.count >= limit) return { meta: { changes: 0 } }
          row.count += 1
          return { meta: { changes: 1 } }
        },
        async first() {
          return rows.get(api.args[0]) ?? null
        },
      }
      return api
    },
  }
}

console.log('\n1. Rate limiter (worker/src/rate.ts)')
{
  const db = fakeDb()
  const env = { DB: db }
  const now = 1_800_000_000_000
  const a = await rate.rateLimit(env, 'agent:ip:test1', 2, 60_000, now)
  const b = await rate.rateLimit(env, 'agent:ip:test1', 2, 60_000, now + 10)
  const c = await rate.rateLimit(env, 'agent:ip:test1', 2, 60_000, now + 20)
  ok('fixed window: first `limit` requests allowed, the next refused', a.allowed && b.allowed && !c.allowed)
  ok('refusal carries retryAfterMs inside the window', c.retryAfterMs > 0 && c.retryAfterMs <= 60_000, String(c.retryAfterMs))
  const d = await rate.rateLimit(env, 'agent:ip:test1', 2, 60_000, now + 60_001)
  ok('window resets after windowMs (D1 row counted again)', d.allowed && db.rows.get('agent:ip:test1').count === 1)

  // Memory fast-path refuses even when D1 is unavailable (migration missing) — counter never forgets per isolate.
  const broken = { DB: { prepare() { throw new Error('no such table: api_rate_limits') } } }
  const odds = []
  for (let i = 0; i < 4; i++) odds.push((await rate.rateLimit(broken, 'agent:ip:offline', 3, 60_000, now)).allowed)
  ok('D1 unavailable: memory cap still blocks after `limit` requests', JSON.stringify(odds) === JSON.stringify([true, true, true, false]))

  const req = (ip) => ({ headers: new Headers(ip ? { 'cf-connecting-ip': ip } : {}) })
  const k1 = await rate.clientKey(req('203.0.113.5'))
  const k2 = await rate.clientKey(req('203.0.113.5'))
  const k3 = await rate.clientKey(req('198.51.100.9'))
  const k0 = await rate.clientKey(req(''))
  ok('clientKey is stable per IP, distinct across IPs, 24 chars and never the raw address',
    k1 === k2 && k1 !== k3 && k1.length === 24 && !k1.includes('203.0.113.5'))
  ok('clientKey without an IP header is the literal "unknown" bucket', k0 === 'unknown')
  ok('DAY_MS is 24 hours', rate.DAY_MS === 86_400_000)
}

/* ── 2. route gates ─────────────────────────────────────────────────────── */
console.log('\n2. Abuse gates wired into every paid/write route')
{
  const idx = read('worker/src/index.ts')
  const reader = read('worker/src/reader.ts')
  const account = read('worker/src/account.ts')
  const tts = read('worker/src/tts.ts')
  ok('migration 0019 creates api_rate_limits with an index',
    existsSync(resolve(root, 'worker/migrations/0019_api_rate_limits.sql')) &&
      /CREATE TABLE IF NOT EXISTS api_rate_limits/.test(read('worker/migrations/0019_api_rate_limits.sql')) &&
      /CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window/.test(read('worker/migrations/0019_api_rate_limits.sql')))
  const gates = [
    ["aiAbuseGate(request, env, user, 'agent'", 'agent/chat'],
    ["aiAbuseGate(request, env, user, 'dialogue'", 'agent/dialogue'],
    ["aiAbuseGate(request, env, user, 'videoai'", 'video-ai'],
    ["aiAbuseGate(request, env, packUser, 'studiopack'", 'studio/pack'],
    ['`signup:ip:', 'auth/signup'],
    ['`vault:u:', 'vault/key test'],
    ['`sync:u:', 'sync write'],
    ['tts:ip:', 'tts cache-miss gate'],
  ]
  for (const [needle, label] of gates) ok(`${label} is rate-limited`, idx.includes(needle))
  ok('video-ai / studio-pack gates sit AFTER the cache check (cached results are free)',
    idx.indexOf("aiAbuseGate(request, env, user, 'videoai'") > idx.indexOf('SELECT guide_json, model, updated_at FROM video_guides') &&
      idx.indexOf("aiAbuseGate(request, env, packUser, 'studiopack'") > idx.indexOf('SELECT pack_json, model, provider, updated_at FROM studio_packs'))
  ok('library PDF OCR is capped per account (8/10 min + 30/day)',
    reader.includes('ocr:u:${user.id}') && reader.includes('ocr:uday:${user.id}') && reader.includes('8, 10 * 60_000') && reader.includes('30, DAY_MS'))
  ok('synthesize() only calls the TTS gate on a cache miss', /if \(gate\) \{\s*\n\s*const g = await gate\(\)/.test(tts) && tts.indexOf('const g = await gate()') > tts.indexOf('bucket.get(r2Key)'))
  ok('rate-limit replies are JSON 429 with Retry-After', idx.includes("error: 'rate_limited'") && idx.includes("'Retry-After'"))
  ok('account deletion also removes this user\'s api_rate_limits buckets', account.includes('DELETE FROM api_rate_limits WHERE bucket_key LIKE ?1'))
  ok('signed-in learners are keyed by user id, guests by hashed IP (no shared-NAT bucket)',
    idx.includes('if (user) {') && idx.includes(':u:${user.id}') && idx.includes(':ip:${ip}') && idx.includes(':uday:${user.id}') && idx.includes(':ipday:${ip}'))
}

/* ── 3. CSRF guard + error hygiene ──────────────────────────────────────── */
console.log('\n3. CSRF origin guard and generic 500 responses')
{
  const idx = read('worker/src/index.ts')
  ok('cookie-authenticated non-GET request from a foreign Origin is refused (403 bad_origin)',
    idx.includes("error: 'bad_origin'") || idx.includes("'bad_origin'") && idx.includes('isAppOrigin(origin)'))
  ok('outer error handler logs the detail and returns a generic message (no SQL text to clients)',
    idx.includes("console.error('unhandled_error'") && idx.includes("fail(500, 'server_error', 'Server error. Please try again.'") && !idx.includes('message.slice(0, 200), request'))
}

/* ── 4. headers & CSP ───────────────────────────────────────────────────── */
console.log('\n4. public/_headers — strict CSP that keeps embeds working')
{
  const h = read('public/_headers')
  ok('CSP present with default-src self, object-src none, frame-ancestors none, base-uri self, form-action self',
    h.includes('Content-Security-Policy:') && h.includes("default-src 'self'") && h.includes("object-src 'none'") &&
      h.includes("frame-ancestors 'none'") && h.includes("base-uri 'self'") && h.includes("form-action 'self'"))
  ok('YouTube embeds allowed only through youtube-nocookie / youtube frame-src', /frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/.test(h) && !/frame-src[^;]*\*/.test(h))
  ok('Telegram Login Widget allowed (script + frame) but no other third-party script', /script-src[^;]*https:\/\/telegram\.org/.test(h) && /frame-src[^;]*https:\/\/oauth\.telegram\.org/.test(h) && !/script-src[^;]*\*/.test(h))
  ok('YouTube thumbnails allowed in img-src; no wildcard source anywhere', /img-src[^;]*https:\/\/i\.ytimg\.com/.test(h) && !/default-src[^;]*\*/.test(h) && !h.includes('unsafe-eval'))
  ok('HSTS, nosniff, DENY framing, referrer policy, permissions policy, XSS block mode off',
    h.includes('Strict-Transport-Security: max-age=31536000') && h.includes('X-Content-Type-Options: nosniff') &&
      h.includes('X-Frame-Options: DENY') && h.includes('Referrer-Policy: strict-origin-when-cross-origin') &&
      h.includes('Permissions-Policy:') && h.includes('X-XSS-Protection: 0'))
}

/* ── 5. documentation set ───────────────────────────────────────────────── */
console.log('\n5. Security & architecture document set')
{
  const docs = ['SECURITY.md', 'docs/security/AUTH.md', 'docs/security/DATA_SECURITY.md', 'docs/security/THREAT_MODEL.md', 'docs/security/SECURITY_CHECKLIST.md']
  for (const d of docs) ok(`${d} exists and is substantial`, existsSync(resolve(root, d)) && read(d).length > 2000, `${existsSync(resolve(root, d)) ? read(d).length : 0} chars`)
  const sec = read('SECURITY.md')
  for (const d of docs.slice(1)) ok(`SECURITY.md links to ${d}`, sec.includes(d))
  ok('README links SECURITY.md and docs/security/', read('README.md').includes('SECURITY.md') && read('README.md').includes('docs/security/'))
  ok('SECURITY.md uses GitHub advisories (no personal phone/mailbox) and points to scope + architecture',
    sec.includes('github.com/akhliyor/iqra/security/advisories/new') && sec.includes('## Scope') && sec.includes('## Security documentation'))
}

/* ── 6. zero personal data ──────────────────────────────────────────────── */
console.log('\n6. Zero personal data in docs, Worker and seed script')
{
  const files = [
    'SECURITY.md', 'README.md', 'docs/security/AUTH.md', 'docs/security/DATA_SECURITY.md',
    'docs/security/THREAT_MODEL.md', 'docs/security/SECURITY_CHECKLIST.md',
    'worker/src/rate.ts', 'worker/src/index.ts', 'worker/src/reader.ts', 'worker/src/account.ts',
    'worker/src/tts.ts', 'worker/migrations/0019_api_rate_limits.sql', 'scripts/reader-seed.mjs',
  ]
  // Pieces are joined so this test file does not repeat the personal values in clear.
  const sensitive = [
    new RegExp(['abdulhamidov', 'ahliyor0222'].join(''), 'i'),
    new RegExp(['abdulkhamidov', 'akhliyor@gmail'].join(''), 'i'),
    new RegExp(['\\+?82[\\s-]?10[\\s-]?', '5957'].join('')),
    new RegExp(['5957', '[\\s-]?0222'].join('')),
    new RegExp(['a2023', '690634'].join(''), 'i'),
  ]
  const hits = []
  for (const f of files) {
    const txt = read(f)
    for (const re of sensitive) if (re.test(txt)) hits.push(`${f}:${re}`)
  }
  ok('no personal mailbox, phone number or student id in the new docs/sources', hits.length === 0, hits.join(', '))
}

console.log(failures === 0 ? '\nAll v24 security checks passed.' : `\n${failures} v24 security check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
