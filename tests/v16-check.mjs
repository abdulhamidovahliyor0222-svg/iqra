#!/usr/bin/env node
/**
 * v16 checks — KIIP 2027 D-Day, Oral Rubric Coach, 81/85 gap calculator, textbook map,
 * unified identities migration, link tokens and the security/speed hardening.
 *
 *   node tests/v16-check.mjs
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

function bundle(entry, name = 'v16-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"VITE_API_URL":""}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v16-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

const app = await bundle(`
export * from './src/data/kiip2027.ts'
export * from './src/data/oralRubric.ts'
export * from './src/data/textbooks.ts'
export * from './src/lib/kiipScore.ts'
export * from './src/lib/plans.ts'
export { ORAL_SETS } from './src/data/oral.ts'
`)
const worker = await bundle(
  `
export { makeLinkToken, parseLinkToken, LINK_TOKEN_TTL_MS, linkSecret } from './worker/src/auth.ts'
export { isAppOrigin, CANONICAL_ORIGIN, SECURITY_HEADERS } from './worker/src/http.ts'
export { REPLY_KEYBOARD, REPLY_KEYBOARD_EN, BOT_COMMANDS, buttonKind, oralCoachText, kiipRoundBadge, replyKeyboard, botReplyLabels, botCommands, makeTelegramOpenToken, parseTelegramOpenToken, telegramOpenUrl, examCountdownLines, botLangOf } from './worker/src/telegramBot.ts'
`,
  'v16-worker-entry.ts',
)

const { KIIP_2027_ROUND1, kiipDdayState, KIIP_STEPS, BUSAN_INSTITUTIONS, KIIP_ELIGIBILITY } = app
const { ORAL_RUBRIC, RUBRIC_BANDS, rubricOf, readRubricOf } = app
const { KIIP_TEXTBOOKS, textbookOf } = app
const { KIIP_GAP, gapReport } = app
const { ORAL_SETS } = app

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/* ── 1 · KIIP 2027 D-Day ─────────────────────────────────────────────────── */
{
  const open = Date.parse('2026-12-22T09:00:00+09:00')
  const close = Date.parse('2026-12-27T00:00:00+09:00')
  ok('registration opens 22 Dec 09:00 KST and closes 26 Dec 24:00 KST (27 Dec 00:00)', KIIP_2027_ROUND1.openAt === open && KIIP_2027_ROUND1.closeAt === close)
  ok('4,175 seats · 15 sites · ₩38,000 · test 2027-01-09', KIIP_2027_ROUND1.seats === 4175 && KIIP_2027_ROUND1.sites === 15 && KIIP_2027_ROUND1.feeKrw === 38000 && KIIP_2027_ROUND1.testDate === '2027-01-09')

  const before = kiipDdayState(Date.parse('2026-12-19T22:25:00+09:00'))
  ok('on 19 Dec 22:25 KST the banner reads D-3 (upcoming)', before.phase === 'upcoming' && before.days === 3 && before.badge === 'D-3', before.badge)
  const dayBefore = kiipDdayState(Date.parse('2026-12-21T22:00:00+09:00'))
  ok('on 21 Dec 22:00 KST it reads D-1', dayBefore.phase === 'upcoming' && dayBefore.days === 1 && dayBefore.badge === 'D-1', dayBefore.badge)
  const sameDay = kiipDdayState(Date.parse('2026-12-22T07:30:00+09:00'))
  ok('on the morning of 22 Dec it reads D-0 with hours left', sameDay.phase === 'upcoming' && sameDay.days === 0 && /D-0 · \d+h/.test(sameDay.badge), sameDay.badge)
  const atOpen = kiipDdayState(open)
  ok('at 22 Dec 09:00 KST it flips to OPEN', atOpen.phase === 'open' && atOpen.badge.startsWith('OPEN'), atOpen.badge)
  const during = kiipDdayState(Date.parse('2026-12-24T12:00:00+09:00'))
  ok('mid-window it is open with 2 days left', during.phase === 'open' && during.days === 2, during.badge)
  const after = kiipDdayState(close + 1)
  ok('after 26 Dec 24:00 KST it is closed and the banner hides', after.phase === 'closed' && after.badge === 'CLOSED')

  ok('steps cover socinet 회원상세정보확인 + 단계배정 and kiiptest.org', KIIP_STEPS.length >= 4 && KIIP_STEPS.some((s) => s.uz.includes('회원상세정보확인') && s.uz.includes('단계배정')) && KIIP_STEPS.some((s) => s.uz.includes('kiiptest.org')))
  ok('every step is bilingual', KIIP_STEPS.every((s) => s.uz.length > 20 && s.en.length > 20))
  ok('Busan guide lists Nam-gu institutions with phones + 1345', BUSAN_INSTITUTIONS.some((i) => i.name.includes('Kyungsung') && i.phone === '051-663-5638') && BUSAN_INSTITUTIONS.some((i) => i.name.includes('Dongmyung') && i.phone === '051-629-3415') && BUSAN_INSTITUTIONS.some((i) => i.phone === '1345') && BUSAN_INSTITUTIONS.some((i) => i.name_ko.includes('평화교회')))
  ok('eligibility says any ARC holder, bilingual', KIIP_ELIGIBILITY.uz[0].includes('ARC') && KIIP_ELIGIBILITY.en[0].includes('ARC') && KIIP_ELIGIBILITY.uz.length === KIIP_ELIGIBILITY.en.length)
}

/* ── 2 · 81/85 gap calculator + oral < 3 override ─────────────────────────── */
{
  const close = gapReport(60, 15)
  ok('60 + 15 = 75 → 6 short of 81, 4 written questions or 2 oral tasks', close.total === 75 && close.pointsTo81 === 6 && close.questionsTo81 === 4 && close.oralTasksTo81 === 2, JSON.stringify({ p: close.pointsTo81, q: close.questionsTo81, o: close.oralTasksTo81 }))
  ok('75 is "close" and neither L5 nor exempt', close.status === 'close' && !close.reachedL5 && !close.reachedExempt)

  const l5 = gapReport(66, 15)
  ok('66 + 15 = 81 reaches Level 5 but not the 85 exemption', l5.total === 81 && l5.reachedL5 && !l5.reachedExempt && l5.status === 'level5' && l5.pointsTo85 === 4)

  const ex = gapReport(65, 20)
  ok('65 + 20 = 85 reaches the exemption (skip Level 5 class)', ex.total === 85 && ex.reachedL5 && ex.reachedExempt && ex.status === 'exempt')

  const over = gapReport(75, 2)
  ok('oral below 3 → automatic Level 0 override, even with 75 written', over.override && over.status === 'override' && !over.reachedL5 && !over.reachedExempt, over.status)
  ok('override message is bilingual and mentions Level 0', /0-daraja|daraja 0/i.test(over.message_uz) && /Level 0/.test(over.message_en))
  ok('oral = 3 lifts the override', !gapReport(75, 3).override && !gapReport(74, 3).override)

  const clamped = gapReport(999, -5)
  ok('inputs clamp to 75 / 0', clamped.written === KIIP_GAP.WRITTEN_MAX && clamped.oral === 0)
  ok('50 written questions × 1.5 = 75 points', KIIP_GAP.WRITTEN_QUESTIONS * KIIP_GAP.POINTS_PER_QUESTION === 75)
  ok('five oral tasks × 5 = 25 points', 5 * KIIP_GAP.ORAL_PER_TASK === 25)
}

/* ── 3 · Oral Rubric Coach data ───────────────────────────────────────────── */
{
  ok('rubric bands explain 3/5 adequate vs 5/5 near-native', RUBRIC_BANDS.length === 2 && RUBRIC_BANDS[0].score === 3 && RUBRIC_BANDS[1].score === 5)
  let covered = true
  for (const set of ORAL_SETS) {
    const read = readRubricOf(set.id)
    if (!read || read.checklist.length < 2 || !read.adequate_uz || !read.native_uz || !read.adequate_en || !read.native_en) covered = false
    for (const t of set.tasks) {
      const r = rubricOf(t.id)
      if (!r) {
        covered = false
        continue
      }
      if (!r.adequate_ko || !r.native_ko || r.adequate_ko === r.native_ko) covered = false
      if (r.native_ko.length <= r.adequate_ko.length) covered = false
      if (!r.adequate_uz || !r.native_uz || !r.adequate_en || !r.native_en || r.checklist.length < 2) covered = false
    }
  }
  ok('every oral prompt (2 reads + 8 tasks) has a 3/5 vs 5/5 pair with a checklist', covered)
  const natives = ORAL_SETS.flatMap((s) => s.tasks.map((t) => rubricOf(t.id).native_ko))
  const quotatives = natives.filter((k) => /다고 (합니다|하니|생각)|ㄴ다고|는다고|다고 하/.test(k)).length
  ok('5/5 answers use indirect speech / quotative (간접화법) in most prompts and connectors in all', quotatives >= 6 && natives.every((k) => /고 |며|는데|서 |니 |면 |아 |어 /.test(k)), `${quotatives}/8 with 간접화법`)
  ok('no personal data in rubric samples', !JSON.stringify(ORAL_RUBRIC).match(/@|[0-9]{10,}|abdul/i))
}

/* ── 4 · Official textbook map 0–5 ────────────────────────────────────────── */
{
  ok('six levels 0–5 in order', KIIP_TEXTBOOKS.length === 6 && KIIP_TEXTBOOKS.every((b, i) => b.level === i))
  ok('levels 0–4 are 한국어와 한국문화, level 5 is 한국사회이해', KIIP_TEXTBOOKS.slice(0, 5).every((b) => b.title_ko.includes('한국어와 한국문화')) && textbookOf(5).title_ko.includes('한국사회이해'))
  ok('every level has an hours/fee line, a bookstore search string and 4+ preview themes', KIIP_TEXTBOOKS.every((b) => b.hours_uz && b.hours_en && b.fee_uz && b.fee_en && b.search.includes('사회통합프로그램') && b.themes.length >= 4 && b.themes.every((t) => t.ko && t.uz && t.en)))
  ok('textbookOf falls back safely', textbookOf(99).level === 0)
}

/* ── 5 · Unified identities: migration, strict origins, headers ──────────── */
{
  const mig = readFileSync(resolve(root, 'worker/migrations/0014_v16.sql'), 'utf8')
  ok('migration 0014 creates user_identities with the 7 brief columns', /CREATE TABLE IF NOT EXISTS user_identities/.test(mig) && ['id', 'user_id', 'provider', 'provider_user_id', 'email', 'display_name', 'created_at'].every((c) => new RegExp(`\\b${c}\\b`).test(mig)))
  ok('unique index on (provider, provider_user_id) + index on user_id', /UNIQUE INDEX[^\n]*idx_user_identities_provider ON user_identities\(provider, provider_user_id\)/.test(mig) && /INDEX[^\n]*idx_user_identities_user ON user_identities\(user_id\)/.test(mig))
  ok('query-audit indexes added (social posts/likes/comments, email_codes, sessions)', ['idx_social_posts_user', 'idx_social_likes_user', 'idx_social_comments_user', 'idx_email_codes_lookup', 'idx_sessions_expires'].every((n) => mig.includes(n)))

  const httpSrc = readFileSync(resolve(root, 'worker/src/http.ts'), 'utf8')
  ok('CORS/OAuth origins are an exact allowlist (no *.pages.dev wildcard)', /APP_ORIGINS = new Set/.test(httpSrc) && !httpSrc.includes('(.+)\\.pages\\.dev') && !httpSrc.includes('([a-z0-9-]+\\.)*pages\\.dev'))
  ok('allowlist holds iqra.useclasspilot.com and the pages.dev alias', worker.isAppOrigin('https://iqra.useclasspilot.com') && worker.isAppOrigin('https://kiip-uzbek-prep.pages.dev'))
  ok('foreign origins are refused (evil.pages.dev, other.useclasspilot.com, http://iqra…)', !worker.isAppOrigin('https://evil.pages.dev') && !worker.isAppOrigin('https://other.useclasspilot.com') && !worker.isAppOrigin('http://iqra.useclasspilot.com') && !worker.isAppOrigin(null))
  ok('security headers: nosniff · X-Frame-Options DENY · referrer strict', worker.SECURITY_HEADERS['X-Content-Type-Options'] === 'nosniff' && worker.SECURITY_HEADERS['X-Frame-Options'] === 'DENY' && worker.SECURITY_HEADERS['Referrer-Policy'] === 'strict-origin-when-cross-origin')
  ok('canonical origin is iqra.useclasspilot.com', worker.CANONICAL_ORIGIN === 'https://iqra.useclasspilot.com')

  const headers = readFileSync(resolve(root, 'public/_headers'), 'utf8')
  ok('_headers: DENY framing + nosniff + referrer + static catalog cache', headers.includes('X-Frame-Options: DENY') && headers.includes('X-Content-Type-Options: nosniff') && headers.includes('Referrer-Policy: strict-origin-when-cross-origin') && headers.includes('/badges/*') && headers.includes('max-age=604800'))

  const indexSrc = readFileSync(resolve(root, 'worker/src/index.ts'), 'utf8')
  ok('worker: identities + link start/unlink routes are wired', indexSrc.includes("'/api/auth/identities'") && indexSrc.includes("'/api/auth/link/start'") && indexSrc.includes("'/api/auth/link/unlink'"))
  ok('worker: Google + Kakao callbacks use resolveIdentity / linkIdentity', indexSrc.includes("resolveIdentity(env, 'google'") && indexSrc.includes("resolveIdentity(env, 'kakao'") && indexSrc.includes('linkIdentity(env, link.userId'))
  ok('worker: uploads validate ext↔mime and magic bytes', indexSrc.includes('file_content_mismatch') && indexSrc.includes('sniffOk(') && indexSrc.includes('EXT_MIME'))

  const secret = 'test-secret'
  const tok = await worker.makeLinkToken(secret, 'user-1', 'google')
  const parsed = await worker.parseLinkToken(secret, tok)
  ok('link token round-trips (userId + provider)', parsed && parsed.userId === 'user-1' && parsed.provider === 'google')
  ok('link token rejects another secret', (await worker.parseLinkToken('other', tok)) === null)
  ok('link token rejects tampering', (await worker.parseLinkToken(secret, `${tok.slice(0, -4)}abcd`)) === null)
  const expired = await worker.makeLinkToken(secret, 'user-1', 'kakao', Date.now() - 20 * 60_000, 60_000)
  ok('link token expires after its TTL', (await worker.parseLinkToken(secret, expired)) === null)
  const wrongProvider = await worker.parseLinkToken(secret, tok)
  ok('token body never contains a dot (safe inside the OAuth state triplet)', !tok.split('~')[0].includes('.'))
  ok('start mode checks provider', wrongProvider.provider === 'google')
}

/* ── 5b · Telegram bot v18 — 6-button persistent menu + matching commands ── */
{
  const kb = worker.REPLY_KEYBOARD
  const flat = kb.keyboard.flat().map((b) => b.text)
  ok('persistent ReplyKeyboardMarkup: resize_keyboard + is_persistent + 6 buttons in 3 rows', kb.resize_keyboard === true && kb.is_persistent === true && kb.keyboard.length === 3 && kb.keyboard.every((r) => r.length === 2) && flat.length === 6, flat.join(' | '))
  ok("UZ buttons: Bugungi reja · So'z mashqi · AI Ustoz · Natijam · KIIP Sinov · Iqra'ni ochish",
    flat[0] === '📅 Bugungi reja' && flat[1] === "🃏 So'z mashqi" && flat[2] === '⚡ AI Ustoz' && flat[3] === '📊 Natijam' && flat[4] === '⏱️ KIIP Sinov' && flat[5] === "🌐 Iqra'ni ochish")
  ok('buttonKind maps every keyboard button to its live handler (UZ)',
    flat.map((t) => worker.buttonKind(t)).join(',') === 'today,words,ai,stats,exam,app')
  const kbEn = worker.REPLY_KEYBOARD_EN
  const flatEn = kbEn.keyboard.flat().map((b) => b.text)
  ok('EN keyboard when the Iqra language is en (same 6 handlers)',
    kbEn.is_persistent === true && flatEn.join('|') === ["📅 Today's plan", '🃏 Word practice', '⚡ AI Ustoz', '📊 My results', '⏱️ KIIP Exam', '🌐 Open Iqra'].join('|') && flatEn.map((t) => worker.buttonKind(t)).join(',') === 'today,words,ai,stats,exam,app')
  ok('bot language follows the Iqra interface language (uz default, en only for en)', worker.botLangOf({ uiLang: 'en' }) === 'en' && worker.botLangOf({ uiLang: 'uz' }) === 'uz' && worker.botLangOf({}) === 'uz')
  ok('ordinary text still falls through to AI Ustoz (not a button)', worker.buttonKind('안녕하세요 선생님') === '' && worker.buttonKind('oral exam tips') === '' && worker.buttonKind('What is my XP?') === '' && worker.buttonKind('AI Ustoz nima?') === '')
  ok('setMyCommands matches the 6-button keyboard + /news: /start /today /words /ai /stats /exam /news /app',
    ['start', 'today', 'words', 'ai', 'stats', 'exam', 'news', 'app'].every((c) => worker.BOT_COMMANDS.some((x) => x.command === c)) && worker.BOT_COMMANDS.length === 8 && worker.BOT_COMMANDS.every((x) => x.description.length > 4) && worker.botCommands('en').every((x) => x.description.length > 4))
  ok('KIIP D-Day badge in the bot: D-3 on 19 Dec, OPEN on 23 Dec, CLOSED after 26 Dec', worker.kiipRoundBadge(Date.parse('2026-12-19T22:25:00+09:00')) === 'D-3' && worker.kiipRoundBadge(Date.parse('2026-12-23T10:00:00+09:00')) === 'OPEN' && worker.kiipRoundBadge(Date.parse('2026-12-27T01:00:00+09:00')) === 'CLOSED')
  const oralMsg = worker.oralCoachText(Date.parse('2026-12-19T22:25:00+09:00'))
  ok('oral coach text: 3/5 vs 5/5 간접화법 + oral <3 override + 22–26 Dec reminder', oralMsg.includes('3/5') && oralMsg.includes('5/5') && oralMsg.includes('간접화법') && oralMsg.includes('0-daraja') && oralMsg.includes('22-dek') && oralMsg.includes('26-dek') && oralMsg.includes('kiiptest.org'))
  const cnt = worker.examCountdownLines(Date.parse('2026-12-20T13:55:00+09:00'))
  ok('/exam countdown: registration D-2 and test D-20', cnt.some((l) => l.includes('D-2') && l.includes('22-dek')) && cnt.some((l) => l.includes('D-20') && l.includes('9-yanvar')), cnt.join(' | '))
  const cntOpen = worker.examCountdownLines(Date.parse('2026-12-23T10:00:00+09:00'))
  ok('/exam countdown: registration OPEN during 22–26 Dec', cntOpen.some((l) => l.includes('OCHIQ')) && cntOpen.some((l) => l.includes('D-17')))
  const secret = 'tg-open-test-secret'
  const env = { SESSION_SECRET: secret }
  const tOpen = await worker.makeTelegramOpenToken(env, 'user-42', Date.parse('2026-12-20T13:00:00+09:00'))
  const parsedOpen = await worker.parseTelegramOpenToken(env, tOpen, Date.parse('2026-12-20T13:30:00+09:00'))
  const openUrl = await worker.telegramOpenUrl(env, 'user-42', Date.parse('2026-12-20T13:00:00+09:00'))
  ok('tg_open signed token: round-trips the user and builds https://iqra.useclasspilot.com/?tg_open=<token>', parsedOpen?.userId === 'user-42' && openUrl.startsWith('https://iqra.useclasspilot.com/?tg_open=') && (await worker.parseTelegramOpenToken(env, decodeURIComponent(openUrl.split('tg_open=')[1]), Date.parse('2026-12-20T13:30:00+09:00')))?.userId === 'user-42')
  ok('tg_open token rejects another secret, tampering and expiry', (await worker.parseTelegramOpenToken({ SESSION_SECRET: 'other' }, tOpen)) === null && (await worker.parseTelegramOpenToken(env, `${tOpen.slice(0, -2)}zz`)) === null && (await worker.parseTelegramOpenToken(env, tOpen, Date.parse('2026-12-20T15:00:00+09:00'))) === null)
  const botSrc = readFileSync(resolve(root, 'worker/src/telegramBot.ts'), 'utf8')
  const indexSrcTg = readFileSync(resolve(root, 'worker/src/index.ts'), 'utf8')
  ok('telegramBot: localized replyKeyboard on /start and replies; setMyCommands wired (UZ + EN)', (botSrc.match(/replyKeyboard\(/g) || []).length >= 2 && botSrc.includes("'setMyCommands'") && botSrc.includes('syncBotCommandsOnce') && botSrc.includes("'/api/telegram/commands'") && botSrc.includes("'/exam'") && botSrc.includes("'/ai'") && botSrc.includes('telegramOpenUrl(env, userId)'))
  ok('worker exposes POST /api/auth/tg-open for the signed bot link', indexSrcTg.includes("'/api/auth/tg-open'") && indexSrcTg.includes('parseTelegramOpenToken') && botSrc.includes('tg_open='))
}

/* ── 6 · UI wiring ────────────────────────────────────────────────────────── */
{
  const bugun = readFileSync(resolve(root, 'src/screens/Bugun.tsx'), 'utf8')
  const sinov = readFileSync(resolve(root, 'src/screens/Sinov.tsx'), 'utf8')
  const oral = readFileSync(resolve(root, 'src/screens/OralExam.tsx'), 'utf8')
  const mashq = readFileSync(resolve(root, 'src/screens/Mashq.tsx'), 'utf8')
  const micro = readFileSync(resolve(root, 'src/screens/MicroTracks.tsx'), 'utf8')
  const settings = readFileSync(resolve(root, 'src/screens/Settings.tsx'), 'utf8')
  const tabbar = readFileSync(resolve(root, 'src/components/TabBar.tsx'), 'utf8')
  ok('Bugun + Sinov mount the KiipDdayBanner', bugun.includes('<KiipDdayBanner variant="full"') && sinov.includes('<KiipDdayBanner variant="compact"'))
  ok('OralExam shows the 3/5 vs 5/5 rubric per prompt and the gap calculator', oral.includes('RubricCompare') && oral.includes('GapCalculator'))
  ok('Sinov KIIP shows GapCalculator + OralRubricCoach', sinov.includes('<GapCalculator') && sinov.includes('<OralRubricCoach'))
  ok('Mashq shows OralRubricCoach (KIIP) + TextbookMap; Hayot Koreyada shows TextbookMap', mashq.includes('<OralRubricCoach') && mashq.includes('<TextbookMap') && micro.includes('<TextbookMap'))
  ok('Settings has the Linked accounts section (Google · KakaoTalk · Telegram · Email)', settings.includes("id=\"ulanish\"") && settings.includes('identity-link-${p}') && settings.includes('identity-unlink-${p}') && settings.includes("['google', 'kakao', 'telegram', 'email'] as const") && settings.includes('linkEmailProvider'))
  const indexTs = readFileSync(resolve(root, 'worker/src/index.ts'), 'utf8')
  const authTs = readFileSync(resolve(root, 'worker/src/auth.ts'), 'utf8')
  ok('#10714 · single-account: active-session auto-link on Google + Kakao start', indexTs.split('#10714 · already signed in on this browser? Attach').length - 1 === 2 && indexTs.includes("makeLinkToken(linkSecret(env), active.id, 'google')") && indexTs.includes("makeLinkToken(linkSecret(env), active.id, 'kakao')"))
  ok('#10714 · single-account: resolveIdentity checks user_identities.email after users.email', authTs.includes('byIdentityEmail') && authTs.includes('WHERE LOWER(i.email) = ?1') && authTs.includes('const found = byEmail ?? byIdentityEmail'))
  ok('#10714 · single-account: ghost accounts merge on link + Email one-tap link route exists', authTs.includes('export async function isGhostAccount') && authTs.includes('export async function mergeAccountInto') && authTs.includes('export async function linkEmailIdentity') && indexTs.includes("'/api/auth/link/email'") && indexTs.includes('linkEmailIdentity(env, user.id)') && authTs.includes('signInWithPassword') && authTs.includes("provider = 'email' AND LOWER(provider_user_id)"))
  ok('Floating dock: 26px outer → 19px active pill + backdrop-blur-2xl', tabbar.includes('con-dock') && tabbar.includes('con-dock-pill') && tabbar.includes('backdrop-blur-2xl') && tabbar.includes('IconSwap'))
  const css = readFileSync(resolve(root, 'src/index.css'), 'utf8')
  ok('concentric radius tokens: dock 26 → pill 19, card 22 → inset 13', css.includes('--r-dock: 26px') && css.includes('--r-dock-pill: 19px') && css.includes('--r-card: 22px') && css.includes('--r-inset: 13px'))
  const auth = readFileSync(resolve(root, 'src/screens/Auth.tsx'), 'utf8')
  const landing = readFileSync(resolve(root, 'src/screens/Landing.tsx'), 'utf8')
  ok('Privacy policy + Terms links/modals exist in Auth and Landing footer', auth.includes('data-testid="auth-legal"') && landing.includes("openInfo('privacy')") && landing.includes("openInfo('terms')") && auth.includes('InfoSheet'))
}

/* ── 6 · v16.1 crisp spring motion (no infinite loops) ───────────────────── */
{
  const springTs = readFileSync(resolve(root, 'src/lib/spring.ts'), 'utf8')
  const tabbarTs = readFileSync(resolve(root, 'src/components/TabBar.tsx'), 'utf8')
  const landingTs = readFileSync(resolve(root, 'src/screens/Landing.tsx'), 'utf8')
  const bugunTs = readFileSync(resolve(root, 'src/screens/Bugun.tsx'), 'utf8')
  const uiTs = readFileSync(resolve(root, 'src/components/ui.tsx'), 'utf8')
  const hintTs = readFileSync(resolve(root, 'src/components/Hint.tsx'), 'utf8')
  const lessonTs = readFileSync(resolve(root, 'src/components/Lesson.tsx'), 'utf8')
  const quizTs = readFileSync(resolve(root, 'src/components/QuizBlock.tsx'), 'utf8')
  const wxTs = readFileSync(resolve(root, 'src/screens/WrittenExam.tsx'), 'utf8')
  const oralTs = readFileSync(resolve(root, 'src/screens/OralExam.tsx'), 'utf8')
  const settings = readFileSync(resolve(root, 'src/screens/Settings.tsx'), 'utf8')
  ok('spring.ts defines the shared vocabulary: press, hover, reveal, pill', ['SPRING_PRESS', 'SPRING_HOVER', 'SPRING_REVEAL', 'SPRING_PILL'].every((k) => springTs.includes(`export const ${k}`) && springTs.includes("type: 'spring'")))
  ok('Floating Dock pill slides on SPRING_PILL; dock buttons are motion buttons with whileTap', tabbarTs.includes('layoutId="tab-pill"') && tabbarTs.includes('transition={SPRING_PILL}') && tabbarTs.includes('motion.button') && tabbarTs.includes('whileTap={{ scale: 0.9 }}') && tabbarTs.includes('data-testid="dock-active-pill"'))
  ok('Segmented shared pill uses SPRING_PILL + motion.button whileTap', uiTs.includes('transition={SPRING_PILL}') && uiTs.includes('motion.button') && uiTs.includes('whileTap={{ scale: 0.94 }}'))
  ok('Landing sections reveal with a spring (ScrollReveal + Reveal: whileInView + SPRING_REVEAL + reduced-motion shortcut)', landingTs.includes('whileInView={{ opacity: 1, y: 0, scale: 1 }}') && landingTs.includes('transition={SPRING_REVEAL}') && landingTs.includes('transition={{ ...SPRING_REVEAL, delay }}') && landingTs.includes("if (reduce) {\n    return (\n      <div data-reveal=\"in\""))
  ok('Landing CTAs are motion buttons with spring whileHover/whileTap (start, download, signin, socials, theme)', landingTs.includes('data-testid="landing-start"') && landingTs.includes('data-testid="landing-signin"') && landingTs.includes('whileTap={{ scale: 0.945 }}') && landingTs.includes('whileHover={{ y: -2, scale: 1.035 }}') && landingTs.includes('whileTap={{ scale: 0.93 }}') && landingTs.includes('whileTap={{ scale: 0.86, rotate: -10 }}'))
  ok('Bugun primary CTA + step buttons are motion buttons with spring whileTap', bugunTs.includes('data-testid="primary-cta-start"') && bugunTs.includes('whileTap={{ scale: 0.88 }}') && bugunTs.includes('whileHover={{ scale: 1.07 }}') && bugunTs.includes('whileTap={{ scale: 0.88 }}'))
  ok('Quiz/action springs: WrittenExam options, QuizBlock options, OralExam score buttons', wxTs.includes('whileTap={{ scale: 0.975, x: 2 }}') && quizTs.includes('whileTap={reveal ? undefined : { scale: 0.965 }}') && oralTs.includes('whileTap={{ scale: 0.86 }}') && oralTs.includes('animate={{ scale: value === n ? 1.08 : 1, y: value === n ? -1 : 0 }}'))
  ok('XP / streak / hint springs: HintPill bump, HintRevealButton motion press, StreakXp bump wrappers, XP gain pop', hintTs.includes('data-testid="hint-bulb"') && hintTs.includes('whileTap={{ scale: 0.92 }}') && lessonTs.includes('data-testid="streak-bump"') && lessonTs.includes('data-testid="xp-bump"') && lessonTs.includes('data-testid="xp-gain-total"') && lessonTs.includes('data-testid="xp-gain-chip"'))
  const css2 = readFileSync(resolve(root, 'src/index.css'), 'utf8')
  ok('CSS .tap carries the spring release curve with a quick squash; spring-pop is a one-shot keyframe', css2.includes('cubic-bezier(0.34, 1.56, 0.64, 1)') && css2.includes('.tap:active') && css2.includes('@keyframes iqra-spring-pop') && css2.includes('.spring-pop'))
  const swTs = readFileSync(resolve(root, 'public/sw.js'), 'utf8')
  ok('#10888 · Landing footer links are flush-left (footer-link justify-start px-0 text-left), legal links carry full labels and the SW cache is bumped', landingTs.includes('footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left') && landingTs.includes('data-testid="footer-legal-privacy"') && landingTs.includes('data-testid="footer-legal-terms"') && landingTs.includes('{INFO_DOCS.privacy.nav}') && landingTs.includes('justify-start') && landingTs.includes('pb-[calc(152px+env(safe-area-inset-bottom))]') && /iqra-v(1[6-9]|2[0-9])[a-z0-9-]*-r[0-9]+/.test(swTs))
  const motionFiles = [tabbarTs, hintTs, lessonTs, quizTs, wxTs, oralTs, springTs, uiTs]
  ok('no infinite loops added in the motion files (no repeat: Infinity)', motionFiles.every((s) => !s.includes('Infinity')))
  ok('#10947 · Telegram notify switch: track w-12 h-7 p-1 rounded-full, knob w-5 h-5 in flow, ON translate-x-5 / OFF translate-x-0 (old translate-x-[22px] gone)', settings.includes('data-testid="tg-notify-knob"') && settings.includes('relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors') && settings.includes('block h-5 w-5 rounded-full bg-white shadow transition-transform') && settings.includes("tg?.notify ? 'translate-x-5' : 'translate-x-0'") && !settings.includes('translate-x-[22px]'))
}

/* ── 7 · v16.3 daily goal (#10927) + toggle switch (#10947) ─────────────── */
{
  const settings = readFileSync(resolve(root, 'src/screens/Settings.tsx'), 'utf8')
  const apiTs = readFileSync(resolve(root, 'src/lib/api.ts'), 'utf8')
  const indexTs = readFileSync(resolve(root, 'worker/src/index.ts'), 'utf8')
  const appTs = readFileSync(resolve(root, 'src/App.tsx'), 'utf8')
  const bugunTs = readFileSync(resolve(root, 'src/screens/Bugun.tsx'), 'utf8')
  const placementTs = readFileSync(resolve(root, 'src/data/placement.ts'), 'utf8')
  const retentionTs = readFileSync(resolve(root, 'src/lib/retention.ts'), 'utf8')
  const { planOf } = app
  const targetMin = { core: 45, standard: 80, full: 120 }
  const targetXp = { core: 50, standard: 90, full: 140 }
  let allGood = true
  for (const tier of ['core', 'standard', 'full']) {
    for (const track of ['general', 'topik', 'kiip']) {
      const p = planOf(tier, track)
      const sum = p.steps.reduce((n, st) => n + st.minutes, 0)
      const xpSum = p.steps.reduce((n, st) => n + st.xp, 0)
      const contiguous = p.steps.every((st, i) => st.from === (i === 0 ? 0 : p.steps[i - 1].to) && st.to - st.from === st.minutes)
      if (p.minutes !== targetMin[tier] || sum !== targetMin[tier] || p.steps[p.steps.length - 1].to !== targetMin[tier] || xpSum !== targetXp[tier] || p.xpTarget !== targetXp[tier] || !contiguous) allGood = false
    }
  }
  ok('#10927 · planOf(tier, track): 45/80/120 min add up exactly with contiguous minute windows and 50/90/140 XP targets on every track', allGood)
  ok('#10927 · step counts by goal: 45m = 4 steps, 80m = 6 steps, 120m = 8 steps', planOf('core', 'kiip').steps.length === 4 && planOf('standard', 'kiip').steps.length === 6 && planOf('full', 'kiip').steps.length === 8)
  ok('#10927 · track tailoring: KIIP steps speak KIIP (yozma 75 · og‘zaki 25), TOPIK steps speak TOPIK (쓰기/읽기), Umumiy keeps 1 + 2', planOf('core', 'kiip').steps.find((s) => s.id === 'yozma').meta.includes('KIIP yozma 75') && planOf('standard', 'topik').steps.find((s) => s.id === 'yozma').meta.includes('TOPIK II 쓰기') && planOf('standard', 'topik').steps.find((s) => s.id === 'oqish').meta.includes('TOPIK 읽기') && planOf('core', 'general').steps.find((s) => s.id === 'yozma').meta === '1 + 2')
  ok('#10927 · pacing: core ends at 45 (35–45), standard video 60–80, full xatolar 100–120', planOf('core').steps.at(-1).from === 35 && planOf('core').steps.at(-1).to === 45 && planOf('standard').steps.find((s) => s.id === 'video').from === 60 && planOf('standard').steps.find((s) => s.id === 'video').to === 80 && planOf('full').steps.at(-1).from === 100 && planOf('full').steps.at(-1).to === 120)
  ok('#10927 · tier labels are clean Uzbek (Asosiy / Standart / To‘liq); GOAL_LABEL has no leftover English Core 45 / Standard 80 / Full 120', planOf('core').label === 'Asosiy' && planOf('standard').label === 'Standart' && planOf('full').label === 'To‘liq' && placementTs.includes("title: 'Asosiy'") && placementTs.includes("title: 'Standart'") && placementTs.includes("title: 'To‘liq'") && !placementTs.includes('Core 45') && !placementTs.includes('Standard 80') && !placementTs.includes('Full 120'))
  ok('#10927 · Settings saves the goal immediately (chooseTier → saveDailyGoal → /api/placement/goal) with testids and status note', settings.includes('const chooseTier = async (tier: Tier)') && settings.includes('await saveDailyGoal(tier)') && settings.includes('data-testid={`settings-tier-${tier}`}') && settings.includes('data-testid="daily-goal-note"') && apiTs.includes("call<{ ok: boolean; placement: Placement | null }>('/api/placement/goal'") && indexTs.includes('apiPlacementGoal(request, env)') && indexTs.includes("UPDATE placements SET tier = ?1, updated_at = ?2 WHERE user_id = ?3") && indexTs.includes("'POST /api/placement/goal'"))
  ok('#10927 · App adopts placement once per placement change (no snap-back when the learner picks a new goal)', appTs.includes('adoptedPlacementAt') && appTs.includes('}, [cloud.placement])') && !appTs.includes('}, [cloud.placement, s.stage, s.tier])'))
  ok('#10927 · Bugun builds planOf(tier, track) and renders the goal summary + per-step minute window & XP target', bugunTs.includes('planOf(s.tier, s.track)') && bugunTs.includes('data-testid="plan-summary"') && bugunTs.includes('data-testid="plan-minutes"') && bugunTs.includes('data-testid="plan-xp"') && bugunTs.includes('data-testid={`step-time-${st.id}`}') && bugunTs.includes('data-testid={`step-xp-${st.id}`}') && bugunTs.includes('stepFrom: next.from') && bugunTs.includes('xpTarget: plan.xpTarget'))
  ok('#10927 · primary CTA sub shows the next step window + XP target in both languages', retentionTs.includes('stepFrom?: number') && retentionTs.includes('xpTarget?: number') && retentionTs.includes('${span ? ` · ${span} daq` : \'\'}${xpTail}') && retentionTs.includes('${span ? ` · ${span} min` : \'\'}${xpTail}'))
}

/* ── 8 · v16.4 one-account linking for every provider (#10714 follow-up) ── */
{
  const mig16 = readFileSync(resolve(root, 'worker/migrations/0016_auth_linking.sql'), 'utf8')
  ok('migration 0016 adds telegram_login_codes.target_user_id', /ALTER TABLE telegram_login_codes ADD COLUMN target_user_id/.test(mig16))

  const authTs = readFileSync(resolve(root, 'worker/src/auth.ts'), 'utf8')
  const indexTs = readFileSync(resolve(root, 'worker/src/index.ts'), 'utf8')
  const botTs = readFileSync(resolve(root, 'worker/src/telegramBot.ts'), 'utf8')
  const accountTs = readFileSync(resolve(root, 'worker/src/account.ts'), 'utf8')
  const apiTs = readFileSync(resolve(root, 'src/lib/api.ts'), 'utf8')
  const settingsTs = readFileSync(resolve(root, 'src/screens/Settings.tsx'), 'utf8')
  const authScreen = readFileSync(resolve(root, 'src/screens/Auth.tsx'), 'utf8')
  const landingTs = readFileSync(resolve(root, 'src/screens/Landing.tsx'), 'utf8')

  ok('auth: ghost-by-id check + verified-email adoption + email account lookup exported',
    authTs.includes('export async function isGhostAccountById') && authTs.includes('export async function adoptRealEmail') && authTs.includes('export async function findAccountByEmail'))
  ok('auth: linkIdentity folds legacy telegram_id/kakao_id ghosts and adopts a verified real email',
    authTs.includes('SELECT id FROM users WHERE ${col} = ?1 AND id <> ?2 LIMIT 1') && authTs.includes('await adoptRealEmail(env, userId, email)'))
  ok('worker: Telegram app login remembers the active account (telegram-init → target_user_id)',
    indexTs.includes('const active = await sessionUser(request, env).catch(() => null)') && indexTs.includes('telegramLoginInit(env, active?.id ?? null)') && botTs.includes('target_user_id') && botTs.includes('linkIdentity(env, targetId, \'telegram\', tgId'))
  ok('worker: Telegram Login Widget POST links into the active session account',
    indexTs.includes("linkIdentity(env, active.id, 'telegram', checked.user.id") && indexTs.includes("telegram_linked_elsewhere") && apiTs.includes("call<AuthReply>('/api/auth/telegram', { method: 'POST', body: user })"))
  ok('worker: bot /start <link token> uses linkIdentity (merges a ghost, refuses a real other account)',
    botTs.includes("const attached = await linkIdentity(env, targetId, 'telegram', fromId") && !botTs.includes('never steal another user\'s identity'))
  ok('worker: identities availability reports email from server config + email-code link routes wired',
    indexTs.includes('email: mailConfigured(env),') && indexTs.includes("'/api/auth/link/email/start'") && indexTs.includes("'/api/auth/link/email/verify'") && indexTs.includes("purpose: 'link'") && indexTs.includes('mergeAccountInto(env, user.id, owner)'))
  ok('worker: account deletion also removes friend_nudges, target reports, telegram login codes, auth attempts',
    accountTs.includes('DELETE FROM friend_nudges WHERE from_user_id = ?1 OR to_user_id = ?1') && accountTs.includes('DELETE FROM social_reports WHERE reporter_id = ?1 OR target_user_id = ?1') && accountTs.includes('DELETE FROM telegram_login_codes WHERE user_id = ?1') && accountTs.includes('DELETE FROM auth_attempts WHERE email = ?1'))
  ok('client: signed-in Google/Kakao sign-in uses an explicit link ticket; telegram-init sends the session',
    apiTs.includes('export async function startGoogleSignIn') && apiTs.includes('export async function startKakaoSignIn') && apiTs.includes("const res = await linkStart('google')") && !/telegram-init',\s*\{\s*method: 'POST',\s*auth: false/.test(apiTs) && authScreen.includes('startGoogleSignIn()') && authScreen.includes('startKakaoSignIn()') && landingTs.includes('startKakaoSignIn()'))
  ok('client: Email link flow (code verification + account switch reload) wired in api.ts and Settings',
    apiTs.includes('export async function linkEmailStart') && apiTs.includes('export async function linkEmailVerify') && apiTs.includes('export async function reloadAccountFromCloud') && settingsTs.includes('data-testid="email-link-panel"') && settingsTs.includes('data-testid="email-link-input"') && settingsTs.includes('data-testid="email-link-start"') && settingsTs.includes('data-testid="email-link-code"') && settingsTs.includes('data-testid="email-link-verify"') && settingsTs.includes('data-testid="email-link-hint"') && settingsTs.includes('linkEmailStart(email)') && settingsTs.includes('linkEmailVerify(emailDraft.trim(), emailCode)'))
}

console.log(failures === 0 ? '\nAll v16 checks passed' : `\n${failures} v16 check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
