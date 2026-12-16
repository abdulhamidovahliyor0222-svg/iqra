/**
 * The Aloqa form: the support channel the site's Contact section posts to.
 *
 * No address is published anywhere — a message travels from the browser straight into the owner's
 * mailbox through the same Brevo/Resend account the login codes use, with the sender's address as
 * Reply-To. Nothing is an open relay: every message goes to one recipient (`MAIL_FROM`), the body is
 * capped, and a per-IP window keeps a bot from turning the form into a mail pump.
 *
 * A copy is kept in D1 (`contact_messages`) so a delivery failure never loses what someone wrote.
 */
import { type Env, newId, normaliseEmail, str } from './lib'
import { clientIp } from './auth'
import { fail, readJson, reply } from './http'
import { contactEmail, mailConfigured, sendMail } from './mail'

export const CONTACT_TOPICS = ['Umumiy savol', 'Texnik muammo', 'Hisob va kirish', 'Hamkorlik', 'Taklif'] as const

const GAP_MS = 90_000
const PER_DAY = 6
const MIN_BODY = 10
const MAX_BODY = 1_400

const refCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const buf = crypto.getRandomValues(new Uint8Array(6))
  return 'IQ-' + [...buf].map((b) => alphabet[b % alphabet.length]).join('')
}

export async function apiContact(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.', request)

  const body = await readJson(request)
  /* A hidden field no person fills in: when it has text, the message is silently dropped. */
  if (str(body?.hp, 40)) return reply({ ok: true, accepted: false, ref: null }, 200, request)

  const name = str(body?.name, 60)
  const email = normaliseEmail(body?.email)
  const topicRaw = str(body?.topic, 40)
  const topic = (CONTACT_TOPICS as readonly string[]).includes(topicRaw) ? topicRaw : CONTACT_TOPICS[0]
  const message = str(body?.message, MAX_BODY)

  if (!email) return fail(400, 'bad_email', 'To‘g‘ri email manzil kiriting.', request)
  if (message.length < MIN_BODY) return fail(400, 'too_short', 'Xabar juda qisqa — kamida 10 belgi yozing.', request)
  if (!mailConfigured(env)) {
    return fail(
      503,
      'contact_unavailable',
      'Hozircha xat qabul qilinmayapti. AI Ustoz yoki Jamoa orqali yozing.',
      request,
    )
  }

  const ip = clientIp(request)
  const now = Date.now()
  try {
    const last = await env.DB.prepare('SELECT created_at FROM contact_messages WHERE ip = ?1 ORDER BY created_at DESC LIMIT 1')
      .bind(ip)
      .first()
    if (last && now - Number(last.created_at) < GAP_MS) {
      return reply(
        { ok: false, error: 'rate_limited', retryAfterMs: GAP_MS - (now - Number(last.created_at)) },
        429,
        request,
      )
    }
    const day = await env.DB.prepare('SELECT COUNT(*) AS n FROM contact_messages WHERE ip = ?1 AND created_at > ?2')
      .bind(ip, now - 86_400_000)
      .first()
    if (Number(day?.n ?? 0) >= PER_DAY) {
      return reply({ ok: false, error: 'rate_limited', retryAfterMs: 3_600_000 }, 429, request)
    }
  } catch {
    /* The limiter table is missing (migration not applied): the form still works. */
  }

  const ref = refCode()
  const mail = contactEmail({ name, email, topic, message, ref })
  const sent = await sendMail(env, { to: String(env.MAIL_FROM).trim(), ...mail, replyTo: email })

  try {
    await env.DB.prepare(
      `INSERT INTO contact_messages (id, created_at, ip, email, name, topic, body, delivered, ref)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)`,
    )
      .bind(newId(), now, ip, email, name, topic, message, sent.ok ? 1 : 0, ref)
      .run()
  } catch {
    /* Storage is a convenience; the mail is what actually reaches support. */
  }

  if (!sent.ok) {
    return fail(502, 'contact_send_failed', 'Xabar yuborilmadi. Bir daqiqadan so‘ng qayta urinib ko‘ring.', request)
  }
  return reply({ ok: true, accepted: true, ref, replyTo: email, withinHours: 48 }, 200, request)
}
