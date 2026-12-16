/**
 * Shared HTTP helpers: one CORS policy for the app's own origins, one JSON reply shape, and one body
 * reader with its size ceiling. Every route in index.ts, v7.ts and contact.ts goes through these.
 *
 * The app lives on two hosts — the custom domain `iqra.useclasspilot.com` and the Pages project name
 * `kiip-uzbek-prep.pages.dev` — so both are first-class origins here, together with any other
 * `*.useclasspilot.com` subdomain and the Pages/Workers preview hosts.
 */

const MAX_BODY = 400_000

const APP_ORIGINS = [
  /^https:\/\/([a-z0-9-]+\.)*useclasspilot\.com$/i,
  /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.pages\.dev$/i,
  /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i,
]

/** Canonical site, used when a flow has no origin of its own to return to. */
export const CANONICAL_ORIGIN = 'https://iqra.useclasspilot.com'

export const isAppOrigin = (origin: string | null | undefined): boolean =>
  !!origin && APP_ORIGINS.some((re) => re.test(origin))

export function cors(origin: string | null): Record<string, string> {
  const allow = isAppOrigin(origin)
  const h: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
  if (allow && origin) {
    h['Access-Control-Allow-Origin'] = origin
    h['Access-Control-Allow-Credentials'] = 'true'
  }
  return h
}

const originOf = (raw: string | null): string => {
  if (!raw) return ''
  try {
    const u = new URL(raw)
    const origin = `${u.protocol}//${u.host}`
    return isAppOrigin(origin) ? origin : ''
  } catch {
    return ''
  }
}

/**
 * The site the learner is standing on, for a flow that has to come back to it (Google sign-in).
 *
 * A top-level navigation sends no `Origin`, so the page is read from `Referer`; `from` carries the
 * same value explicitly when the app had to leave through a redirect. Anything that is not one of our
 * own origins is ignored — an open redirect is worse than landing on the canonical host.
 */
export function appOriginOf(request: Request, from?: string | null): string {
  const explicit = originOf(from ?? null)
  if (explicit) return explicit
  const header = originOf(request.headers.get('Origin'))
  if (header) return header
  return originOf(request.headers.get('Referer'))
}

export function reply(body: unknown, status: number, request: Request, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...cors(request.headers.get('Origin')), ...extra },
  })
}

export const fail = (status: number, code: string, message: string, request: Request) =>
  reply({ ok: false, error: code, message }, status, request)

export async function readJson(request: Request): Promise<any> {
  const len = Number(request.headers.get('content-length') || 0)
  if (len > MAX_BODY) throw new Error('too_large')
  const text = await request.text()
  if (text.length > MAX_BODY) throw new Error('too_large')
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('bad_json')
  }
}
