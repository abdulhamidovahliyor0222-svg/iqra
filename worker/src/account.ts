/**
 * Real account deletion — the one request Apple (and any privacy law worth the name) asks for.
 *
 * `DELETE /api/account` removes the person, not a flag: every row that belongs to the account across
 * D1 — sessions, sync state, placement, BYOK keys, AI threads and messages, the file register, the
 * Jamoa posts/likes/comments/follows/stories, certificates, agent history, sign-in codes, the Aloqa
 * messages they sent — and every R2 object under `users/{id}/`. Nothing is anonymised and kept.
 *
 * Two brakes against an accidental click: the caller must repeat the account's email address (or the
 * word O‘CHIRISH) in `confirm`, and the seeded demo accounts that make Jamoa look alive are refused.
 */
import { type Env } from './lib'
import { sessionCookie, sessionUser } from './auth'
import { fail, readJson, reply } from './http'

/** Tables keyed by `user_id`, wiped in one pass. */
const USER_TABLES = [
  'sessions',
  'user_state',
  'placements',
  'vault_keys',
  'ai_threads',
  'user_files',
  'social_stories',
  'social_likes',
  'social_comments',
  'social_posts',
  'social_follows',
  'certificates',
  'agent_history',
  'user_stats',
  'user_identities',
  'newsletter_sends',
  // v21 · reader (Library & Reader) progress, highlights, notes and private BYO-PDFs
  'user_book_progress',
  'user_book_highlights',
  'user_book_notes',
  'user_uploaded_pdfs',
]

async function run(env: Env, sql: string, ...binds: unknown[]): Promise<number> {
  try {
    const res = await env.DB.prepare(sql).bind(...binds).run()
    return Number(res?.meta?.changes ?? 0)
  } catch {
    // A table added by a migration that has not been applied yet must not stop the deletion.
    return 0
  }
}

/** Every R2 object of one account: the register first, then anything else under the prefix. */
async function objectKeysOf(env: Env, userId: string): Promise<string[]> {
  const keys = new Set<string>()
  try {
    const rows = await env.DB.prepare('SELECT r2_key FROM user_files WHERE user_id = ?1').bind(userId).all()
    for (const r of rows?.results ?? []) if (r?.r2_key) keys.add(String(r.r2_key))
  } catch {
    /* no register: the prefix listing below still finds the bytes */
  }
  const bucket = env.UPLOADS
  if (bucket && typeof bucket.list === 'function') {
    try {
      // v21 · private reader PDFs live under user-pdfs/{userId}/ (not users/{userId}/).
      for (const prefix of [`users/${userId}/`, `user-pdfs/${userId}/`]) {
        let cursor: string | undefined
        for (let page = 0; page < 20; page++) {
          const listed = await bucket.list({ prefix, cursor, limit: 1000 })
          for (const o of listed?.objects ?? []) if (o?.key) keys.add(String(o.key))
          if (!listed?.truncated) break
          cursor = listed.cursor
        }
      }
    } catch {
      /* listing is best-effort; the register above is the authoritative list */
    }
  }
  return [...keys]
}

export async function apiAccount(request: Request, env: Env, path: string): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Hisobni o‘chirish uchun avval kiring.', request)
  if (path !== '/api/account') return fail(404, 'not_found', 'Unknown account route.', request)
  if (request.method !== 'DELETE') return fail(405, 'method_not_allowed', 'Use DELETE.', request)

  const body = await readJson(request)
  const typed = String(body?.confirm ?? '')
    .trim()
    .toLowerCase()
  const want = user.email.trim().toLowerCase()
  // Only the account's own address counts: a stray click, a replayed request or a guessed word
  // cannot end someone's account. The app makes the person type it in the dialog.
  if (!want || typed !== want) {
    return fail(400, 'confirm_required', 'Tasdiqlash uchun hisob emailini yozing.', request)
  }

  const demo = await env.DB.prepare('SELECT is_demo FROM users WHERE id = ?1').bind(user.id).first().catch(() => null)
  if (Number(demo?.is_demo ?? 0) === 1) {
    return fail(403, 'demo_account', 'Bu namoyish hisobi — uni o‘chirib bo‘lmaydi.', request)
  }

  const removed = { files: 0, rows: 0 }
  const keys = await objectKeysOf(env, user.id)
  if (env.UPLOADS && keys.length) {
    for (let i = 0; i < keys.length; i += 100) {
      const chunk = keys.slice(i, i + 100)
      try {
        await env.UPLOADS.delete(chunk)
        removed.files += chunk.length
      } catch {
        /* a failed R2 delete must not keep the account alive; the register row goes regardless */
      }
    }
  }

  // Children before parents, and the two social tables that key on a pair of ids.
  removed.rows += await run(env, 'DELETE FROM ai_messages WHERE user_id = ?1', user.id)
  removed.rows += await run(
    env,
    'DELETE FROM ai_messages WHERE thread_id IN (SELECT id FROM ai_threads WHERE user_id = ?1)',
    user.id,
  )
  removed.rows += await run(
    env,
    'DELETE FROM social_comments WHERE post_id IN (SELECT id FROM social_posts WHERE user_id = ?1)',
    user.id,
  )
  removed.rows += await run(
    env,
    'DELETE FROM social_likes WHERE post_id IN (SELECT id FROM social_posts WHERE user_id = ?1)',
    user.id,
  )
  for (const table of USER_TABLES) {
    removed.rows += await run(env, `DELETE FROM ${table} WHERE user_id = ?1`, user.id)
  }
  // Pairs of ids, not a user_id column.
  // v21 · reader AI cache rows of this account's private PDFs (book_id = pdf:<userId>:<pdfId>).
  removed.rows += await run(env, 'DELETE FROM book_ai_cache WHERE book_id LIKE ?1', `pdf:${user.id}:%`)
  removed.rows += await run(env, 'DELETE FROM social_follows WHERE follower_id = ?1 OR following_id = ?1', user.id)
  removed.rows += await run(env, 'DELETE FROM social_blocks WHERE blocker_id = ?1 OR blocked_id = ?1', user.id)
  removed.rows += await run(env, 'DELETE FROM friend_nudges WHERE from_user_id = ?1 OR to_user_id = ?1', user.id)
  // Rows keyed by something other than user_id.
  removed.rows += await run(env, 'DELETE FROM email_codes WHERE email = ?1', user.email)
  removed.rows += await run(env, 'DELETE FROM contact_messages WHERE email = ?1', user.email)
  removed.rows += await run(env, 'DELETE FROM social_reports WHERE reporter_id = ?1 OR target_user_id = ?1', user.id)
  removed.rows += await run(env, 'DELETE FROM telegram_login_codes WHERE user_id = ?1', user.id)
  removed.rows += await run(env, 'DELETE FROM auth_attempts WHERE email = ?1', user.email)
  // Rate-limit buckets keyed by this account (agent:u:<id>, ocr:uday:<id>, …) end with `:<id>`.
  removed.rows += await run(env, 'DELETE FROM api_rate_limits WHERE bucket_key LIKE ?1', `%:${user.id}`)

  const gone = await run(env, 'DELETE FROM users WHERE id = ?1', user.id)
  if (!gone) {
    return fail(500, 'delete_failed', 'Hisobni o‘chirib bo‘lmadi. Keyinroq qayta urinib ko‘ring.', request)
  }

  return reply(
    {
      ok: true,
      deleted: true,
      email: user.email,
      filesRemoved: removed.files,
      rowsRemoved: removed.rows,
      message: 'Hisob va barcha fayllar butunlay o‘chirildi.',
    },
    200,
    request,
    sessionCookie(null, request),
  )
}
