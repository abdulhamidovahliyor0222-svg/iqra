/**
 * The public pre-signup AI concierge on the landing page.
 *
 * A visitor who has not made an account yet can ask AI Ustoz anything about Iqra, KIIP or TOPIK.
 * The door is deliberately narrow, because it spends real AI credit without a login:
 *
 *   - one text message, ≤ 500 characters; no attachments;
 *   - at most 12 answered questions per IP per KST day, enforced in D1 (not memory) so a
 *     recycled Worker isolate cannot forget the count;
 *   - the model only knows what is in `PUBLIC_CONCIERGE_SYSTEM` and is told to keep it short.
 */
import type { Env } from './lib'
import { str } from './lib'
import { clientIp } from './auth'
import { chatJson } from './ai'
import { fail, readJson, reply } from './http'
import { PUBLIC_CONCIERGE_SYSTEM, PUBLIC_CONCIERGE_LANG_EN, PUBLIC_CONCIERGE_LANG_UZ } from './knowledge'

export const PUBLIC_CHAT_DAILY_LIMIT = 12
export const PUBLIC_CHAT_MAX_CHARS = 500

/** The KST calendar date — "today" for a visitor in Korea. */
export const publicChatDay = (nowMs = Date.now()): string => new Date(nowMs + 9 * 3_600_000).toISOString().slice(0, 10)

export interface PublicChatGate {
  allowed: boolean
  used: number
  remaining: number
  limit: number
}

/**
 * Reserve one question for this IP today. The conditional upsert is atomic: parallel requests
 * cannot slip past the cap, and a refused request is not counted.
 */
export async function reservePublicChat(
  env: Env,
  ip: string,
  day: string,
  limit = PUBLIC_CHAT_DAILY_LIMIT,
  now = Date.now(),
): Promise<PublicChatGate> {
  const who = ip || 'unknown'
  let changed = 0
  try {
    const done = await env.DB.prepare(
      `INSERT INTO public_chat_rate (ip, day, count, updated_at) VALUES (?1, ?2, 1, ?3)
       ON CONFLICT(ip, day) DO UPDATE SET count = public_chat_rate.count + 1, updated_at = excluded.updated_at
       WHERE public_chat_rate.count < ?4`,
    )
      .bind(who, day, now, limit)
      .run()
    changed = Number(done?.meta?.changes ?? 0)
  } catch {
    /* The table arrives with migration 0008; until it is applied fail closed for the public door. */
    return { allowed: false, used: limit, remaining: 0, limit }
  }
  const row = await env.DB.prepare('SELECT count FROM public_chat_rate WHERE ip = ?1 AND day = ?2').bind(who, day).first()
  const used = Number(row?.count ?? 0)
  return {
    allowed: changed === 1,
    used: Math.min(used, limit),
    remaining: Math.max(0, limit - Math.min(used, limit)),
    limit,
  }
}

export async function apiPublicChat(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request)
  const message = str(body?.message, PUBLIC_CHAT_MAX_CHARS)
  const lang: 'en' | 'uz' = body?.lang === 'en' ? 'en' : 'uz'
  if (message.length < 1) {
    return fail(400, 'bad_request', lang === 'en' ? 'Type a question first.' : 'Avval savolingizni yozing.', request)
  }

  const ip = clientIp(request)
  const day = publicChatDay()
  const gate = await reservePublicChat(env, ip, day)
  if (!gate.allowed) {
    return reply(
      {
        ok: false,
        error: 'rate_limited',
        limit: gate.limit,
        remaining: 0,
        message:
          lang === 'en'
            ? 'You have used today’s 12 free questions. Create a free account to keep asking AI Ustoz.'
            : 'Bugungi 12 ta bepul savol tugadi. AI Ustozdan davom etish uchun bepul hisob yarating.',
      },
      429,
      request,
    )
  }

  const history = Array.isArray(body?.history) ? body.history.slice(-4) : []
  const recent = history
    .map((h: any) => `${h?.role === 'assistant' ? 'visitor-guide' : 'visitor'}: ${str(h?.content, 300)}`)
    .filter((line: string) => line.length > 8)
    .join('\n')
  const system = `${PUBLIC_CONCIERGE_SYSTEM}\n\n${lang === 'en' ? PUBLIC_CONCIERGE_LANG_EN : PUBLIC_CONCIERGE_LANG_UZ}`
  const prompt = `${recent ? `recent turns:\n${recent}\n` : ''}visitor: ${message}\n\nAnswer as the JSON object specified.`

  try {
    const out = await chatJson(env, { system, prompt, maxTokens: 480 })
    const text = str(out.data?.reply ?? out.data?.answer ?? out.data?.message, 900)
    if (!text) throw new Error('empty_reply')
    return reply(
      { ok: true, reply: text, remaining: gate.remaining, limit: gate.limit, model: out.model, engine: out.provider },
      200,
      request,
    )
  } catch (error) {
    return reply(
      {
        ok: false,
        error: 'ai_unavailable',
        remaining: gate.remaining,
        limit: gate.limit,
        message:
          lang === 'en'
            ? 'AI Ustoz is not answering this second. Try again in a minute, or create a free account.'
            : 'AI Ustoz hozir javob bera olmadi. Bir daqiqadan keyin qayta urinib ko‘ring yoki bepul hisob yarating.',
        detail: String(error instanceof Error ? error.message : error).slice(0, 160),
      },
      502,
      request,
    )
  }
}
