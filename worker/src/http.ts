/**
 * Shared HTTP helpers: one CORS policy for the app's own origins, one JSON reply shape, and one body
 * reader with its size ceiling. Every route in index.ts, v7.ts and contact.ts goes through these.
 *
 * v16 · strict allowlist. The app lives on exactly two production origins — the custom domain
 * `iqra.useclasspilot.com` and the Pages project name `kiip-uzbek-prep.pages.dev` — plus the Vite
 * dev servers. The old wildcard patterns (`*.pages.dev`, `*.workers.dev`) meant any Pages preview
 * could pass the OAuth return-origin check and read CORS responses; they are gone.
 */

const MAX_BODY = 400_000

const APP_ORIGINS = new Set<string>([
  'https://iqra.useclasspilot.com',
  'https://kiip-uzbek-prep.pages.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
])

/** Canonical site, used when a flow has no origin of its own to return to. */
export const CANONICAL_ORIGIN = 'https://iqra.useclasspilot.com'

export const isAppOrigin = (origin: string | null | undefined): boolean => !!origin && APP_ORIGINS.has(origin)

/** The headers every API answer carries: no sniffing, no framing, minimal referrer. */
export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

export function cors(origin: string | null): Record<string, string> {
  const allow = isAppOrigin(origin)
  const h: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    ...SECURITY_HEADERS,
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
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...cors(request.headers.get('Origin')),
      ...extra,
    },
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
