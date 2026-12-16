/**
 * Shared HTTP helpers: one CORS policy for the app's own origins, one JSON reply shape, and one body
 * reader with its size ceiling. Every route in index.ts and v7.ts goes through these.
 */

const MAX_BODY = 400_000

const APP_ORIGINS = [
  /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.pages\.dev$/i,
  /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i,
]

export function cors(origin: string | null): Record<string, string> {
  const allow = !!origin && APP_ORIGINS.some((re) => re.test(origin))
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
