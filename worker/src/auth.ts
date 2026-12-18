/**
 * Accounts, sessions, Google OAuth and the 6-digit email code.
 *
 * The session id stored in D1 is HMAC(SESSION_SECRET, token), so a database leak cannot be replayed as a
 * login; when the secret is missing the id falls back to SHA-256 of the token (the v4 scheme) and lookup
 * tries both, so sessions opened before v5 keep working.
 *
 * The email code follows the ClassPilot rules: 10-minute TTL, SHA-256 of (secret, email, code) stored,
 * attempts reserved atomically before comparing, single use, and hard caps on how often a code can be
 * requested. The code is bound to the browser that asked for it through a nonce the client keeps and
 * sends back — not a cookie, because the app and this API sit on different sites and Safari blocks
 * third-party cookies.
 */
import { type Env, enc, dec, b64, hex, hmacHex, safeEqual, sha256hex, randomToken, newId, str, normaliseEmail, uuid } from './lib'

const SESSION_DAYS = 30
const SESSION_COOKIE = 'kiip_sid'
const OTP_TTL_MS = 10 * 60_000
const OTP_MAX_ATTEMPTS = 5
const RESEND_GAP_MS = 60_000
const OTP_HOURLY_PER_EMAIL = 5
const OTP_HOURLY_PER_IP = 20

/* ── passwords ────────────────────────────────────────────────────────────── */

const PBKDF2_ITERATIONS = 5_000

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256)
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64(salt)}$${b64(bits)}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = String(stored || '').split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false
  const iterations = Number(parts[1]) || 0
  if (iterations < 1) return false
  const salt = Uint8Array.from(atob(parts[2]), (c) => c.charCodeAt(0))
  const expected = Uint8Array.from(atob(parts[3]), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256))
  if (bits.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i]
  return diff === 0
}

/* ── sessions ─────────────────────────────────────────────────────────────── */

export interface SessionUser {
  id: string
  email: string
  name: string
  /** 'password' | 'google' | 'email' — how the account was first created */
  via: string
  /** true once the address has been proved (Google, an email code, or the 6-digit sign-up code) */
  emailVerified: boolean
}

async function sessionId(env: Env, token: string): Promise<string> {
  return env.SESSION_SECRET ? hmacHex(env.SESSION_SECRET, token) : sha256hex(token)
}

function bearerOf(request: Request): string {
  const header = request.headers.get('Authorization') || ''
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim()
  const cookie = request.headers.get('Cookie') || ''
  const hit = cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  return hit ? decodeURIComponent(hit.slice(SESSION_COOKIE.length + 1)) : ''
}

export async function openSession(env: Env, userId: string): Promise<string> {
  const token = randomToken()
  const now = Date.now()
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?1,?2,?3,?4)')
    .bind(await sessionId(env, token), userId, now + SESSION_DAYS * 86_400_000, now)
    .run()
  // Opportunistic cleanup: expired rows never need to survive a sign-in.
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now).run()
  return token
}

const SESSION_COLS = `SELECT s.expires_at, u.id, u.email, u.name, u.email_verified FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?1`

export async function sessionUser(request: Request, env: Env): Promise<SessionUser | null> {
  const token = bearerOf(request)
  if (!token || token.length < 20) return null
  const ids = [await sessionId(env, token)]
  // A session opened under v4 (plain SHA-256 id) still answers once after the secret is introduced.
  if (env.SESSION_SECRET) ids.push(await sha256hex(token))
  for (const id of ids) {
    const row = await env.DB.prepare(SESSION_COLS).bind(id).first()
    if (!row) continue
    if (Number(row.expires_at) < Date.now()) {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(id).run()
      return null
    }
    return { id: row.id, email: row.email, name: row.name, via: '', emailVerified: Number(row.email_verified) === 1 }
  }
  return null
}

export async function endSession(request: Request, env: Env): Promise<void> {
  const token = bearerOf(request)
  if (!token) return
  await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(await sessionId(env, token)).run()
  if (env.SESSION_SECRET) await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(await sha256hex(token)).run()
}

export const sessionCookie = (token: string | null, request: Request) => {
  const secure = new URL(request.url).protocol === 'https:' ? ' Secure' : ''
  const value =
    token === null
      ? `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=None;${secure}`
      : `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; SameSite=None;${secure}`
  return { 'Set-Cookie': value }
}

/* ── users ────────────────────────────────────────────────────────────────── */

export interface Placement {
  stage: number
  score: number
  tier: string
  updatedAt: number
}

export async function placementOf(env: Env, userId: string): Promise<Placement | null> {
  try {
    const row = await env.DB.prepare('SELECT stage, score, tier, updated_at FROM placements WHERE user_id = ?1').bind(userId).first()
    if (!row) return null
    return { stage: Number(row.stage), score: Number(row.score), tier: String(row.tier), updatedAt: Number(row.updated_at) }
  } catch {
    return null
  }
}

const nameFromEmail = (email: string) =>
  email
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .trim()
    .slice(0, 40)
    .replace(/\b\w/g, (c) => c.toUpperCase())

export async function findByEmail(env: Env, email: string) {
  return env.DB.prepare('SELECT id, email, name, email_verified FROM users WHERE email = ?1').bind(email).first()
}

async function createUser(
  env: Env,
  email: string,
  name: string,
  passwordHash: string,
  emailVerified = 1,
): Promise<{ id: string; email: string; name: string }> {
  const id = uuid()
  try {
    await env.DB.prepare('INSERT INTO users (id, email, name, password_hash, created_at, email_verified) VALUES (?1,?2,?3,?4,?5,?6)')
      .bind(id, email, name, passwordHash, Date.now(), emailVerified)
      .run()
    return { id, email, name }
  } catch {
    // Unique-index race: another request created the row; read it back.
    const row = await findByEmail(env, email)
    if (!row) throw new Error('user_create_failed')
    return { id: row.id, email: row.email, name: row.name }
  }
}

/** A password sign-up is unverified until the 6-digit code is entered. */
export async function signUpWithPassword(env: Env, email: string, password: string, name: string) {
  const exists = await findByEmail(env, email)
  if (exists) return { ok: false as const, code: 'email_taken' }
  const user = await createUser(env, email, name, await hashPassword(password), 0)
  return { ok: true as const, user }
}

/** The code was right: the account may now sign in normally. */
export async function markEmailVerified(env: Env, userId: string): Promise<void> {
  await env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ?1').bind(userId).run()
}

export async function emailVerifiedOf(env: Env, userId: string): Promise<boolean> {
  const row = await env.DB.prepare('SELECT email_verified FROM users WHERE id = ?1').bind(userId).first()
  return Number(row?.email_verified) === 1
}

export async function signInWithPassword(env: Env, email: string, password: string) {
  const row = await env.DB.prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?1').bind(email).first()
  if (!row || !row.password_hash) return null
  return (await verifyPassword(password, row.password_hash)) ? { id: row.id, email: row.email, name: row.name } : null
}

/** Google and email-code sign-ins land here: an existing address is reused, a new one is created. */
export async function upsertUser(env: Env, email: string, name: string) {
  const found = await findByEmail(env, email)
  if (found) {
    // Google and a 6-digit email code both prove the address; an account parked unverified by a
    // password sign-up is finished the moment one of them succeeds.
    if (Number(found.email_verified) !== 1) await markEmailVerified(env, found.id)
    return { user: { id: found.id, email: found.email, name: found.name }, created: false }
  }
  const clean = name.trim().slice(0, 40) || nameFromEmail(email)
  // No password is set: the account signs in through Google or an email code until the owner sets one.
  const user = await createUser(env, email, clean, '', 1)
  return { user, created: true }
}

/* ── brute-force brake ────────────────────────────────────────────────────── */

/**
 * The password form and the 6-digit code are the only doors that accept a secret, so both count
 * their failures: ten wrong tries on one address (or thirty from one IP) in ten minutes and the
 * route answers 429 with the time left instead of another "wrong". A success clears the count.
 *
 * Rows live in D1 (`auth_attempts`) rather than in memory: a Worker isolate is recycled whenever
 * Cloudflare likes, and a counter that forgets is not a limit.
 */
const ATTEMPT_WINDOW_MS = 10 * 60_000
const ATTEMPT_MAX_PER_EMAIL = 10
const ATTEMPT_MAX_PER_IP = 30

export type AttemptKind = 'signin' | 'code'

export interface AttemptGate {
  blocked: boolean
  retryAfterMs: number
}

async function countSince(env: Env, kind: AttemptKind, column: 'email' | 'ip', value: string, since: number) {
  if (!value) return { n: 0, first: 0 }
  try {
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS n, MIN(created_at) AS first FROM auth_attempts WHERE kind = ?1 AND ${column} = ?2 AND created_at > ?3`,
    )
      .bind(kind, value, since)
      .first()
    return { n: Number(row?.n ?? 0), first: Number(row?.first ?? 0) }
  } catch {
    // The table arrives with migration 0006; until it is applied the door stays open, not shut.
    return { n: 0, first: 0 }
  }
}

export async function attemptGate(env: Env, kind: AttemptKind, email: string, ip: string): Promise<AttemptGate> {
  const now = Date.now()
  const since = now - ATTEMPT_WINDOW_MS
  const [byEmail, byIp] = await Promise.all([
    countSince(env, kind, 'email', email, since),
    countSince(env, kind, 'ip', ip, since),
  ])
  const capped =
    byEmail.n >= ATTEMPT_MAX_PER_EMAIL
      ? { hit: true, first: byEmail.first }
      : byIp.n >= ATTEMPT_MAX_PER_IP
        ? { hit: true, first: byIp.first }
        : { hit: false, first: 0 }
  if (!capped.hit) return { blocked: false, retryAfterMs: 0 }
  return { blocked: true, retryAfterMs: Math.max(1_000, ATTEMPT_WINDOW_MS - (now - capped.first)) }
}

export async function noteAuthFailure(env: Env, kind: AttemptKind, email: string, ip: string): Promise<void> {
  const now = Date.now()
  try {
    await env.DB.prepare('INSERT INTO auth_attempts (id, kind, email, ip, created_at) VALUES (?1,?2,?3,?4,?5)')
      .bind(newId(), kind, email, ip, now)
      .run()
    // Anything older than the window can never be counted again.
    await env.DB.prepare('DELETE FROM auth_attempts WHERE created_at < ?1').bind(now - ATTEMPT_WINDOW_MS).run()
  } catch {
    /* no table, no brake — but no failure of the real request either */
  }
}

export async function clearAuthFailures(env: Env, kind: AttemptKind, email: string, ip: string): Promise<void> {
  try {
    await env.DB.prepare('DELETE FROM auth_attempts WHERE kind = ?1 AND (email = ?2 OR ip = ?3)').bind(kind, email, ip).run()
  } catch {
    /* nothing to clear */
  }
}

/* ── Google OAuth ─────────────────────────────────────────────────────────── */

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GOOGLE_SCOPES = ['openid', 'email', 'profile']
export const OAUTH_STATE_COOKIE = 'kiip_oauth_state'

export const googleConfigured = (env: Env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)

export const baseUrlOf = (env: Env, requestUrl: string) => (env.APP_BASE_URL || new URL(requestUrl).origin).replace(/\/$/, '')

export const redirectUri = (baseUrl: string) => `${baseUrl}/api/auth/google/callback`

export function buildAuthUrl(clientId: string, baseUrl: string, state: string): string {
  const u = new URL(GOOGLE_AUTH_URL)
  u.searchParams.set('client_id', clientId)
  u.searchParams.set('redirect_uri', redirectUri(baseUrl))
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('scope', GOOGLE_SCOPES.join(' '))
  u.searchParams.set('state', state)
  u.searchParams.set('prompt', 'select_account')
  return u.toString()
}

export interface GoogleIdentity {
  sub: string
  email: string
  name: string
  picture: string | null
}

/** The id_token arrives from Google's token endpoint over TLS, so claims are checked but not the signature. */
export function decodeIdToken(idToken: string, clientId: string, now = Date.now()): GoogleIdentity {
  const part = idToken.split('.')[1]
  if (!part) throw new Error('malformed id_token')
  const json = dec.decode(Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))
  const p = JSON.parse(json) as Record<string, unknown>
  if (p.aud !== clientId) throw new Error('bad audience')
  if (p.iss !== 'https://accounts.google.com' && p.iss !== 'accounts.google.com') throw new Error('bad issuer')
  if (typeof p.exp !== 'number' || p.exp * 1000 < now) throw new Error('expired id_token')
  if (typeof p.sub !== 'string' || typeof p.email !== 'string') throw new Error('missing claims')
  if (p.email_verified !== true && p.email_verified !== 'true') throw new Error('email not verified')
  const joined = [p.given_name, p.family_name].filter((v): v is string => typeof v === 'string' && v.trim() !== '').join(' ')
  const name = (typeof p.name === 'string' ? p.name : joined).trim().slice(0, 40)
  return { sub: p.sub, email: p.email.trim().toLowerCase(), name, picture: typeof p.picture === 'string' ? p.picture : null }
}

export async function exchangeCode(opts: { code: string; clientId: string; clientSecret: string; baseUrl: string }): Promise<GoogleIdentity> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: opts.code,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      redirect_uri: redirectUri(opts.baseUrl),
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok) throw new Error(`token_exchange_failed_${res.status}`)
  const body = (await res.json()) as { id_token?: string }
  if (!body.id_token) throw new Error('no_id_token')
  return decodeIdToken(body.id_token, opts.clientId)
}

/* ── 6-digit email code ───────────────────────────────────────────────────── */

export function generateCode(): string {
  const range = 1_000_000
  const cutoff = Math.floor(0x1_0000_0000 / range) * range
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0]! < cutoff) return String(buf[0]! % range).padStart(6, '0')
  }
}

const codeHash = (secret: string, email: string, code: string) => sha256hex(`${secret}:email-login:${email}:${code}`)
const browserHash = (secret: string, nonce: string) => sha256hex(`${secret}:browser:${nonce}`)

export type IssueResult = { ok: true; code: string } | { ok: false; reason: 'rate_limited'; retryAfterMs: number }

export async function issueEmailCode(
  env: Env,
  opts: { email: string; ip: string; browser?: string; purpose?: 'login' | 'signup' },
): Promise<IssueResult> {
  const secret = env.SESSION_SECRET || 'kiip-insecure-fallback'
  const now = Date.now()
  const mine = await env.DB.prepare('SELECT created_at FROM email_codes WHERE email = ?1 ORDER BY created_at DESC LIMIT 1')
    .bind(opts.email)
    .first()
  if (mine && now - Number(mine.created_at) < RESEND_GAP_MS) {
    return { ok: false, reason: 'rate_limited', retryAfterMs: RESEND_GAP_MS - (now - Number(mine.created_at)) }
  }
  const perEmail = await env.DB.prepare('SELECT COUNT(*) AS n, MIN(created_at) AS first FROM email_codes WHERE email = ?1 AND created_at > ?2')
    .bind(opts.email, now - 3_600_000)
    .first()
  if (perEmail && Number(perEmail.n) >= OTP_HOURLY_PER_EMAIL) {
    return { ok: false, reason: 'rate_limited', retryAfterMs: 3_600_000 - (now - Number(perEmail.first)) }
  }
  const perIp = await env.DB.prepare('SELECT COUNT(*) AS n, MIN(created_at) AS first FROM email_codes WHERE ip = ?1 AND created_at > ?2')
    .bind(opts.ip, now - 3_600_000)
    .first()
  if (perIp && Number(perIp.n) >= OTP_HOURLY_PER_IP) {
    return { ok: false, reason: 'rate_limited', retryAfterMs: 3_600_000 - (now - Number(perIp.first)) }
  }

  const code = generateCode()
  await env.DB.prepare(
    `INSERT INTO email_codes (id, email, code_hash, attempts, expires_at, created_at, ip, browser_hash, purpose)
     VALUES (?1,?2,?3,0,?4,?5,?6,?7,?8)`,
  )
    .bind(
      newId(),
      opts.email,
      await codeHash(secret, opts.email, code),
      now + OTP_TTL_MS,
      now,
      opts.ip,
      opts.browser ? await browserHash(secret, opts.browser) : '',
      opts.purpose ?? 'login',
    )
    .run()
  // Expired rows are useless; clearing them keeps the table (and the rate windows) honest.
  await env.DB.prepare('DELETE FROM email_codes WHERE expires_at < ?1').bind(now - 86_400_000).run()
  return { ok: true, code }
}

export type VerifyOutcome = 'ok' | 'invalid' | 'expired' | 'wrong_browser'

export async function verifyEmailCode(
  env: Env,
  opts: { email: string; code: string; browser?: string; purpose?: 'login' | 'signup' },
): Promise<VerifyOutcome> {
  if (!/^\d{6}$/.test(opts.code)) return 'invalid'
  const secret = env.SESSION_SECRET || 'kiip-insecure-fallback'
  const now = Date.now()
  const row = await env.DB.prepare(
    `SELECT id, code_hash, attempts, expires_at, browser_hash FROM email_codes
     WHERE email = ?1 AND purpose = ?2 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(opts.email, opts.purpose ?? 'login')
    .first()
  if (!row) return 'expired'
  if (Number(row.expires_at) < now) return 'expired'
  if (row.browser_hash) {
    const mine = opts.browser ? await browserHash(secret, opts.browser) : ''
    if (!safeEqual(String(row.browser_hash), mine)) return 'wrong_browser'
  }
  // Reserve one attempt atomically; parallel guesses can never exceed the cap.
  const reserved = await env.DB.prepare(
    'UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?1 AND consumed_at IS NULL AND attempts < ?2 AND expires_at > ?3',
  )
    .bind(row.id, OTP_MAX_ATTEMPTS, now)
    .run()
  if (reserved?.meta?.changes !== 1) return 'expired'
  if (!safeEqual(await codeHash(secret, opts.email, opts.code), String(row.code_hash))) return 'invalid'
  const consumed = await env.DB.prepare('UPDATE email_codes SET consumed_at = ?1 WHERE id = ?2 AND consumed_at IS NULL').bind(now, row.id).run()
  if (consumed?.meta?.changes !== 1) return 'invalid'
  return 'ok'
}

/* ── Telegram Login Widget ────────────────────────────────────────────────── */

/**
 * Verify a Telegram Login Widget payload.
 *
 * Telegram signs the sorted `key=value` lines (everything except `hash`) with
 * HMAC-SHA256 using SHA-256(bot_token) as the key. The hash is checked in constant time and the
 * auth_date must be recent (24 hours), so an old captured payload cannot be replayed forever.
 */
export interface TelegramPayload {
  id: string
  name: string
  username: string
  photoUrl: string
  authDate: number
}

export type TelegramCheck =
  | { ok: true; user: TelegramPayload }
  | { ok: false; error: 'bad_hash' | 'missing_fields' | 'expired' }

export const TELEGRAM_MAX_AGE_SECONDS = 86_400

export function telegramDataCheckString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .filter((k) => k !== 'hash' && data[k] !== undefined && data[k] !== null && data[k] !== '')
    .sort()
    .map((k) => `${k}=${String(data[k])}`)
    .join('\n')
}

export async function verifyTelegramAuth(
  raw: Record<string, unknown>,
  botToken: string,
  nowMs = Date.now(),
): Promise<TelegramCheck> {
  const hash = typeof raw?.hash === 'string' ? raw.hash.toLowerCase() : ''
  const id = raw?.id === undefined || raw?.id === null ? '' : String(raw.id)
  if (!hash || !/^\d+$/.test(id)) return { ok: false, error: 'missing_fields' }
  if (!botToken) return { ok: false, error: 'bad_hash' }
  const secretKey = await crypto.subtle.digest('SHA-256', enc.encode(botToken))
  const key = await crypto.subtle.importKey('raw', secretKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(telegramDataCheckString(raw)))
  if (!safeEqual(hex(sig), hash)) return { ok: false, error: 'bad_hash' }
  const authDate = Number(raw?.auth_date ?? 0)
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, error: 'missing_fields' }
  if (Math.abs(nowMs / 1000 - authDate) > TELEGRAM_MAX_AGE_SECONDS) return { ok: false, error: 'expired' }
  const joined = [raw?.first_name, raw?.last_name].filter((v): v is string => typeof v === 'string' && v.trim() !== '').join(' ')
  const name = (typeof raw?.name === 'string' && raw.name.trim() ? raw.name : joined || String(raw?.username || '')).trim().slice(0, 40)
  return {
    ok: true,
    user: {
      id,
      name: name || 'Telegram o‘quvchi',
      username: typeof raw?.username === 'string' ? raw.username.slice(0, 40) : '',
      photoUrl: typeof raw?.photo_url === 'string' ? raw.photo_url.slice(0, 300) : '',
      authDate,
    },
  }
}

/* ── KakaoTalk OAuth 2.0 ──────────────────────────────────────────────────── */

export const KAKAO_CLIENT_ID = 'fb042a7c9e549f335592166f3e253153'
export const KAKAO_REDIRECT_URI = 'https://kiip-uzbek-api.allen-ali.workers.dev/api/auth/kakao/callback'
export const KAKAO_SCOPES = ['profile_nickname', 'profile_image']

export const kakaoConfigured = (env: Env) => Boolean(env.KAKAO_CLIENT_SECRET)
export const kakaoClientId = (env: Env) => env.KAKAO_CLIENT_ID || KAKAO_CLIENT_ID
export const kakaoRedirectUri = (env: Env) => env.KAKAO_REDIRECT_URI || KAKAO_REDIRECT_URI

export function buildKakaoAuthUrl(opts: { clientId?: string; redirectUri?: string; state: string }): string {
  const u = new URL('https://kauth.kakao.com/oauth/authorize')
  u.searchParams.set('client_id', opts.clientId || KAKAO_CLIENT_ID)
  u.searchParams.set('redirect_uri', opts.redirectUri || KAKAO_REDIRECT_URI)
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('scope', KAKAO_SCOPES.join(' '))
  u.searchParams.set('state', opts.state)
  return u.toString()
}

export interface KakaoIdentity {
  id: string
  name: string
  picture: string | null
}

export async function exchangeKakaoCode(opts: {
  code: string
  clientId: string
  clientSecret: string
  redirectUri: string
}): Promise<{ accessToken: string }> {
  const res = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: opts.clientId,
      redirect_uri: opts.redirectUri,
      code: opts.code,
      client_secret: opts.clientSecret,
    }),
  })
  if (!res.ok) throw new Error(`kakao_token_failed_${res.status}`)
  const body = (await res.json()) as { access_token?: string }
  if (!body.access_token) throw new Error('kakao_no_access_token')
  return { accessToken: body.access_token }
}

export async function fetchKakaoIdentity(accessToken: string): Promise<KakaoIdentity> {
  const res = await fetch('https://kapi.kakao.com/v2/user/me', {
    headers: { Authorization: `Bearer ${accessToken}`, 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' },
  })
  if (!res.ok) throw new Error(`kakao_user_failed_${res.status}`)
  const p = (await res.json()) as Record<string, any>
  const id = p?.id === undefined || p?.id === null ? '' : String(p.id)
  if (!id) throw new Error('kakao_no_id')
  const account = p.kakao_account ?? {}
  const profile = account.profile ?? p.properties ?? {}
  const name = String(profile.nickname ?? p.properties?.nickname ?? '').trim().slice(0, 40)
  const picture = typeof profile.profile_image_url === 'string' ? profile.profile_image_url : typeof profile.profile_image === 'string' ? profile.profile_image : null
  return { id, name: name || 'Kakao o‘quvchi', picture }
}

/** A Telegram or Kakao account, keyed by its provider id. The synthetic email never reaches a person. */
export async function upsertExternalUser(
  env: Env,
  provider: 'telegram' | 'kakao',
  externalId: string,
  name: string,
) {
  const col = provider === 'telegram' ? 'telegram_id' : 'kakao_id'
  const existing = await env.DB.prepare(`SELECT id, email, name FROM users WHERE ${col} = ?1`).bind(externalId).first()
  if (existing) return { user: { id: String(existing.id), email: String(existing.email), name: String(existing.name) }, created: false }
  const email = `${provider}_${externalId}@login.iqra.app`
  const byEmail = await findByEmail(env, email)
  if (byEmail) {
    await env.DB.prepare(`UPDATE users SET ${col} = ?1 WHERE id = ?2`).bind(externalId, byEmail.id).run()
    return { user: { id: String(byEmail.id), email: String(byEmail.email), name: String(byEmail.name) }, created: false }
  }
  const clean = name.trim().slice(0, 40) || (provider === 'telegram' ? 'Telegram o‘quvchi' : 'Kakao o‘quvchi')
  const id = uuid()
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, password_hash, created_at, email_verified, ${col}) VALUES (?1,?2,?3,'',?4,1,?5)`,
  )
    .bind(id, email, clean, Date.now(), externalId)
    .run()
  return { user: { id, email, name: clean }, created: true }
}

/** Client IP for the code rate windows. */
export function clientIp(request: Request): string {
  return request.headers.get('cf-connecting-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0]!.trim() || 'unknown'
}
