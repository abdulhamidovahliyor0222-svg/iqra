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
}

export type MailResult = { ok: true; via: 'brevo' | 'resend' } | { ok: false; reason: 'mail_not_configured' | 'mail_send_failed' }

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
          sender: { name: 'KIIP Uzbek Prep', email: from },
          to: [{ email: msg.to }],
          subject: msg.subject,
          htmlContent: msg.html,
          textContent: msg.text,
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
      body: JSON.stringify({ from: `KIIP Uzbek Prep <${from}>`, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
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
    subject: `KIIP Uzbek Prep kodi: ${code}`,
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
    subject: `KIIP Uzbek Prep — hisobni tasdiqlash kodi: ${code}`,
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
            <table role="presentation" cellpadding="0" cellspacing="0"><tr>
              <td style="width:28px;height:28px;border-radius:8px;background:#007AFF;color:#ffffff;font-size:16px;font-weight:bold;text-align:center;vertical-align:middle;">가</td>
              <td style="padding-left:10px;font-size:17px;font-weight:bold;color:#0a0a0b;">KIIP Uzbek Prep</td>
            </tr></table>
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
            KIIP Uzbek Prep — norasmiy oʻquv ilovasi. Rasmiy imtihon yoki davlat tizimi emas.<br />
            KIIP Uzbek Prep은 비공식 학습 앱이며 공식 시험이나 정부 시스템이 아닙니다.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
  const text = [
    `KIIP Uzbek Prep — ${opts.titleUz}: ${code}`,
    '',
    opts.titleKo,
    '',
    `${opts.leadUz} / ${opts.leadKo}`,
    '',
    'Agar siz soʻramagan boʻlsangiz, bu xatni eʼtiborsiz qoldiring.',
    '',
    'KIIP Uzbek Prep — norasmiy oʻquv ilovasi. Rasmiy imtihon emas.',
  ].join('\n')
  return { subject, html, text }
}
