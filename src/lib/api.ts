import { useSyncExternalStore } from 'react'
import { actions, getState, statsPayload, subscribeState, type AppState } from './store'
import { clearRef, pendingRef } from './ref'
import type { Credits } from './v7'

/**
 * The API origin this build talks to. Set at build time with VITE_API_URL (see .env.production —
 * `https://iqra.useclasspilot.com`, where the Worker is routed on `/api/*` so users only ever see the
 * Iqra domain); empty means "run offline, no cloud at all".
 */
export const API_BASE = String(import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')
export const cloudAvailable = Boolean(API_BASE)

const TOKEN_KEY = 'kiip-uz.token.v1'
const SYNCED_KEY = 'kiip-uz.syncedAt.v1'

/* ── auth + sync state, observable from React ─────────────────────────────── */

export type CloudStatus =
  | 'local' // no API configured
  | 'signedOut'
  | 'checking'
  | 'signedIn'
  | 'syncing'
  | 'synced'
  | 'error'
  | 'guest' // the API is unreachable and the learner chose to keep working offline

export interface Placement {
  stage: number
  score: number
  tier: string
  updatedAt: number
}

export interface ServerConfig {
  password: boolean
  google: boolean
  /** Telegram Login Widget (@iqra_uz_bot) is configured on the Worker */
  telegram?: boolean
  telegramBotUsername?: string
  /** KakaoTalk OAuth (Iqra, App ID 1700603) */
  kakaoEnabled?: boolean
  kakao?: boolean
  emailCode: boolean
  mailProvider: string | null
  signupVerification?: boolean
  storage?: boolean
  storageQuotaBytes?: number
}

export interface CloudSnapshot {
  status: CloudStatus
  email: string
  name: string
  emailVerified: boolean
  /** the account's public .handle, e.g. `.aziza` */
  handle: string
  /** the live AI allowance: free today, the bonus, and whether a BYOK key makes it unlimited */
  credits: Credits | null
  referralCode: string
  referralLink: string
  lastSyncAt: number | null
  error: string
  busy: boolean
  /** null while the learner has not taken the placement test on this account */
  placement: Placement | null
  /** engines the server can answer with right now */
  engines: string[]
  /** what the server offers on the login screen */
  config: ServerConfig | null
  /** @iqra_uz_bot linking state for the signed-in learner */
  telegram: { linked: boolean; notify: boolean; botUsername: string } | null
  /** v16 · provider identities attached to this one account (Google / KakaoTalk / Telegram) */
  identities: CloudIdentity[]
}

export interface CloudIdentity {
  provider: 'google' | 'kakao' | 'telegram' | 'email'
  email: string
  displayName: string
  createdAt: number
}

let snapshot: CloudSnapshot = {
  status: cloudAvailable ? 'signedOut' : 'local',
  email: '',
  name: '',
  emailVerified: false,
  handle: '',
  credits: null,
  referralCode: '',
  referralLink: '',
  lastSyncAt: null,
  error: '',
  busy: false,
  placement: null,
  engines: [],
  config: null,
  telegram: null,
  identities: [],
}

const listeners = new Set<() => void>()

function set(patch: Partial<CloudSnapshot>) {
  snapshot = { ...snapshot, ...patch }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useCloud = (): CloudSnapshot => useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
export const cloudSnapshot = (): CloudSnapshot => snapshot

/* ── token + timestamps ───────────────────────────────────────────────────── */

function readToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* private mode — cloud stays unavailable this session */
  }
}

function readSyncedAt(): number {
  try {
    return Number(localStorage.getItem(SYNCED_KEY) ?? 0) || 0
  } catch {
    return 0
  }
}

function writeSyncedAt(ts: number) {
  try {
    localStorage.setItem(SYNCED_KEY, String(ts))
  } catch {
    /* ignore */
  }
}

/* ── request helper ───────────────────────────────────────────────────────── */

export class CloudError extends Error {
  code: string
  status: number
  /** the server's whole answer, for the cases the UI must act on (needsVerification, quota) */
  payload: any
  constructor(message: string, code = 'error', status = 0, payload: any = null) {
    super(message)
    this.code = code
    this.status = status
    this.payload = payload
  }
}

async function call<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; timeoutMs?: number; auth?: boolean } = {},
): Promise<T> {
  if (!API_BASE) throw new CloudError('Bulut sozlanmagan.', 'no_api')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = readToken()
  if (token && init.auth !== false) headers.Authorization = `Bearer ${token}`
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), init.timeoutMs ?? 20_000)
  try {
    const res = await fetch(API_BASE + path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    })
    const data: any = await res.json().catch(() => ({}))
    if (!res.ok) {
      const message =
        data?.message ??
        data?.error ??
        (res.status === 401 ? 'Kirish kerak.' : `Server xatosi (${res.status}).`)
      throw new CloudError(message, data?.error ?? 'http', res.status, data)
    }
    return data as T
  } catch (error) {
    if (error instanceof CloudError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new CloudError('Server javob bermadi — birozdan keyin urinib ko‘ring.', 'timeout')
    }
    throw new CloudError('Internetga ulanib bo‘lmadi.', 'offline')
  } finally {
    window.clearTimeout(timer)
  }
}

/* ── auth ─────────────────────────────────────────────────────────────────── */

/** The Uzbek line the sign-in screen shows for a server code — never the raw English answer. */
export function authMessage(error: unknown): string {
  if (error instanceof CloudError) {
    const map: Record<string, string> = {
      email_taken: 'Bu email bilan hisob allaqachon bor — kiring yoki boshqa email tanlang.',
      bad_credentials: 'Email yoki parol xato.',
      weak_password: 'Parol kamida 6 belgidan iborat bo‘lishi kerak.',
      bad_email: 'Email manzil to‘g‘ri yozilmagan.',
      invalid_code: 'Kod xato — qaytadan urinib ko‘ring.',
      code_expired: 'Kodning muddati tugadi — «Qayta yuborish» ni bosing.',
      wrong_browser: 'Kod boshqa brauzerda so‘ralgan — kodni shu yerda qaytadan oling.',
      rate_limited: 'Juda ko‘p urinish bo‘ldi — bir daqiqadan keyin qayta urinib ko‘ring.',
      mail_send_failed: 'Kod yuborilmadi — «Qayta yuborish» ni bosing.',
      no_account: 'Bu email bilan hisob topilmadi — ro‘yxatdan o‘ting.',
      bad_name: 'Ism kamida 2 harf bo‘lishi kerak.',
    }
    return map[error.code] ?? error.message
  }
  return error instanceof Error ? error.message : 'Bajarilmadi — qaytadan urinib ko‘ring.'
}

interface AuthReply {
  ok: boolean
  token: string
  user: { id: string; email: string; name: string; emailVerified?: boolean }
  placement?: Placement | null
  needsVerification?: boolean
  email?: string
  ttlMinutes?: number
  resent?: boolean
}

/** What a sign-up came back as: a session, or an address waiting for its 6-digit code. */
export type SignUpOutcome =
  | { needsVerification: false }
  | { needsVerification: true; email: string; ttlMinutes: number; mailFailed?: string }

function adoptSession(res: AuthReply) {
  writeToken(res.token)
  set({
    status: 'signedIn',
    email: res.user.email,
    name: res.user.name,
    emailVerified: res.user.emailVerified !== false,
    handle: (res as any).handle || (res.user as any).handle || '',
    error: '',
    placement: res.placement ?? null,
  })
}

/**
 * The invite code kept from the landing page pays out the moment the account is signed in and
 * verified — the server refuses it for anyone else or a second time, and the device forgets it either way.
 */
async function claimPendingRef(): Promise<void> {
  const ref = pendingRef()
  if (!ref || !readToken()) return
  try {
    const res = await call<{ credited: boolean; credits: Credits }>('/api/referral/claim', {
      method: 'POST',
      body: { ref },
      timeoutMs: 12_000,
    })
    if (res?.credits) set({ credits: res.credits, referralCode: res.credits.referralCode, referralLink: res.credits.referralLink })
    clearRef()
  } catch {
    /* keep the code for a later sign-in if this call failed for a network reason */
  }
}

export async function signUp(email: string, password: string, name: string, handle?: string, ref?: string): Promise<SignUpOutcome> {
  set({ busy: true, error: '' })
  try {
    const res = await call<AuthReply>('/api/auth/signup', {
      method: 'POST',
      body: { email, password, name, handle: handle?.trim() || undefined, ref: ref || pendingRef() || undefined, browser: browserNonce() },
      auth: false,
    })
    if (res.needsVerification && !res.token) {
      return { needsVerification: true, email: res.email ?? email, ttlMinutes: res.ttlMinutes ?? 10 }
    }
    adoptSession(res)
    await adoptOrPush()
    await claimPendingRef()
    return { needsVerification: false }
  } catch (error) {
    // The account was made but the code could not be sent: keep the learner on the code screen so
    // «Qayta yuborish» can finish the job.
    if (error instanceof CloudError && error.payload?.needsVerification) {
      return {
        needsVerification: true,
        email: error.payload.email ?? email,
        ttlMinutes: error.payload.ttlMinutes ?? 10,
        mailFailed: error.message,
      }
    }
    set({ busy: false, error: error instanceof Error ? error.message : 'Ro‘yxatdan o‘tib bo‘lmadi.' })
    throw error
  } finally {
    set({ busy: false })
  }
}

/** The 6-digit code from the sign-up mail: the only way a new password account gets its session. */
export async function verifySignup(email: string, code: string): Promise<void> {
  set({ busy: true, error: '' })
  try {
    const res = await call<AuthReply>('/api/auth/verify-signup', {
      method: 'POST',
      body: { email, code, browser: browserNonce() },
      auth: false,
    })
    adoptSession(res)
    await adoptOrPush()
    await claimPendingRef()
  } catch (error) {
    set({ busy: false, error: error instanceof Error ? error.message : 'Kod qabul qilinmadi.' })
    throw error
  } finally {
    set({ busy: false })
  }
}

/** «Qayta yuborish» on the verification screen. */
export async function resendSignupCode(email: string): Promise<{ sent: boolean; retryAfterMs: number }> {
  try {
    const res = await call<{ ok: boolean; sent: boolean }>('/api/auth/verify-resend', {
      method: 'POST',
      body: { email, browser: browserNonce() },
      auth: false,
    })
    return { sent: Boolean(res.sent), retryAfterMs: 0 }
  } catch (error) {
    if (error instanceof CloudError && error.code === 'rate_limited') {
      return { sent: false, retryAfterMs: Number(error.payload?.retryAfterMs ?? 60_000) }
    }
    throw error
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  set({ busy: true, error: '' })
  try {
    const res = await call<AuthReply>('/api/auth/signin', {
      method: 'POST',
      body: { email, password, browser: browserNonce() },
      auth: false,
    })
    adoptSession(res)
    await adoptOrPush()
    await claimPendingRef()
  } catch (error) {
    set({ busy: false, error: error instanceof Error ? error.message : 'Kirib bo‘lmadi.' })
    throw error
  } finally {
    set({ busy: false })
  }
}

/** Personal Control Panel: the display name, stored on the account. */
export async function updateName(name: string): Promise<string> {
  const res = await call<{ ok: boolean; user: { name: string } }>('/api/auth/profile', { method: 'POST', body: { name } })
  set({ name: res.user.name })
  return res.user.name
}

/* ── what the server offers on the login screen ───────────────────────────── */

export async function authConfig(): Promise<ServerConfig | null> {
  if (!cloudAvailable) return null
  try {
    const cfg = await call<ServerConfig & { ok: boolean }>('/api/auth/config', { auth: false, timeoutMs: 8000 })
    const clean: ServerConfig = {
      password: true,
      google: Boolean(cfg.google),
      telegram: Boolean(cfg.telegram),
      telegramBotUsername: cfg.telegramBotUsername || 'iqra_uz_bot',
      kakaoEnabled: cfg.kakaoEnabled !== false,
      kakao: Boolean(cfg.kakao),
      emailCode: Boolean(cfg.emailCode),
      mailProvider: cfg.mailProvider ?? null,
      signupVerification: Boolean(cfg.signupVerification),
      storage: Boolean(cfg.storage),
      storageQuotaBytes: Number(cfg.storageQuotaBytes ?? 1_073_741_824),
    }
    set({ config: clean })
    return clean
  } catch (error) {
    // A signed-out visitor whose phone has no connection: remember that the server is unreachable so
    // the door offers the offline «continue as guest» way in instead of dead sign-in buttons.
    if (!readToken() && snapshot.status === 'signedOut' && error instanceof CloudError && (error.code === 'offline' || error.code === 'timeout')) {
      set({ status: 'error', error: error.message })
    }
    return snapshot.config
  }
}

/** Google sign-in is a redirect to the Worker, which comes back to the app with `?auth=ok&token=…`. */
export const googleSignInUrl = (): string => {
  // The host this page is on travels with the request: the Worker returns the learner to the same
  // site (iqra.useclasspilot.com or the pages.dev address) instead of always to one of them.
  let from = ''
  try {
    from = encodeURIComponent(window.location.origin)
  } catch {
    from = ''
  }
  return `${API_BASE}/api/auth/google${from ? `?from=${from}` : ''}`
}

/* ── KakaoTalk sign-in (redirect) + Telegram Login Widget (callback POST) ─── */

export const kakaoSignInUrl = (): string => {
  let from = ''
  try {
    from = encodeURIComponent(window.location.origin)
  } catch {
    from = ''
  }
  return `${API_BASE}/api/auth/kakao${from ? `?from=${from}` : ''}`
}

/**
 * #10714 · a browser that is already signed in attaches the provider to THAT account. An explicit
 * link ticket travels in the redirect URL, so it works even where iPhone Safari blocks the API
 * cookie (Safari / installed PWA). A signed-out browser uses the ordinary sign-in URL.
 */
export async function startGoogleSignIn(): Promise<void> {
  if (readToken()) {
    const res = await linkStart('google')
    if (res.url) {
      window.location.href = res.url
      return
    }
  }
  window.location.href = googleSignInUrl()
}

export async function startKakaoSignIn(): Promise<void> {
  if (readToken()) {
    const res = await linkStart('kakao')
    if (res.url) {
      window.location.href = res.url
      return
    }
  }
  window.location.href = kakaoSignInUrl()
}

export interface TelegramUser {
  id: number
  first_name?: string
  last_name?: string
  username?: string
  photo_url?: string
  auth_date: number
  hash: string
}

export async function telegramSignIn(user: TelegramUser): Promise<void> {
  set({ busy: true, error: '' })
  try {
    // #10714 · send the session token when signed in: the Worker links Telegram to this account.
    const res = await call<AuthReply>('/api/auth/telegram', { method: 'POST', body: user })
    adoptSession(res)
    if ((res as any).credits) set({ credits: (res as any).credits })
    await adoptOrPush()
    await claimPendingRef()
  } finally {
    set({ busy: false })
  }
}

/* ── v12.1 · 1-tap native Telegram app sign-in (@iqra_uz_bot) ────────────────
 * The browser asks the Worker for a one-time `login_<code>` and its t.me deep link, which opens
 * Telegram Desktop / iOS natively (no phone number typed in the browser). While the learner taps
 * «Start» in Telegram the page polls; the poll that finds the code done receives the session once. */

export interface TelegramLoginStart {
  code: string
  deepLink: string
  botUsername: string
  expiresInMs: number
}

export async function telegramLoginInit(): Promise<TelegramLoginStart> {
  // #10714 · with a session token the Worker stores this account as the login's target, so the
  // bot webhook attaches Telegram to it instead of creating another account.
  const res = await call<TelegramLoginStart & { ok: boolean }>('/api/auth/telegram-init', {
    method: 'POST',
    timeoutMs: 12_000,
  })
  if (!res?.code || !res?.deepLink) throw new CloudError('Telegram havolasi olinmadi.', 'telegram_login_unavailable')
  return {
    code: res.code,
    deepLink: res.deepLink,
    botUsername: res.botUsername || 'iqra_uz_bot',
    expiresInMs: Number(res.expiresInMs ?? 600_000),
  }
}

/** v15 · Telegram's «🚀 Iqra'ga qaytish» opens /?tg_login=<code>; take the code out of the URL once. */
export function takeTelegramLoginFromUrl(): string {
  try {
    const url = new URL(window.location.href)
    const code = url.searchParams.get('tg_login')
    if (!code) return ''
    url.searchParams.delete('tg_login')
    window.history.replaceState(null, '', url.toString())
    return code
  } catch {
    return ''
  }
}

/** Redeem the tg_login code (retrying briefly while Telegram finishes the handshake) and sign in. */
export async function completeTelegramLogin(code: string, attempts = 8): Promise<boolean> {
  if (!cloudAvailable) return false
  set({ status: 'checking' })
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await telegramLoginPoll(code)
      if (res === 'done') return true
      if (res === 'expired') return false
    } catch {
      /* the next attempt retries a transient network error */
    }
    await new Promise((resolve) => window.setTimeout(resolve, 1200))
  }
  return false
}

export type TelegramPollResult = 'pending' | 'expired' | 'done'

/** v18 · The bot's «🌐 Iqra'ni ochish» button opens /?tg_open=<signed token>; take it out of the URL once. */
export function takeTelegramOpenFromUrl(): string {
  try {
    const url = new URL(window.location.href)
    const token = url.searchParams.get('tg_open')
    if (!token) return ''
    url.searchParams.delete('tg_open')
    window.history.replaceState(null, '', url.toString())
    return token
  } catch {
    return ''
  }
}

/** Redeem a signed tg_open token for a real session (auto-login from the Telegram bot). */
export async function completeTelegramOpen(rawToken: string): Promise<boolean> {
  if (!cloudAvailable || !rawToken) return false
  set({ status: 'checking' })
  try {
    const res = await call<AuthReply & { credits?: Credits }>('/api/auth/tg-open', {
      method: 'POST',
      body: { token: rawToken },
      auth: false,
      timeoutMs: 12_000,
    })
    if (!res?.token || !res?.user) {
      set({ status: 'signedOut' })
      return false
    }
    adoptSession(res)
    if ((res as any).credits) set({ credits: (res as any).credits })
    await adoptOrPush()
    await claimPendingRef()
    return true
  } catch {
    set({ status: 'signedOut' })
    return false
  }
}

/** Poll a login code; on `done` the session is adopted here (token saved, state pushed). */
export async function telegramLoginPoll(code: string): Promise<TelegramPollResult> {
  const res = await call<AuthReply & { status?: TelegramPollResult }>(
    `/api/auth/telegram-poll?code=${encodeURIComponent(code)}`,
    { auth: false, timeoutMs: 10_000 },
  )
  if (res.status !== 'done' || !res.token) return res.status === 'done' ? 'expired' : (res.status ?? 'pending')
  adoptSession(res)
  if ((res as any).credits) set({ credits: (res as any).credits })
  await adoptOrPush()
  await claimPendingRef()
  return 'done'
}

/** Onboarding finished: claim the 20-credit welcome balance and report the 15% head-start. */
export async function welcomeBonus(): Promise<{ credits: Credits | null; headStartPct: number } | null> {
  if (!readToken()) return null
  try {
    const res = await call<{ ok: boolean; credits: Credits; welcomeCredits: number; headStartPct: number }>('/api/auth/welcome', {
      method: 'POST',
      timeoutMs: 10_000,
    })
    if (res.credits) set({ credits: res.credits })
    return { credits: res.credits ?? null, headStartPct: res.headStartPct ?? 15 }
  } catch {
    return null
  }
}

/** Re-read /api/auth/me and refresh the Telegram linking snapshot. */
export async function refreshTelegram(): Promise<{ linked: boolean; notify: boolean; botUsername: string } | null> {
  if (!readToken()) return null
  try {
    const res = await call<MeReply>('/api/auth/me', { timeoutMs: 8000 })
    set({ telegram: res.telegram ?? null })
    return res.telegram ?? null
  } catch {
    return null
  }
}

/* ── per-user Telegram bot (@iqra_uz_bot) ── */

export async function telegramLink(): Promise<{ url: string; botUsername: string; linked: boolean; notify: boolean } | null> {
  try {
    const res = await call<{ ok: boolean; url: string; botUsername: string; linked: boolean; notify: boolean }>('/api/telegram/link', {
      method: 'POST',
      timeoutMs: 12_000,
    })
    if (res?.url) return res
    return null
  } catch {
    return null
  }
}

export async function telegramPrefs(notify: boolean): Promise<{ linked: boolean; notify: boolean; botUsername: string } | null> {
  try {
    const res = await call<{ ok: boolean; linked: boolean; notify: boolean; botUsername: string }>('/api/telegram/prefs', {
      method: 'POST',
      body: { notify },
    })
    set({ telegram: { linked: res.linked, notify: res.notify, botUsername: res.botUsername } })
    return res
  } catch {
    return null
  }
}

export async function telegramTest(): Promise<boolean> {
  try {
    const res = await call<{ ok: boolean; sent: boolean }>('/api/telegram/test', { method: 'POST' })
    return Boolean(res.sent)
  } catch {
    return false
  }
}

/** Ask the Worker to push an automatic Telegram notification (mock / placement) when linked. */
export async function notifyEvent(input: { kind: 'mock' | 'placement' | 'certificate'; exam?: string; score?: number; xp?: number; weak?: string; stage?: number; tier?: string }): Promise<void> {
  if (!readToken()) return
  try {
    await call('/api/telegram/notify', { method: 'POST', body: input, timeoutMs: 8000 })
  } catch {
    /* a quiet notification is best-effort */
  }
}

/* ── TOPIK writing correction (AI Ustoz) ── */

export interface WritingCorrection {
  from_ko: string
  to_ko: string
  why_uz: string
  why_en: string
}

export interface WritingReply {
  ok: boolean
  corrected_ko?: string
  natural_ko?: string
  score?: number
  corrections?: WritingCorrection[]
  feedback_uz?: string
  feedback_en?: string
  message?: string
  error?: string
}

export async function writingCheck(input: { text: string; topic?: string; level?: string }): Promise<WritingReply> {
  try {
    return await call<WritingReply>('/api/writing', { method: 'POST', body: input, timeoutMs: 32_000 })
  } catch (e) {
    const err = e as CloudError
    return {
      ok: false,
      error: err.code || 'error',
      message:
        err.code === 'ai_credits_exhausted'
          ? "Bugungi AI limiti tugadi — do'st taklif qilib +25 kredit oling yoki ertaga qayta urinib ko‘ring."
          : err.message || 'AI Ustoz hozir javob bera olmadi.',
    }
  }
}

/* ── public pre-signup concierge chat ── */

export interface PublicChatReply {
  ok: boolean
  reply?: string
  message?: string
  error?: string
  remaining?: number
  limit?: number
}

export async function publicChat(input: {
  message: string
  lang: 'uz' | 'en'
  history: { role: 'user' | 'assistant'; content: string }[]
}): Promise<PublicChatReply> {
  if (!API_BASE) return { ok: false, error: 'no_api', message: 'AI Ustoz is offline in this build.' }
  try {
    return await call<PublicChatReply>('/api/public/chat', {
      method: 'POST',
      body: input,
      auth: false,
      timeoutMs: 26_000,
    })
  } catch (e) {
    const err = e as CloudError
    return {
      ok: false,
      error: err.code || 'error',
      message: err.message || (input.lang === 'en' ? 'AI Ustoz is not answering right now.' : 'AI Ustoz hozir javob bera olmadi.'),
      remaining: (err.payload as any)?.remaining,
      limit: (err.payload as any)?.limit,
    }
  }
}

/* ── 6-digit email code ───────────────────────────────────────────────────── */

const BROWSER_KEY = 'kiip-uz.browser.v1'

/** A per-browser nonce, kept in localStorage, so only the browser that asked for a code can use it. */
export function browserNonce(): string {
  try {
    const saved = localStorage.getItem(BROWSER_KEY)
    if (saved && saved.length >= 20) return saved
    const fresh = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 40)
    localStorage.setItem(BROWSER_KEY, fresh)
    return fresh
  } catch {
    return 'no-storage-browser'
  }
}

export async function emailCodeStart(email: string): Promise<{ ok: true; ttlMinutes: number }> {
  return call('/api/auth/email/start', { method: 'POST', body: { email, browser: browserNonce() }, auth: false })
}

export async function emailCodeVerify(email: string, code: string, name?: string): Promise<void> {
  set({ busy: true, error: '' })
  try {
    const res = await call<AuthReply>('/api/auth/email/verify', {
      method: 'POST',
      body: { email, code, browser: browserNonce(), name },
      auth: false,
    })
    adoptSession(res)
    await adoptOrPush()
    await claimPendingRef()
  } catch (error) {
    set({ busy: false, error: error instanceof Error ? error.message : 'Kod qabul qilinmadi.' })
    throw error
  } finally {
    set({ busy: false })
  }
}

/* ── placement test ───────────────────────────────────────────────────────── */

/** v16.3 (#10927) · save the daily goal (45 / 80 / 120 min) to the account's placement row right away. */
export async function saveDailyGoal(tier: 'core' | 'standard' | 'full'): Promise<Placement | null> {
  if (!cloudAvailable || !readToken()) return null
  try {
    const res = await call<{ ok: boolean; placement: Placement | null }>('/api/placement/goal', { method: 'POST', body: { tier } })
    if (res?.placement) set({ placement: res.placement })
    return res?.placement ?? null
  } catch {
    return null
  }
}

export async function savePlacement(input: { score: number; stage: number; tier: string; answers: boolean[] }): Promise<Placement | null> {
  if (!cloudAvailable || !readToken()) return null
  try {
    const res = await call<{ placement: Placement }>('/api/placement', { method: 'POST', body: input })
    set({ placement: res.placement })
    return res.placement
  } catch {
    return null
  }
}

/* ── BYOK keys ────────────────────────────────────────────────────────────── */

export interface SavedKey {
  provider: string
  last4: string
  updatedAt: number
}

export async function listKeys(): Promise<SavedKey[]> {
  if (!cloudAvailable || !readToken()) return []
  try {
    const res = await call<{ keys: SavedKey[] }>('/api/vault/keys')
    return res.keys ?? []
  } catch {
    return []
  }
}

export async function saveKey(provider: 'gemini' | 'upstage' | 'openrouter', key: string): Promise<{ last4: string; models: string[] }> {
  return call('/api/vault/key', { method: 'POST', body: { provider, key } })
}

export async function deleteKey(provider: 'gemini' | 'upstage' | 'openrouter'): Promise<void> {
  await call('/api/vault/key', { method: 'DELETE', body: { provider } })
}

/** Keep working without the cloud when the API itself is unreachable. */
export function continueAsGuest() {
  set({ status: 'guest', error: '' })
}

export async function signOut(): Promise<void> {
  try {
    await call('/api/auth/signout', { method: 'POST' })
  } catch {
    /* the token is dropped locally either way */
  }
  writeToken(null)
  writeSyncedAt(0)
  set({ status: 'signedOut', email: '', name: '', emailVerified: false, handle: '', credits: null, referralCode: '', referralLink: '', lastSyncAt: null, placement: null, error: '', identities: [] })
}

interface MeReply {
  user: { id: string; email: string; name: string; emailVerified?: boolean; handle?: string }
  handle?: string
  referralCode?: string
  referralLink?: string
  credits?: Credits
  serverUpdatedAt: number | null
  placement: Placement | null
  engines: string[]
  telegram?: { linked: boolean; notify: boolean; botUsername: string } | null
  identities?: CloudIdentity[]
}

/* ── v16 · linked accounts (Google / KakaoTalk / Telegram / Email on one user_id) ── */

export interface IdentitiesReply {
  ok: boolean
  identities: CloudIdentity[]
  primaryEmail: string
  available: { google: boolean; kakao: boolean; telegram: boolean; email: boolean }
}

export async function listIdentities(): Promise<IdentitiesReply | null> {
  if (!cloudAvailable || !readToken()) return null
  try {
    const res = await call<IdentitiesReply>('/api/auth/identities', { timeoutMs: 8000 })
    const clean: IdentitiesReply = {
      ok: Boolean(res?.ok),
      identities: Array.isArray(res?.identities) ? res.identities : [],
      primaryEmail: String(res?.primaryEmail || ''),
      available: {
        google: Boolean(res?.available?.google),
        kakao: Boolean(res?.available?.kakao),
        telegram: Boolean(res?.available?.telegram),
        email: Boolean(res?.available?.email),
      },
    }
    set({ identities: clean.identities })
    return clean
  } catch {
    return null
  }
}

/**
 * v16.4 · Email link for an account that has no real address yet (Telegram/Kakao only): a 6-digit
 * code proves the address. If the address already belongs to an older Iqra account, the server
 * folds this provider-only account into it and the session follows (`switched`).
 */
export async function linkEmailStart(
  email: string,
): Promise<{ ok: boolean; alreadyLinked?: boolean; mergingAccount?: boolean; identities?: CloudIdentity[]; message?: string }> {
  try {
    const res = await call<{ ok: boolean; alreadyLinked?: boolean; mergingAccount?: boolean; identities?: CloudIdentity[] }>(
      '/api/auth/link/email/start',
      { method: 'POST', body: { email, browser: browserNonce() }, timeoutMs: 15_000 },
    )
    if (res?.identities) set({ identities: res.identities })
    return { ok: true, alreadyLinked: res.alreadyLinked, mergingAccount: res.mergingAccount, identities: res.identities }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Kod yuborilmadi.' }
  }
}

export async function linkEmailVerify(
  email: string,
  code: string,
): Promise<{ ok: boolean; switched?: boolean; identities?: CloudIdentity[]; message?: string }> {
  try {
    const res = await call<{ ok: boolean; switched?: boolean; identities?: CloudIdentity[] }>('/api/auth/link/email/verify', {
      method: 'POST',
      body: { email, code: code.trim(), browser: browserNonce() },
      timeoutMs: 15_000,
    })
    if (res?.identities) set({ identities: res.identities })
    if (res?.switched) await reloadAccountFromCloud()
    return { ok: true, switched: Boolean(res?.switched), identities: res?.identities }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Kod qabul qilinmadi.' }
  }
}

/** After an account merge: read the surviving account and its merged progress from the cloud. */
export async function reloadAccountFromCloud(): Promise<void> {
  if (!cloudAvailable || !readToken()) return
  try {
    const res = await me()
    set({
      status: 'signedIn',
      email: res.user.email,
      name: res.user.name,
      emailVerified: res.user.emailVerified !== false,
      handle: res.handle || res.user.handle || '',
      credits: res.credits ?? null,
      referralCode: res.referralCode ?? '',
      referralLink: res.referralLink ?? '',
      placement: res.placement ?? null,
      engines: res.engines ?? [],
      telegram: res.telegram ?? null,
      identities: res.identities ?? [],
    })
    const remote = await call<PullReply>('/api/sync')
    if (remote.state) {
      actions.replaceState(remote.state)
      writeSyncedAt(remote.updatedAt ?? Date.now())
      set({ lastSyncAt: remote.updatedAt ?? Date.now(), status: 'synced', error: '' })
    }
  } catch {
    /* a refresh failure leaves the current screen usable */
  }
}

/** v16 · one-tap Email link for the account's own verified address */
export async function linkEmailProvider(): Promise<{ ok: boolean; identities?: CloudIdentity[]; message?: string }> {
  try {
    const res = await call<{ ok: boolean; identities?: CloudIdentity[]; message?: string }>('/api/auth/link/email', {
      method: 'POST',
      body: {},
      timeoutMs: 12_000,
    })
    if (res?.identities) set({ identities: res.identities })
    return { ok: Boolean(res?.ok), identities: res?.identities, message: res?.message }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Could not link email.' }
  }
}

export async function linkStart(provider: 'google' | 'kakao'): Promise<{ url?: string; message?: string }> {
  let from = ''
  try {
    from = window.location.origin
  } catch {
    from = ''
  }
  try {
    const res = await call<{ ok: boolean; url?: string; message?: string }>('/api/auth/link/start', {
      method: 'POST',
      body: { provider, from },
      timeoutMs: 12_000,
    })
    return { url: res?.url, message: res?.message }
  } catch (e) {
    return { message: e instanceof Error ? e.message : 'Link could not start.' }
  }
}

export async function unlinkProvider(
  provider: 'google' | 'kakao' | 'telegram' | 'email',
): Promise<{ ok: boolean; identities?: CloudIdentity[]; message?: string }> {
  try {
    const res = await call<{ ok: boolean; identities?: CloudIdentity[]; message?: string }>('/api/auth/link/unlink', {
      method: 'POST',
      body: { provider },
      timeoutMs: 12_000,
    })
    if (res?.identities) set({ identities: res.identities })
    return { ok: Boolean(res?.ok), identities: res?.identities, message: res?.message }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Could not unlink.' }
  }
}

async function me(): Promise<MeReply> {
  return call('/api/auth/me')
}

/* ── state sync ───────────────────────────────────────────────────────────── */

type PushReply = { ok: boolean; updatedAt: number; bytes: number }
type PullReply = { ok: boolean; state: AppState | null; updatedAt: number | null }

const stripVolatile = (state: AppState): AppState => ({ ...state, seenIntro: state.seenIntro })

export async function pushState(): Promise<number> {
  const res = await call<PushReply>('/api/sync', {
    method: 'POST',
    body: { state: stripVolatile(getState()), stats: statsPayload(getState()) },
  })
  writeSyncedAt(res.updatedAt)
  set({ lastSyncAt: res.updatedAt, status: 'synced', error: '' })
  return res.updatedAt
}

/**
 * First contact after sign-in: the server copy wins when it is newer than the
 * last sync this device saw; otherwise this device pushes what it already has.
 * That is what carries progress between a phone and a computer.
 */
async function adoptOrPush(): Promise<void> {
  set({ status: 'syncing', busy: true })
  try {
    const remote = await call<PullReply>('/api/sync')
    const localAt = readSyncedAt()
    if (remote.state && (remote.updatedAt ?? 0) > localAt) {
      actions.replaceState(remote.state)
      writeSyncedAt(remote.updatedAt ?? Date.now())
      set({ lastSyncAt: remote.updatedAt ?? Date.now(), status: 'synced', error: '' })
    } else {
      await pushState()
    }
  } catch (error) {
    set({ status: 'error', error: error instanceof Error ? error.message : 'Sinxronlashmadi.' })
  } finally {
    set({ busy: false })
  }
}

export async function syncNow(): Promise<void> {
  if (!readToken()) return
  set({ busy: true, status: 'syncing', error: '' })
  try {
    const remote = await call<PullReply>('/api/sync')
    if (remote.state && (remote.updatedAt ?? 0) > readSyncedAt()) {
      actions.replaceState(remote.state)
      writeSyncedAt(remote.updatedAt ?? Date.now())
      set({ lastSyncAt: remote.updatedAt ?? Date.now(), status: 'synced' })
    } else {
      await pushState()
      set({ status: 'synced' })
    }
  } catch (error) {
    set({ status: 'error', error: error instanceof Error ? error.message : 'Sinxronlashmadi.' })
  } finally {
    set({ busy: false })
  }
}

let pushTimer: number | undefined

/** Every local change is pushed a moment later — the app keeps working offline. */
function schedulePush() {
  if (!readToken()) return
  window.clearTimeout(pushTimer)
  pushTimer = window.setTimeout(() => {
    pushState().catch((error) => set({ status: 'error', error: String(error?.message ?? error) }))
  }, 1600)
}

let booted = false

export async function bootCloud(): Promise<void> {
  if (booted || !cloudAvailable) return
  booted = true
  subscribeState(schedulePush)
  // Google sign-in comes back from the Worker with the session token in the query string.
  try {
    const url = new URL(window.location.href)
    const fromGoogle = url.searchParams.get('token')
    if (fromGoogle) {
      writeToken(fromGoogle)
      url.searchParams.delete('token')
      url.searchParams.delete('auth')
      window.history.replaceState(null, '', url.toString())
    }
  } catch {
    /* nothing to import */
  }
  void authConfig()
  if (!readToken()) {
    set({ status: 'signedOut' })
    return
  }
  set({ status: 'checking' })
  try {
    const res = await me()
    set({
      status: 'signedIn',
      email: res.user.email,
      name: res.user.name,
      emailVerified: res.user.emailVerified !== false,
      handle: res.handle || res.user.handle || '',
      credits: res.credits ?? null,
      referralCode: res.referralCode ?? '',
      referralLink: res.referralLink ?? '',
      lastSyncAt: readSyncedAt() || null,
      placement: res.placement ?? null,
      engines: res.engines ?? [],
      telegram: res.telegram ?? null,
      identities: res.identities ?? [],
    })
    await adoptOrPush()
    await claimPendingRef()
  } catch (error) {
    if (error instanceof CloudError && error.status === 401) {
      writeToken(null)
      set({ status: 'signedOut', email: '', name: '' })
    } else {
      set({ status: 'error', error: error instanceof Error ? error.message : 'Ulanish yo‘q.' })
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && readToken()) {
      syncNow().catch(() => undefined)
    }
  })
  window.addEventListener('online', () => {
    if (readToken()) syncNow().catch(() => undefined)
  })
}

/* ── AI: video companion ──────────────────────────────────────────────────── */

export interface GuideFlashcard {
  ko: string
  ro: string
  uz: string
  example_ko: string
  example_uz: string
}

export interface GuideQuizItem {
  q_ko: string
  q_uz: string
  options: string[]
  answer: number
  explain_uz: string
}

export interface VideoGuide {
  title_uz: string
  summary_uz: string
  sections: { heading_uz: string; body_uz: string }[]
  expressions: { ko: string; uz: string; note_uz: string }[]
  flashcards: GuideFlashcard[]
  quiz: GuideQuizItem[]
}

export async function videoGuide(input: {
  videoId: string
  title: string
  unit: string
  level?: string
}): Promise<{ guide: VideoGuide; cached: boolean; model: string; engine: string }> {
  return call('/api/video-ai', { method: 'POST', body: { ...input, level: input.level ?? '초급2 → 중급1' }, timeoutMs: 120_000 })
}

/* ── AI: the connected agent ──────────────────────────────────────────────── */

export interface AgentAction {
  type: 'create_flashcard' | 'add_to_mistakes' | 'toggle_checklist' | 'set_tier' | 'create_mini_quiz'
  ko?: string
  ro?: string
  uz?: string
  example_ko?: string
  example_uz?: string
  title_ko?: string
  answer_ko?: string
  note_uz?: string
  kind?: string
  step_id?: string
  done?: boolean
  tier?: string
  questions?: GuideQuizItem[]
}

export interface AttachmentPayload {
  name: string
  mime: string
  /** images and PDFs */
  base64?: string
  /** txt / md, already read in the browser */
  text?: string
}

export async function agentChat(input: {
  message: string
  appContext: Record<string, unknown>
  history: { role: 'user' | 'agent'; content: string }[]
  attachments?: AttachmentPayload[]
  engine?: string
  threadId?: string | null
  screen?: string
  /** the interface language, so AI Ustoz answers in it */
  lang?: 'uz' | 'en'
}): Promise<{
  reply: string
  actions: AgentAction[]
  threadId: string | null
  model: string
  engine: string
  vision: boolean
  documentParse: string | null
  signedIn: boolean
  sources?: { title: string; url: string }[]
}> {
  return call('/api/agent/chat', { method: 'POST', body: input, timeoutMs: 90_000 })
}

/* ── Video Studio · Deep AI Study Pack ───────────────────────────────────── */

export interface StudioPackExample {
  ko: string
  ro: string
  meaning: string
}

export interface StudioPackGrammar {
  pattern: string
  explanation: string
  examples: StudioPackExample[]
}

export interface StudioPackCard {
  ko: string
  ro: string
  meaning: string
}

export interface StudioPackQuiz {
  q: string
  options: string[]
  answer: number
  hint: string
  explanation: string
}

export interface StudioPack {
  title: string
  overview: string
  grammar: StudioPackGrammar[]
  usageRules: string[]
  cultureTips: string[]
  subtitles: StudioPackExample[]
  flashcards: StudioPackCard[]
  quiz: StudioPackQuiz[]
  studyTip: string
  lang: 'uz' | 'en'
}

export async function studioStudyPack(input: {
  videoId: string
  lang: 'uz' | 'en'
  video: {
    yt: string
    title_uz: string
    title_en: string
    author: string
    minutes: number
    level: number
    track: string
    desc_uz: string
    desc_en: string
    points_uz: string[]
    points_en: string[]
    cards: { ko: string; ro: string; uz: string; en: string }[]
  }
}): Promise<{ pack: StudioPack; cached: boolean; model: string; engine: string }> {
  return call('/api/studio/pack', { method: 'POST', body: input, timeoutMs: 90_000 })
}

/* ── AI Ustoz: New Chat + So'nggi suhbatlar ──────────────────────────────── */

export interface AgentThread {
  id: string
  title: string
  screen: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export interface ThreadMessage {
  id: number
  role: 'user' | 'agent'
  content: string
  engine: string
  files: string[]
  createdAt: number
}

export async function listThreads(): Promise<AgentThread[]> {
  if (!cloudAvailable || !readToken()) return []
  try {
    const res = await call<{ threads: AgentThread[] }>('/api/agent/threads', { timeoutMs: 12_000 })
    return res.threads ?? []
  } catch {
    return []
  }
}

export async function openThread(id: string): Promise<{ thread: AgentThread; messages: ThreadMessage[] } | null> {
  if (!cloudAvailable || !readToken()) return null
  try {
    return await call<{ thread: AgentThread; messages: ThreadMessage[] }>(`/api/agent/threads/${encodeURIComponent(id)}`, {
      timeoutMs: 12_000,
    })
  } catch {
    return null
  }
}

export async function createThread(screen: string, title = 'Yangi suhbat'): Promise<AgentThread | null> {
  if (!cloudAvailable || !readToken()) return null
  try {
    const res = await call<{ thread: AgentThread }>('/api/agent/threads', { method: 'POST', body: { screen, title } })
    return res.thread
  } catch {
    return null
  }
}

export async function deleteThread(id: string): Promise<boolean> {
  if (!cloudAvailable || !readToken()) return false
  try {
    await call(`/api/agent/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' })
    return true
  } catch {
    return false
  }
}

/* ── the 1 GB vault: files in R2, listed and quota-checked by the Worker ─── */

export const FILE_QUOTA_BYTES = 1_073_741_824

export interface VaultFile {
  id: string
  name: string
  mime: string
  size: number
  purpose: string
  createdAt: number
}

export interface VaultListing {
  files: VaultFile[]
  usedBytes: number
  quotaBytes: number
}

export async function listFiles(): Promise<VaultListing> {
  if (!cloudAvailable || !readToken()) return { files: [], usedBytes: 0, quotaBytes: FILE_QUOTA_BYTES }
  try {
    const res = await call<VaultListing>('/api/files', { timeoutMs: 12_000 })
    return { files: res.files ?? [], usedBytes: res.usedBytes ?? 0, quotaBytes: res.quotaBytes ?? FILE_QUOTA_BYTES }
  } catch {
    return { files: [], usedBytes: 0, quotaBytes: FILE_QUOTA_BYTES }
  }
}

/** Multipart upload — the only call that cannot go through the JSON helper. */
export async function uploadFile(file: File | Blob, name: string, purpose: 'upload' | 'ai' | 'study' = 'upload'): Promise<VaultFile> {
  if (!cloudAvailable || !readToken()) throw new CloudError('Kirish kerak — fayl saqlanmadi.', 'signed_out')
  const form = new FormData()
  form.append('file', file, name)
  form.append('name', name)
  form.append('purpose', purpose)
  const res = await fetch(`${API_BASE}/api/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${readToken()}` },
    body: form,
  })
  const data: any = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new CloudError(data?.message ?? 'Fayl yuklanmadi.', data?.error ?? 'upload_failed', res.status, data)
  }
  return data.file as VaultFile
}

export async function deleteFile(id: string): Promise<{ usedBytes: number; quotaBytes: number }> {
  return call(`/api/files/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Download through the signed-in fetch, so the 1 GB stays private to the account. */
export async function downloadFile(file: VaultFile): Promise<void> {
  if (!cloudAvailable || !readToken()) throw new CloudError('Kirish kerak.', 'signed_out')
  const res = await fetch(`${API_BASE}/api/files/${encodeURIComponent(file.id)}`, {
    headers: { Authorization: `Bearer ${readToken()}` },
  })
  if (!res.ok) throw new CloudError('Fayl yuklab olinmadi.', 'download_failed', res.status)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/* ── AI: dialogue roleplay coach ─────────────────────────────────────────── */

export interface DialogueCorrection {
  ok: boolean
  correction_uz: string
  corrected_ko: string
  natural_ko: string
  note_uz: string
  followup_ko: string
  followup_uz: string
  model: string
}

export async function dialogueCheck(input: {
  scene: string
  level: string
  turns: { role: 'partner' | 'me'; ko: string }[]
  reply: string
}): Promise<DialogueCorrection> {
  return call('/api/agent/dialogue', { method: 'POST', body: input, timeoutMs: 45_000 })
}

/* ── Aloqa (support) ─────────────────────────────────────────────────────── */

export const CONTACT_TOPICS = ['Umumiy savol', 'Texnik muammo', 'Hisob va kirish', 'Hamkorlik', 'Taklif'] as const

export async function sendContact(input: {
  name: string
  email: string
  topic: string
  message: string
  hp?: string
}): Promise<{ ok: boolean; accepted?: boolean; ref?: string | null; withinHours?: number }> {
  return call('/api/contact', { method: 'POST', body: input, timeoutMs: 25_000, auth: false })
}

/* ── deleting the account ────────────────────────────────────────────────── */

/**
 * The irreversible one. `confirm` must repeat the account's email address (the Worker refuses
 * anything else), and the caller clears the local session after it resolves.
 */
export async function deleteAccount(confirm: string): Promise<{
  ok: boolean
  deleted: boolean
  filesRemoved: number
  rowsRemoved: number
  message: string
}> {
  return call('/api/account', { method: 'DELETE', body: { confirm }, timeoutMs: 40_000 })
}
