/**
 * Iqra — Worker bindings and small crypto helpers shared by every module.
 */

export interface Env {
  DB: any
  AI: any
  /** R2 bucket holding every user's uploaded files (1 GB each). */
  UPLOADS?: any
  AI_MODEL?: string
  AI_FALLBACK_MODEL?: string
  /** HMAC key for session ids. Without it the id falls back to SHA-256 of the token (v4 scheme). */
  SESSION_SECRET?: string
  /** 32-byte hex/base64 master key for the BYOK vault (AES-256-GCM). */
  KEY_ENCRYPTION_KEY?: string
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
  GEMINI_FALLBACK_MODEL?: string
  OPENROUTER_API_KEY?: string
  OPENROUTER_MODEL?: string
  UPSTAGE_API_KEY?: string
  UPSTAGE_MODEL?: string
  BREVO_API_KEY?: string
  RESEND_API_KEY?: string
  MAIL_FROM?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  APP_BASE_URL?: string
  /** @iqra_uz_bot — verifies Telegram Login Widget HMAC-SHA256 hashes. */
  TELEGRAM_BOT_TOKEN?: string
  /** Kakao Developers app secret for the Iqra app (App ID 1700603). */
  KAKAO_CLIENT_SECRET?: string
  /** Optional overrides; the defaults are the Iqra app's public values. */
  KAKAO_CLIENT_ID?: string
  KAKAO_REDIRECT_URI?: string
}

/** A 1 GB vault per account, counted in bytes. */
export const FILE_QUOTA_BYTES = 1_073_741_824

/** One file may not exceed this; the Worker reads it into memory to put it in R2. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024

export const enc = new TextEncoder()
export const dec = new TextDecoder()

export const b64 = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : buf)))

export const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/** URL-safe base64 of a short ASCII string (an origin), padding stripped. */
export const b64url = (s: string) =>
  btoa(String.fromCharCode(...enc.encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export const unb64url = (s: string) =>
  dec.decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

export const hex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf instanceof Uint8Array ? buf : buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export const uuid = () => crypto.randomUUID()

export async function sha256hex(input: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(input)))
}

/** HMAC-SHA-256 of `message` under `secret`, hex. */
export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)))
}

/** Length-independent compare; the loop always walks the longer input. */
export function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

export function randomToken(bytes = 32): string {
  return b64(crypto.getRandomValues(new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function newId(): string {
  return crypto.randomUUID()
}

export const str = (v: unknown, max = 600): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function strList(v: unknown, n: number, max = 200): string[] {
  if (!Array.isArray(v)) return []
  return v.filter((x) => typeof x === 'string' && x.trim()).slice(0, n).map((x) => str(x, max))
}

export const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 160

export const normaliseEmail = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null
  const email = raw.trim().toLowerCase()
  return emailOk(email) ? email : null
}

/** JSON out of a model answer that may be fenced, prefixed or wrapped. */
export function extractJson(text: string): any {
  if (!text) return null
  let t = String(text).trim()
  t = t.replace(/^```(?:json)?/i, '').replace(/```\s*$/, '').trim()
  try {
    return JSON.parse(t)
  } catch {
    /* brace slicing below */
  }
  const start = t.indexOf('{')
  const end = t.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(t.slice(start, end + 1))
    } catch {
      /* give up */
    }
  }
  return null
}
