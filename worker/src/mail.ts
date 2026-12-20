/**
 * Sign-in code mail. Brevo first, Resend second, and a truthful answer when neither is configured:
 * `mail_not_configured` reaches the login screen, which then points at the password form instead of
 * pretending an email was sent.
 */
import { type Env } from './lib'

export interface MailMessage {
  to: string
  subject: string
  html: string
  text: string
  /** Where a reply should go, when the mail speaks for someone other than the sender (Aloqa form). */
  replyTo?: string
}

export type MailResult = { ok: true; via: 'brevo' | 'resend' } | { ok: false; reason: 'mail_not_configured' | 'mail_send_failed' }

/** The one address the app is published on; every mail footer carries it. */
export const APP_URL = 'https://iqra.useclasspilot.com'

/** The official Iqra email logo (128×128 PNG, served from our own origin so mail never depends on a CDN). */
export const EMAIL_LOGO_URL = `${APP_URL}/iqra-email-logo.png`

const BRAND_HEAD_LOCKUP = `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
              <td style="width:44px;height:44px;vertical-align:middle;"><img src="${EMAIL_LOGO_URL}" width="44" height="44" alt="Iqra — Suzani Knot logotipi" style="display:block;width:44px;height:44px;border:0;border-radius:11px;background:#ffffff;" /></td>
              <td style="padding-left:11px;vertical-align:middle;">
                <div style="font-size:19px;font-weight:bold;line-height:22px;color:#10282A;">Iqra</div>
                <div style="font-size:10.5px;font-weight:bold;letter-spacing:0.09em;line-height:14px;color:#1E6F73;">O‘ZBEKISTONDAN KOREYAGA · ILHOM</div>
              </td>
            </tr></table>`

const BRAND_FOOT_LOCKUP = `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
              <td style="width:18px;height:18px;vertical-align:middle;"><img src="${EMAIL_LOGO_URL}" width="18" height="18" alt="Iqra logotipi" style="display:block;width:18px;height:18px;border:0;" /></td>
              <td style="padding-left:6px;vertical-align:middle;font-size:11px;font-weight:bold;color:#0f2a2c;">Iqra</td>
            </tr></table>`

export const mailConfigured = (env: Env) => Boolean(env.MAIL_FROM && (env.BREVO_API_KEY || env.RESEND_API_KEY))
export const mailProvider = (env: Env): 'brevo' | 'resend' | null =>
  env.MAIL_FROM && env.BREVO_API_KEY ? 'brevo' : env.MAIL_FROM && env.RESEND_API_KEY ? 'resend' : null

export async function sendMail(env: Env, msg: MailMessage): Promise<MailResult> {
  if (!mailConfigured(env)) return { ok: false, reason: 'mail_not_configured' }
  const from = String(env.MAIL_FROM).trim()

  if (env.BREVO_API_KEY) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Iqra', email: from },
          to: [{ email: msg.to }],
          subject: msg.subject,
          htmlContent: msg.html,
          textContent: msg.text,
          ...(msg.replyTo ? { replyTo: { email: msg.replyTo } } : {}),
        }),
      })
      // The provider body can echo recipient data, so it is never surfaced.
      if (!res.ok) return { ok: false, reason: 'mail_send_failed' }
      return { ok: true, via: 'brevo' }
    } catch {
      return { ok: false, reason: 'mail_send_failed' }
    }
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: `Iqra <${from}>`, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, ...(msg.replyTo ? { reply_to: msg.replyTo } : {}) }),
    })
    if (!res.ok) return { ok: false, reason: 'mail_send_failed' }
    return { ok: true, via: 'resend' }
  } catch {
    return { ok: false, reason: 'mail_send_failed' }
  }
}

/** The sign-in code mail: Korean and Uzbek side by side, table layout, no external assets. */
export function loginCodeEmail(code: string): { subject: string; html: string; text: string } {
  return codeEmail({
    code,
    subject: `Iqra kodi: ${code}`,
    titleUz: 'Kirish kodi',
    titleKo: '로그인 인증 코드',
    leadUz: 'Kod 10 daqiqada amal qiladi.',
    leadKo: '이 코드는 10분 후 만료됩니다.',
  })
}

/** The sign-up code mail: the address is being proved before the account gets a session. */
export function signupCodeEmail(code: string): { subject: string; html: string; text: string } {
  return codeEmail({
    code,
    subject: `Iqra — hisobni tasdiqlash kodi: ${code}`,
    titleUz: 'Hisobingizni tasdiqlang',
    titleKo: '이메일 인증 코드',
    leadUz: 'Hisob yaratildi. Quyidagi 6 xonali kodni ilovaga kiriting — kod 10 daqiqada amal qiladi.',
    leadKo: '계정이 만들어졌습니다. 앱에 아래 6자리 코드를 입력하세요 — 10분 후 만료됩니다.',
  })
}

function codeEmail(opts: {
  code: string
  subject: string
  titleUz: string
  titleKo: string
  leadUz: string
  leadKo: string
}): { subject: string; html: string; text: string } {
  const { code } = opts
  const subject = opts.subject
  const html = `<!doctype html>
<html lang="uz">
  <body style="margin:0;padding:0;background:#f2f4f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f8;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e3e8f0;border-radius:14px;">
          <tr><td style="padding:26px 28px 0 28px;">
            ${BRAND_HEAD_LOCKUP}
          </td></tr>
          <tr><td style="padding:18px 28px 0 28px;font-size:15px;font-weight:bold;color:#111827;">${opts.titleUz}</td></tr>
          <tr><td style="padding:2px 28px 0 28px;font-size:13px;color:#4b5563;">${opts.titleKo}</td></tr>
          <tr><td style="padding:16px 28px 0 28px;">
            <div style="background:#eef5ff;border:1px solid #cfe0ff;border-radius:10px;padding:18px 8px;text-align:center;font-size:34px;font-weight:bold;letter-spacing:10px;color:#0066ff;font-family:'Courier New',Courier,monospace;">${code}</div>
          </td></tr>
          <tr><td style="padding:20px 28px 0 28px;font-size:14px;line-height:21px;color:#374151;">
            ${opts.leadUz}<br />
            <span style="color:#4b5563;">${opts.leadKo}</span>
          </td></tr>
          <tr><td style="padding:10px 28px 0 28px;font-size:14px;line-height:21px;color:#374151;">
            Agar siz soʻramagan boʻlsangiz, bu xatni eʼtiborsiz qoldiring.<br />
            <span style="color:#4b5563;">요청하지 않으셨다면 이 이메일을 무시하세요.</span>
          </td></tr>
          <tr><td style="padding:20px 28px 24px 28px;border-top:1px solid #e3e8f0;"></td></tr>
          <tr><td style="padding:0 28px 24px 28px;font-size:11px;line-height:17px;color:#6b7280;">
            ${BRAND_FOOT_LOCKUP}
            <div style="height:8px;line-height:8px;">&nbsp;</div>
            Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi. Rasmiy imtihon portallari: socinet.go.kr · topik.go.kr.<br />
            <a href="${APP_URL}" style="color:#0066ff;text-decoration:none;">iqra.useclasspilot.com</a> · <a href="${APP_URL}/privacy" style="color:#0066ff;text-decoration:none;">Maxfiylik siyosati</a> · <a href="${APP_URL}/terms" style="color:#0066ff;text-decoration:none;">Foydalanish shartlari</a><br />
            Iqra — 한국어 · KIIP &amp; TOPIK 학습 플랫폼입니다.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
  const text = [
    `Iqra — ${opts.titleUz}: ${code}`,
    '',
    opts.titleKo,
    '',
    `${opts.leadUz} / ${opts.leadKo}`,
    '',
    'Agar siz soʻramagan boʻlsangiz, bu xatni eʼtiborsiz qoldiring.',
    '',
    'Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi.',
    APP_URL,
  ].join('\n')
  return { subject, html, text }
}

/**
 * The Aloqa message that reaches the owner's inbox. It is addressed from Iqra but Reply-To is the
 * person who wrote, so answering in the mail client goes straight back to them. Every field is
 * escaped: a message from the web is untrusted text, even inside an email.
 */
export function contactEmail(opts: {
  name: string
  email: string
  topic: string
  message: string
  ref: string
}): { subject: string; html: string; text: string } {
  const esc = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const name = opts.name.trim() || opts.email.split('@')[0]
  const subject = `Iqra Aloqa · ${opts.topic} · ${name} (${opts.ref})`
  const html = `<!doctype html>
<html lang="uz">
  <body style="margin:0;padding:0;background:#f2f4f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f8;padding:28px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3e8f0;border-radius:14px;">
          <tr><td style="padding:22px 26px 6px 26px;">
            ${BRAND_HEAD_LOCKUP}
          </td></tr>
          <tr><td style="padding:6px 26px 4px 26px;font-size:16px;font-weight:bold;color:#0a0a0b;">
            Aloqa formasi · ${esc(opts.topic)}
          </td></tr>
          <tr><td style="padding:0 26px 6px 26px;font-size:12px;color:#6b7280;">${esc(opts.ref)} · ${esc(
            new Date().toISOString().slice(0, 16).replace('T', ' '),
          )} UTC</td></tr>
          <tr><td style="padding:14px 26px 0 26px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;line-height:20px;">
              <tr><td style="width:86px;color:#6b7280;padding:2px 0;">Kimdan</td><td style="color:#111827;padding:2px 0;font-weight:bold;">${esc(
                name,
              )}</td></tr>
              <tr><td style="color:#6b7280;padding:2px 0;">Email</td><td style="padding:2px 0;"><a href="mailto:${esc(
                opts.email,
              )}" style="color:#0066ff;text-decoration:none;">${esc(opts.email)}</a></td></tr>
              <tr><td style="color:#6b7280;padding:2px 0;">Mavzu</td><td style="color:#111827;padding:2px 0;">${esc(
                opts.topic,
              )}</td></tr>
            </table>
          </td></tr>
          <tr><td style="padding:16px 26px 0 26px;">
            <div style="background:#f7f9fc;border:1px solid #e3e8f0;border-radius:10px;padding:14px 16px;font-size:15px;line-height:23px;color:#111827;white-space:pre-wrap;">${esc(
              opts.message,
            )}</div>
          </td></tr>
          <tr><td style="padding:16px 26px 24px 26px;font-size:11px;line-height:17px;color:#6b7280;border-top:1px solid #e3e8f0;">
            ${BRAND_FOOT_LOCKUP}
            <div style="height:8px;line-height:8px;">&nbsp;</div>
            Javob yozsangiz, xat to‘g‘ridan-to‘g‘ri muallifga boradi. Xabar Iqra · ${APP_URL} dagi Aloqa
            formasidan yuborilgan.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
  const text = [
    `Iqra · Aloqa formasi — ${opts.ref}`,
    '',
    `Kimdan: ${name}`,
    `Email: ${opts.email}`,
    `Mavzu: ${opts.topic}`,
    '',
    opts.message,
    '',
    'Javob yozsangiz, xat to‘g‘ridan-to‘g‘ri muallifga boradi.',
    `Iqra · ${APP_URL}`,
  ].join('\n')
  return { subject, html, text }
}
