/**
 * Shared abuse brake for the endpoints that spend money or database writes without a per-user
 * credit: guest AI Ustoz turns, the public AI companions, PDF OCR (Upstage Document Parse),
 * uncached TTS synthesis, BYOK key tests and sign-up rows.
 *
 * Counters live in D1 (`api_rate_limits`), not only in the isolate, because a Worker isolate is
 * recycled whenever Cloudflare likes and a counter that forgets is not a limit. A small in-memory
 * map answers first so a flooded isolate does not hit D1 for every refused request.
 *
 * The new buckets never store a raw IP address: the caller passes `clientKey(request)` (a short
 * SHA-256 hash of the caller's address) for visitors, or the internal user id for signed-in
 * learners. Every key is a fixed-window bucket `scope:identity`. Expired buckets are pruned
 * opportunistically, so the table only ever holds about a day of rows.
 */
import type { Env } from './lib'
import { sha256hex } from './lib'

export const DAY_MS = 86_400_000

const MEMORY = new Map<string, { start: number; count: number }>()

function memoryAllow(key: string, limit: number, windowMs: number, now: number): boolean {
  if (MEMORY.size > 5000) {
    for (const [k, b] of MEMORY) if (now - b.start >= Math.max(windowMs, 600_000)) MEMORY.delete(k)
    if (MEMORY.size > 5000) MEMORY.clear()
  }
  const b = MEMORY.get(key)
  if (!b || now - b.start >= windowMs) {
    MEMORY.set(key, { start: now, count: 1 })
    return true
  }
  if (b.count >= limit) return false
  b.count += 1
  return true
}

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterMs: number
}

/**
 * Reserve one request in the fixed window `key`. Atomic in D1: the conditional upsert only
 * increments while the window is fresh and below the cap, so parallel requests cannot slip past it.
 * A missing table (migration not applied yet) or a D1 hiccup fails open for availability, but the
 * in-memory map above has already applied its own cap for this isolate.
 */
export async function rateLimit(
  env: Env,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<RateLimitResult> {
  if (!memoryAllow(key, limit, windowMs, now)) {
    return { allowed: false, limit, remaining: 0, retryAfterMs: windowMs }
  }
  try {
    const done = await env.DB.prepare(
      `INSERT INTO api_rate_limits (bucket_key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT(bucket_key) DO UPDATE SET
         count = CASE WHEN api_rate_limits.window_start <= ?3 THEN 1 ELSE api_rate_limits.count + 1 END,
         window_start = CASE WHEN api_rate_limits.window_start <= ?3 THEN ?2 ELSE api_rate_limits.window_start END
       WHERE api_rate_limits.window_start <= ?3 OR api_rate_limits.count < ?4`,
    )
      .bind(key, now, now - windowMs, limit)
      .run()
    const allowed = Number(done?.meta?.changes ?? 0) === 1
    if (allowed) {
      if (Math.random() < 0.02) {
        await env.DB.prepare('DELETE FROM api_rate_limits WHERE window_start < ?1')
          .bind(now - DAY_MS)
          .run()
          .catch(() => undefined)
      }
      return { allowed: true, limit, remaining: Math.max(0, limit - 1), retryAfterMs: 0 }
    }
    const row = await env.DB.prepare('SELECT window_start FROM api_rate_limits WHERE bucket_key = ?1').bind(key).first()
    const first = Number(row?.window_start ?? now)
    return { allowed: false, limit, remaining: 0, retryAfterMs: Math.max(1_000, windowMs - (now - first)) }
  } catch {
    /* table missing or D1 hiccup: the in-memory brake above still applied */
    return { allowed: true, limit, remaining: Math.max(0, limit - 1), retryAfterMs: 0 }
  }
}

/** A short, stable hash of the caller's IP for the new rate buckets (raw IPs are not stored there). */
export async function clientKey(request: Request): Promise<string> {
  const raw =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    ''
  if (!raw) return 'unknown'
  return (await sha256hex(`iqra-rate-ip:${raw}`)).slice(0, 24)
}
