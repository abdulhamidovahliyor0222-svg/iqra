/**
 * Per-user Telegram Bot integration for @iqra_uz_bot — a controllable companion.
 *
 *   · One-tap linking: Settings → «Connect @iqra_uz_bot» opens t.me/iqra_uz_bot?start=<token>;
 *     /start <token> stores telegram_chat_id in D1 and replies with a live welcome.
 *   · Inline keyboard menu (/start, /menu): Statistika · Tez Quiz · So'zlarim · Takrorlash ·
 *     Ilovani ochish (Web URL).
 *   · /quiz (cb:quiz): a real Korean multiple-choice question with 4 inline answer buttons
 *     (cb:ans:<qId>:<idx>); tapping one shows instant feedback and updates XP/streak in D1.
 *   · /words: recent saved My Words (Korean + Uzbek meaning).
 *   · /stats, /progress, /review.
 *   · AI Ustoz inside Telegram: any normal text from a linked user calls Iqra's AI backend
 *     (respecting daily credits and the learner's own BYOK key) and replies in the chat.
 *   · Automatic notifications: Mock Exam / Placement finished, Certificate issued, Jamoa nudge.
 *
 * The webhook is authenticated with Telegram's X-Telegram-Bot-Api-Secret-Token header, whose
 * value is derived from TELEGRAM_BOT_TOKEN (sha256) — the token itself never travels in URLs.
 */
import { type Env, newId, randomToken, sha256hex, safeEqual, str } from './lib'
import { reply, fail, readJson } from './http'
import { linkIdentity, openSession, sessionUser, upsertExternalUser } from './auth'
import { TELEGRAM_QUIZ, quizById } from './telegramQuiz'

export const BOT_USERNAME = 'iqra_uz_bot'
export const APP_LINK = 'https://iqra.useclasspilot.com'
export const TELEGRAM_LINK_PREFIX = 'https://t.me/iqra_uz_bot?start='

interface Ctx {
  waitUntil?(promise: Promise<unknown>): void
}

type KbButton = { text: string; callback_data?: string; url?: string }
type Keyboard = { inline_keyboard: KbButton[][] }
type ReplyKeyboardMarkup = {
  keyboard: { text: string }[][]
  resize_keyboard?: boolean
  is_persistent?: boolean
  input_field_placeholder?: string
}
export type TelegramMarkup = Keyboard | ReplyKeyboardMarkup

/** Escape dynamic text for Telegram parse_mode: HTML. */
export const escHtml = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

export const MENU_KEYBOARD: Keyboard = {
  inline_keyboard: [
    [
      { text: '📊 Statistika', callback_data: 'stats' },
      { text: '🧠 Tez Quiz', callback_data: 'quiz' },
    ],
    [
      { text: "📚 So'zlarim", callback_data: 'words' },
      { text: '🔁 Takrorlash', callback_data: 'review' },
    ],
    [{ text: '🚀 Ilovani ochish', url: APP_LINK }],
  ],
}

/**
 * v16 · always-open persistent ReplyKeyboardMarkup (#10587): the menu sits at the bottom of the
 * chat without tapping Telegram's left menu button. `is_persistent: true` keeps it open.
 */
export const REPLY_KEYBOARD: ReplyKeyboardMarkup = {
  keyboard: [
    [{ text: '📅 Bugungi dars' }, { text: '⚡️ Kunlik Quiz (+10 XP)' }],
    [{ text: '🗣 KIIP Guvohnoma / Oral' }, { text: '📚 Soʻzlar & Takror' }],
    [{ text: '📊 Natijam' }, { text: '🚀 Iqra ilovasi' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'Savol yozing yoki menyudan tanlang…',
}

/** Command list pushed to Telegram with setMyCommands — kept in one place so the menu never drifts. */
export const BOT_COMMANDS: { command: string; description: string }[] = [
  { command: 'start', description: 'Botni boshlash va asosiy menyu' },
  { command: 'menu', description: 'Bugungi dars, quiz, soʻzlar va natijam' },
  { command: 'quiz', description: 'Kunlik Quiz — toʻgʻri javobga +10 XP' },
  { command: 'oral', description: 'KIIP 구술 3/5 vs 5/5 maslahati va 22-dekabr eslatmasi' },
  { command: 'words', description: 'Saqlangan soʻzlarim' },
  { command: 'review', description: 'Takrorlashga tayyor kartalar' },
  { command: 'stats', description: 'Natijam: XP, seriya, daraja' },
  { command: 'app', description: 'Iqra ilovasini ochish' },
]

let commandsSyncedFor = ''

/** Push the command list to Telegram (setMyCommands). Safe to call repeatedly. */
export async function syncBotCommands(env: Env): Promise<boolean> {
  if (!env.TELEGRAM_BOT_TOKEN) return false
  const res = await telegramApi(env, 'setMyCommands', {
    commands: BOT_COMMANDS.map(({ command, description }) => ({ command, description })),
    scope: { type: 'all_private_chats' },
  })
  if (res?.ok) commandsSyncedFor = String(env.TELEGRAM_BOT_TOKEN).slice(-8)
  return Boolean(res?.ok)
}

/** Once per isolate (and per bot token): keep setMyCommands in sync on the first webhook update. */
export async function syncBotCommandsOnce(env: Env): Promise<void> {
  const key = String(env.TELEGRAM_BOT_TOKEN || '').slice(-8)
  if (!key || commandsSyncedFor === key) return
  commandsSyncedFor = key
  const ok = await syncBotCommands(env).catch(() => false)
  if (!ok) commandsSyncedFor = ''
}

function quizKeyboard(qid: string): Keyboard {
  const q = quizById(qid)
  if (!q) return MENU_KEYBOARD
  const buttons = q.options.map((opt, i) => ({ text: `${['🇦', '🇧', '🇨', '🇩'][i] ?? i + 1} ${opt}`, callback_data: `ans:${qid}:${i}` }))
  return { inline_keyboard: [[buttons[0], buttons[1]], [buttons[2], buttons[3]], [{ text: '🚀 Ilovani ochish', url: APP_LINK }]] }
}

function afterAnswerKeyboard(): Keyboard {
  return {
    inline_keyboard: [
      [
        { text: '🧠 Yana savol', callback_data: 'quiz' },
        { text: '📊 Statistika', callback_data: 'stats' },
      ],
      [{ text: '🚀 Ilovani ochish', url: APP_LINK }],
    ],
  }
}

/** The secret_token value registered with setWebhook (derived, never the raw bot token). */
export async function webhookSecretFor(botToken: string): Promise<string> {
  return (await sha256hex(`iqra-tg-webhook:${botToken}`)).slice(0, 48)
}

export async function telegramApi(env: Env, method: string, payload: Record<string, unknown>): Promise<any> {
  if (!env.TELEGRAM_BOT_TOKEN) return { ok: false, error: 'no_token' }
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await res.json().catch(() => ({ ok: false }))
  } catch (error) {
    return { ok: false, error: String(error).slice(0, 120) }
  }
}

export async function sendTelegramMessage(env: Env, chatId: string, text: string, replyMarkup?: TelegramMarkup): Promise<boolean> {
  if (!chatId || !env.TELEGRAM_BOT_TOKEN) return false
  const res = await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    text: text.slice(0, 4000),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  })
  return Boolean(res?.ok)
}

async function answerCallback(env: Env, id: string, text?: string): Promise<void> {
  await telegramApi(env, 'answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) })
}

async function editOrSend(env: Env, chatId: string, messageId: number | undefined, text: string, keyboard?: TelegramMarkup): Promise<void> {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text: text.slice(0, 4000),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: keyboard } : {}),
  }
  if (messageId !== undefined && messageId !== null) {
    const res = await telegramApi(env, 'editMessageText', { ...body, message_id: messageId })
    if (res?.ok) return
  }
  await sendTelegramMessage(env, chatId, text, keyboard)
}

/* ── linking state ───────────────────────────────────────────────────────── */

export interface TelegramState {
  linked: boolean
  notify: boolean
  botUsername: string
}

export async function telegramState(env: Env, userId: string): Promise<TelegramState> {
  try {
    const row = await env.DB.prepare('SELECT telegram_chat_id, telegram_notify FROM users WHERE id = ?1').bind(userId).first()
    return { linked: Boolean(row?.telegram_chat_id), notify: Number(row?.telegram_notify ?? 0) === 1, botUsername: BOT_USERNAME }
  } catch {
    return { linked: false, notify: false, botUsername: BOT_USERNAME }
  }
}

/** Stable per-user link token (generated once, stored on users.telegram_link_token). */
export async function telegramLinkToken(env: Env, userId: string): Promise<string> {
  const row = await env.DB.prepare('SELECT telegram_link_token FROM users WHERE id = ?1').bind(userId).first()
  if (row?.telegram_link_token) return String(row.telegram_link_token)
  const token = randomToken(12).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 22)
  await env.DB.prepare('UPDATE users SET telegram_link_token = ?1 WHERE id = ?2 AND telegram_link_token IS NULL').bind(token, userId).run()
  const again = await env.DB.prepare('SELECT telegram_link_token FROM users WHERE id = ?1').bind(userId).first()
  return String(again?.telegram_link_token || token)
}

/* ── v12.1 · 1-tap native Telegram app sign-in ───────────────────────────────
 *
 *   1. The browser calls telegramLoginInit() and gets a one-time `login_<code>` + its deep link
 *      (t.me/iqra_uz_bot?start=login_<code>), which opens Telegram Desktop / iOS natively.
 *   2. The learner taps «Start» in Telegram; the webhook finds the code, upserts the account by
 *      telegram_id, saves telegram_chat_id + name + .handle, opens a real session and marks the
 *      code done with its session token — then answers in Telegram with the way back.
 *   3. The browser polls telegramLoginTake(); the moment the code is done it receives the session
 *      once. The code row is deleted as it is handed over, so it can never be replayed.
 */
export const TELEGRAM_LOGIN_TTL_MS = 10 * 60_000

export interface TelegramLoginStart {
  code: string
  deepLink: string
  botUsername: string
  expiresInMs: number
}

export async function telegramLoginInit(env: Env, targetUserId: string | null = null): Promise<TelegramLoginStart> {
  const now = Date.now()
  // Housekeeping: codes past their TTL never need to survive another sign-in.
  await env.DB.prepare('DELETE FROM telegram_login_codes WHERE created_at < ?1')
    .bind(now - TELEGRAM_LOGIN_TTL_MS)
    .run()
    .catch(() => undefined)
  const suffix = randomToken(18).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)
  const code = `login_${suffix}`
  // target_user_id (#10714): when a signed-in browser starts this login, Telegram attaches to THAT
  // account instead of creating a separate one.
  await env.DB.prepare(
    'INSERT INTO telegram_login_codes (code, status, user_id, session_token, created_at, target_user_id) VALUES (?1, ?2, NULL, NULL, ?3, ?4)',
  )
    .bind(code, 'pending', now, targetUserId || null)
    .run()
  return { code, deepLink: `${TELEGRAM_LINK_PREFIX}${code}`, botUsername: BOT_USERNAME, expiresInMs: TELEGRAM_LOGIN_TTL_MS }
}

export type TelegramLoginTake =
  | { status: 'pending' }
  | { status: 'expired' }
  | { status: 'done'; userId: string; token: string }

/** How long a claimed code may still be redeemed again — covers the Telegram return tab racing Safari. */
export const TELEGRAM_LOGIN_GRACE_MS = 30_000

/**
 * Pending until the webhook completes it. The first poll claims the code and receives the session;
 * for the next 30 seconds the same code still returns that session once more, so whichever window
 * redeems it first (the original Safari poll or Telegram's «🚀 Iqra'ga qaytish» tab) signs in
 * cleanly. After the grace window the row is deleted and the code can never be replayed.
 */
export async function telegramLoginTake(env: Env, rawCode: string): Promise<TelegramLoginTake> {
  const code = str(rawCode, 80)
  if (!code || !code.startsWith('login_')) return { status: 'expired' }
  const read = () =>
    env.DB.prepare('SELECT status, user_id, session_token, created_at, claimed_at FROM telegram_login_codes WHERE code = ?1')
      .bind(code)
      .first()
      .catch(() => null)
  let row: any = await read()
  if (!row) return { status: 'expired' }
  const now = Date.now()
  if (Number(row.created_at) < now - TELEGRAM_LOGIN_TTL_MS) {
    await env.DB.prepare('DELETE FROM telegram_login_codes WHERE code = ?1')
      .bind(code)
      .run()
      .catch(() => undefined)
    return { status: 'expired' }
  }
  if (String(row.status) === 'done') {
    // Atomic first claim: only the poll that flips done → claimed carries the session forward.
    const claim = await env.DB.prepare(
      "UPDATE telegram_login_codes SET status = 'claimed', claimed_at = ?2 WHERE code = ?1 AND status = 'done'",
    )
      .bind(code, now)
      .run()
      .catch(() => null)
    const changed = Number((claim as any)?.meta?.changes ?? (claim as any)?.changes ?? 0)
    row = await read()
    if (!row) return { status: 'expired' }
    if (changed !== 1 && String(row.status) !== 'claimed') return { status: 'pending' }
  }
  if (String(row.status) === 'claimed') {
    const claimedAt = Number(row.claimed_at || 0)
    if (claimedAt && now - claimedAt <= TELEGRAM_LOGIN_GRACE_MS && row.session_token && row.user_id) {
      return { status: 'done', userId: String(row.user_id), token: String(row.session_token) }
    }
    if (claimedAt && now - claimedAt > TELEGRAM_LOGIN_GRACE_MS) {
      await env.DB.prepare('DELETE FROM telegram_login_codes WHERE code = ?1')
        .bind(code)
        .run()
        .catch(() => undefined)
    }
    return { status: 'expired' }
  }
  return { status: 'pending' }
}

/** /start login_<code> from Telegram: signs the browser in and answers with the way back. */
async function completeTelegramAppLogin(env: Env, code: string, message: any): Promise<boolean> {
  const chatId = message?.chat?.id !== undefined ? String(message.chat.id) : ''
  const from = message?.from ?? {}
  const tgId = from?.id !== undefined ? String(from.id) : ''
  if (!chatId || !tgId) return false
  const row = await env.DB.prepare('SELECT status, created_at, target_user_id FROM telegram_login_codes WHERE code = ?1')
    .bind(code)
    .first()
    .catch(() => null)
  if (!row) return false
  if (String(row.status) !== 'pending') {
    await sendTelegramMessage(
      env,
      chatId,
      '⚠️ Bu kirish havolasi allaqachon ishlatilgan. Ilovada «Telegram bilan kirish» ni qaytadan bosing.',
    )
    return true
  }
  if (Number(row.created_at) < Date.now() - TELEGRAM_LOGIN_TTL_MS) {
    await env.DB.prepare('DELETE FROM telegram_login_codes WHERE code = ?1')
      .bind(code)
      .run()
      .catch(() => undefined)
    await sendTelegramMessage(
      env,
      chatId,
      '⚠️ Kirish havolasi eskirgan. Ilovada «Telegram bilan kirish» ni qaytadan bosing.',
    )
    return true
  }

  const first = str(from?.first_name, 40)
  const last = str(from?.last_name, 40)
  const username = str(from?.username, 40)
  const display = `${first} ${last}`.trim() || username || 'Telegram o‘quvchi'
  const targetId = str(row.target_user_id, 80)
  let user: { id: string; email: string; name: string }
  if (targetId) {
    // Signed-in browser started this login: attach Telegram to that account. A provider-only ghost
    // is folded in; an account that belongs to someone else refuses cleanly (#10714).
    const attached = await linkIdentity(env, targetId, 'telegram', tgId, '', display.slice(0, 40))
    if (!attached.ok) {
      await env.DB.prepare('DELETE FROM telegram_login_codes WHERE code = ?1').bind(code).run().catch(() => undefined)
      await sendTelegramMessage(
        env,
        chatId,
        '⚠️ Bu Telegram hisobi boshqa Iqra hisobiga ulangan. Avval o‘sha hisobda Sozlamalar → Ulangan hisoblar bo‘limida Telegramni uzing, keyin qayta urinib ko‘ring.',
      )
      return true
    }
    const account = await env.DB.prepare('SELECT id, email, name FROM users WHERE id = ?1').bind(targetId).first()
    if (!account) {
      await env.DB.prepare('DELETE FROM telegram_login_codes WHERE code = ?1').bind(code).run().catch(() => undefined)
      await sendTelegramMessage(env, chatId, '⚠️ Hisob topilmadi — ilovada «Telegram bilan kirish» ni qaytadan bosing.')
      return true
    }
    user = { id: String(account.id), email: String(account.email), name: String(account.name) }
  } else {
    user = (await upsertExternalUser(env, 'telegram', tgId, display.slice(0, 40))).user
  }
  // Save the Telegram identity on the account: chat id for the bot, the Telegram profile name when
  // the account still carries the default, and a .handle so Jamoa and certificates are ready.
  await env.DB.prepare(
    `UPDATE users
        SET telegram_chat_id = ?1,
            telegram_id = COALESCE(telegram_id, ?2),
            telegram_notify = 1,
            name = CASE WHEN TRIM(COALESCE(name, '')) = '' OR name = 'Telegram o‘quvchi' THEN ?3 ELSE name END
      WHERE id = ?4`,
  )
    .bind(chatId, tgId, display.slice(0, 40), user.id)
    .run()
  const v7 = await import('./v7')
  await v7.ensureHandle(env, user.id, user.name, user.email).catch(() => '')
  await v7.creditPendingReferral(env, user.id).catch(() => false)
  const token = await openSession(env, user.id)
  await env.DB.prepare('UPDATE telegram_login_codes SET status = ?1, user_id = ?2, session_token = ?3 WHERE code = ?4')
    .bind('done', user.id, token, code)
    .run()
  await sendTelegramMessage(
    env,
    chatId,
    '✅ Iqra hisobingizga muvaffaqiyatli kirdingiz! Brauzerga qayting.',
    { inline_keyboard: [[{ text: "🚀 Iqra'ga qaytish", url: `${APP_LINK}/?tg_login=${encodeURIComponent(code)}` }]] },
  )
  return true
}

/* ── learner summary from synced state ───────────────────────────────────── */

interface LearnerSummary {
  name: string
  track: string
  stage: number | null
  xp: number
  streak: number
  due: number
  speakMinutes: number
  dueWords: { ko: string; uz: string }[]
  days: number
}

const TRACK_LABEL: Record<string, string> = {
  general: 'Umumiy koreys tili',
  topik: 'TOPIK I & II',
  kiip: 'KIIP',
}

const kstDay = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10)

export function computeStreak(state: any, todayMs = Date.now()): number {
  const days = state?.days ?? {}
  const xpDays = state?.xpDays ?? {}
  const active = (k: string) => (days?.[k]?.done?.length ?? 0) > 0 || (xpDays?.[k] ?? 0) > 0
  let cursor = new Date(todayMs + 9 * 3_600_000)
  let streak = 0
  const keyAt = (d: Date) => kstDay(d.getTime())
  const step = (d: Date, delta: number) => new Date(d.getTime() + delta * 86_400_000)
  if (!active(keyAt(cursor))) cursor = step(cursor, -1)
  for (let i = 0; i < 3660; i++) {
    if (active(keyAt(cursor))) {
      streak += 1
      cursor = step(cursor, -1)
    } else break
  }
  return streak
}

async function stateOf(env: Env, userId: string): Promise<any> {
  try {
    const row = await env.DB.prepare('SELECT state_json FROM user_state WHERE user_id = ?1').bind(userId).first()
    return row?.state_json ? JSON.parse(String(row.state_json)) : {}
  } catch {
    return {}
  }
}

async function summaryOf(env: Env, userId: string): Promise<LearnerSummary> {
  const user = await env.DB.prepare('SELECT name, created_at FROM users WHERE id = ?1').bind(userId).first()
  const state = await stateOf(env, userId)
  const placement = await env.DB.prepare('SELECT stage, tier FROM placements WHERE user_id = ?1').bind(userId).first().catch(() => null)
  const stats = await env.DB.prepare('SELECT streak, speak_minutes, xp, due_words_json FROM user_stats WHERE user_id = ?1').bind(userId).first().catch(() => null)
  const now = Date.now()
  const srs = state?.srs ?? {}
  const due = Object.values(srs).filter((c: any) => Number(c?.due ?? 0) <= now).length
  let dueWords: { ko: string; uz: string }[] = []
  try {
    const parsed = JSON.parse(String(stats?.due_words_json || '[]'))
    if (Array.isArray(parsed)) dueWords = parsed.slice(0, 8)
  } catch {
    dueWords = []
  }
  const startedAt = String(state?.startedAt || '')
  const days = startedAt ? Math.max(1, Math.floor((now - Date.parse(`${startedAt}T00:00:00+09:00`)) / 86_400_000) + 1) : 1
  return {
    name: String(user?.name || 'Learner'),
    track: TRACK_LABEL[String(state?.track || 'general')] || 'Umumiy koreys tili',
    stage: placement?.stage !== undefined && placement?.stage !== null ? Number(placement.stage) : null,
    xp: Math.max(Number(stats?.xp ?? 0), Number(state?.xp ?? 0)),
    streak: Number(stats?.streak ?? computeStreak(state, now)),
    due,
    speakMinutes: Number(stats?.speak_minutes ?? 0),
    dueWords,
    days,
  }
}

export function welcomeText(s: LearnerSummary): string {
  return [
    `👋 Assalomu alaykum, <b>${escHtml(s.name)}</b>! Iqra botiga xush kelibsiz.`,
    `<blockquote>📊 ${escHtml(s.track)}${s.stage !== null ? ` · ${s.stage}-bosqich` : ''}`,
    `🔥 Seriya: <b>${s.streak} kun</b> · ⭐ <b>${s.xp} XP</b> · 🔁 Takrorlashga tayyor: <b>${s.due}</b> karta</blockquote>`,
    'Pastdagi menyu tugmalaridan tanlang yoki shunchaki savol yozing — <b>AI Ustoz</b> shu yerda javob beradi:',
  ].join('\n')
}

export function statsText(s: LearnerSummary): string {
  const level = s.stage !== null ? `${s.stage}-bosqich` : 'bosqich aniqlanmagan'
  return [
    `📈 <b>${escHtml(s.name)}</b> — Iqra progressi`,
    `<blockquote>🎯 Yo‘nalish: <b>${escHtml(s.track)}</b>`,
    `🏅 Daraja: <b>${escHtml(level)}</b> · ${s.days}-kun`,
    `⭐ XP: <b>${s.xp}</b> · 🔥 Seriya: <b>${s.streak} kun</b>`,
    `🔁 Takrorlashga tayyor: <b>${s.due}</b> karta · 🎙 Gapirish: ${s.speakMinutes} daqiqa</blockquote>`,
    `<a href="${APP_LINK}">iqra.useclasspilot.com</a>`,
  ].join('\n')
}

export function reviewText(s: LearnerSummary): string {
  if (s.dueWords.length === 0) {
    return `🔁 Hozir takrorlashga tayyor so‘z yo‘q${s.due > 0 ? ` (${s.due} karta SRS navbatida)` : ''}.\nBugungi yangi darsni boshlang: <a href="${APP_LINK}">iqra.useclasspilot.com</a>`
  }
  const lines = s.dueWords.map((w, i) => `${i + 1}. <code>${escHtml(w.ko)}</code> — ${escHtml(w.uz)}`)
  return [`🔁 <b>Bugun takrorlash kerak</b> (${Math.max(s.due, s.dueWords.length)} karta):`, ...lines, '', `<a href="${APP_LINK}">To‘liq mashqni boshlash</a>`].join('\n')
}

async function myWordsText(env: Env, userId: string): Promise<string> {
  const state = await stateOf(env, userId)
  const custom = Object.values(state?.custom ?? {}) as { ko: string; uz: string; ro?: string; at?: number }[]
  const sorted = custom.sort((a, b) => Number(b.at ?? 0) - Number(a.at ?? 0)).slice(0, 10)
  if (sorted.length === 0) {
    return `📚 <b>«So‘zlarim» hali bo‘sh.</b>\nIlovada koreyscha gap ichidagi so‘zga bosing va «So‘zlarimga saqlash» ni tanlang: <a href="${APP_LINK}">iqra.useclasspilot.com</a>`
  }
  const lines = sorted.map((w, i) => `${i + 1}. <code>${escHtml(w.ko)}</code>${w.ro ? ` [${escHtml(w.ro)}]` : ''} — ${escHtml(w.uz)}`)
  return [`📚 <b>So‘zlarim</b> (${custom.length} ta saqlangan):`, ...lines, '', `<a href="${APP_LINK}">Mashq qilish</a>`].join('\n')
}

const HELP_TEXT =
  'Salom! Men @iqra_uz_bot — Iqra o‘quv yordamchisiman.\nBuyruqlar: /menu · /quiz · /oral · /stats · /progress · /review · /words · /app\nHisobni ulash: Ilova → Sozlamalar → Telegram → «Connect @iqra_uz_bot».'

/* ── v16 · persistent menu buttons (#10587) ─────────────────────────────── */

export type BotButton = 'today' | 'quiz' | 'oral' | 'words' | 'stats' | 'app' | ''

const normBtn = (s: string): string =>
  s
    .replace(/[\uFE0F\u200D]/g, '')
    .replace(/^[^\p{L}\p{N}/]+/u, '')
    .trim()
    .toLowerCase()

const BTN_MAP: Record<string, Exclude<BotButton, ''>> = {
  'bugungi dars': 'today',
  'kunlik quiz (+10 xp)': 'quiz',
  'kiip guvohnoma / oral': 'oral',
  'soʻzlar & takror': 'words',
  "so'zlar & takror": 'words',
  'so‘zlar & takror': 'words',
  natijam: 'stats',
  'iqra ilovasi': 'app',
}

/** Exact ReplyKeyboard button text → action (so ordinary chat text still reaches AI Ustoz). */
export function buttonKind(text: string): BotButton {
  return BTN_MAP[normBtn(text)] ?? ''
}

/** 📅 Bugungi dars — today's real progress from D1 (synced state + stats). */
export async function todayText(env: Env, userId: string): Promise<string> {
  const s = await summaryOf(env, userId)
  const state = await stateOf(env, userId)
  const done = state?.days?.[kstDay(Date.now())]?.done?.length ?? 0
  const lines = [
    `📅 <b>Bugungi dars</b> — ${escHtml(s.name)}`,
    `<blockquote>${done > 0 ? `✅ Bugun bajarildi: <b>${done}</b> ta qadam` : '🌱 Bugun hali boshlamadingiz — birinchi qadamni boshlang'}`,
    `🎯 Yo‘nalish: <b>${escHtml(s.track)}</b>${s.stage !== null ? ` · ${s.stage}-bosqich` : ''}`,
    `🔥 Seriya: <b>${s.streak} kun</b> · ⭐ <b>${s.xp} XP</b>`,
    `🔁 Takrorlashga tayyor: <b>${s.due}</b> karta</blockquote>`,
    `Davom etish: <a href="${APP_LINK}">iqra.useclasspilot.com</a>`,
  ]
  return lines.join('\n')
}

const KIIP_OPEN = Date.parse('2026-12-22T09:00:00+09:00')
const KIIP_CLOSE = Date.parse('2026-12-27T00:00:00+09:00')
const kstDayIdx = (ms: number): number => Math.floor((ms + 9 * 3_600_000) / 86_400_000)

export function kiipRoundBadge(now = Date.now()): string {
  if (now < KIIP_OPEN) {
    const days = Math.max(0, kstDayIdx(KIIP_OPEN) - kstDayIdx(now))
    return days >= 1 ? `D-${days}` : 'D-DAY'
  }
  if (now < KIIP_CLOSE) return 'OPEN'
  return 'CLOSED'
}

/** 🗣 KIIP 구술 coaching — 3/5 vs 5/5 and the 2027 Round 1 registration reminder. */
export function oralCoachText(now = Date.now()): string {
  const badge = kiipRoundBadge(now)
  const deadline =
    badge === 'CLOSED'
      ? '📅 2027 KIIP 1차 ro‘yxatdan o‘tish yopilgan — keyingi e’lonni <a href="https://www.kiiptest.org">kiiptest.org</a> da kuzatib turing.'
      : `📅 <b>2027 KIIP 1차 사전평가 (${badge})</b>: ro‘yxatdan o‘tish <b>22-dek 09:00 – 26-dek 24:00</b> (KST) · <a href="https://www.kiiptest.org">kiiptest.org</a> · 4 175 o‘rin / 15 markaz · test 9-yanvar.\nOldin: socinet.go.kr → 회원상세정보확인 → 단계배정.`
  return [
    '🗣 <b>KIIP 구술 · 3/5 vs 5/5</b>',
    '<blockquote><b>3/5 — yetarli:</b> to‘g‘ri, tugal, xatosiz javob. Masalan: «도서관은 월요일에 문을 닫습니다. 책은 2주 안에 반납해야 합니다.»',
    '<b>5/5 — tabiiy (간접화법):</b> «안내문에 따르면 월요일에 문을 닫고 … 2주 안에 반납해야 한다고 합니다.»</blockquote>',
    '✅ 5/5 ga ko‘tarish: «-다고 합니다 / -는다고 하니», «-고 있는데요», «-는 것이 제 목표입니다»; savolning barcha qismiga javob bering; oxirida sabab yoki o‘z fikringizni qo‘shing.',
    '⚠️ Og‘zaki ball 3 dan past bo‘lsa — avtomatik <b>0-daraja</b>, yozma ball qanchalik yuqori bo‘lsa ham.',
    deadline,
    `🎯 81/85 gap kalkulyator: <a href="${APP_LINK}">Iqra → Sinov → Og‘zaki 25</a>`,
  ].join('\n')
}

/** 🚀 Iqra ilovasi — direct link plus a one-tap open button. */
export function appLinkText(): string {
  return [
    '🚀 <b>Iqra ilovasi</b>',
    `<a href="${APP_LINK}">${APP_LINK}</a>`,
    'Telefonda «Bosh ekranga qo‘shish» bilan o‘rnatib qo‘ysangiz, bir bosishda ochiladi.',
  ].join('\n')
}

export const APP_OPEN_KEYBOARD: Keyboard = {
  inline_keyboard: [[{ text: '🚀 Iqra’ni ochish', url: APP_LINK }]],
}

/* ── quiz + XP in D1 ─────────────────────────────────────────────────────── */

/** Add XP from a Telegram quiz to the learner's synced state and stats, and refresh the streak. */
export async function awardTelegramXp(env: Env, userId: string, xp: number): Promise<void> {
  const day = kstDay(Date.now())
  try {
    const state = await stateOf(env, userId)
    const next = {
      ...(state && typeof state === 'object' ? state : {}),
      xp: Math.max(0, Number(state?.xp ?? 0)) + xp,
      xpDays: { ...(state?.xpDays ?? {}), [day]: (Number(state?.xpDays?.[day] ?? 0) || 0) + xp },
    }
    await env.DB.prepare(
      `INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?1,?2,?3)
       ON CONFLICT(user_id) DO UPDATE SET state_json=excluded.state_json, updated_at=excluded.updated_at`,
    )
      .bind(userId, JSON.stringify(next), Date.now())
      .run()
    const streak = computeStreak(next, Date.now())
    await env.DB.prepare(
      `INSERT INTO user_stats (user_id, streak, speak_minutes, xp, due_words_json, updated_at) VALUES (?1,?2,0,?3,'[]',?4)
       ON CONFLICT(user_id) DO UPDATE SET xp = user_stats.xp + ?3, streak = MAX(user_stats.streak, ?2), updated_at = excluded.updated_at`,
    )
      .bind(userId, streak, xp, Date.now())
      .run()
  } catch {
    /* awarding must never break the reply */
  }
}

async function sendQuiz(env: Env, chatId: string, messageId?: number): Promise<void> {
  const q = TELEGRAM_QUIZ[Math.floor(Math.random() * TELEGRAM_QUIZ.length)]
  const text = [`🧠 <b>Tez Quiz</b> · <code>${q.id.toUpperCase()}</code>`, '', `<b>${escHtml(q.q)}</b>`].join('\n')
  if (messageId !== undefined) await editOrSend(env, chatId, messageId, text, quizKeyboard(q.id))
  else await sendTelegramMessage(env, chatId, text, quizKeyboard(q.id))
}

async function gradeQuiz(env: Env, cq: any, qid: string, idx: number): Promise<void> {
  const q = quizById(qid)
  const chatId = String(cq?.message?.chat?.id ?? '')
  const messageId = Number(cq?.message?.message_id ?? 0)
  const row = await env.DB.prepare('SELECT id FROM users WHERE telegram_chat_id = ?1').bind(chatId).first().catch(() => null)
  if (!q) {
    await answerCallback(env, cq.id, 'Savol topilmadi')
    await sendQuiz(env, chatId, messageId || undefined)
    return
  }
  const ok = idx === q.answer
  if (row) {
    await awardTelegramXp(env, String(row.id), ok ? 10 : 1)
  }
  const s = row ? await summaryOf(env, String(row.id)) : null
  if (ok) {
    await answerCallback(env, cq.id, '+10 XP! To‘g‘ri javob ✅')
    const lines = [
      `✅ <b>To‘g‘ri! +10 XP</b>`,
      `Javob: <code>${escHtml(q.options[q.answer])}</code>`,
      `<blockquote>${escHtml(q.explain_uz)}</blockquote>`,
      s ? `⭐ <b>${s.xp} XP</b> · 🔥 Seriya: <b>${s.streak} kun</b>` : '',
    ].filter(Boolean)
    await editOrSend(env, chatId, messageId, lines.join('\n'), afterAnswerKeyboard())
  } else {
    await answerCallback(env, cq.id, '❌ Xato — to‘g‘ri javobni ko‘ring')
    const lines = [
      `❌ <b>Xato.</b> To‘g‘ri javob: <code>${escHtml(q.options[q.answer])}</code>`,
      `<blockquote>${escHtml(q.explain_uz)}</blockquote>`,
      `+1 XP urinish uchun`,
      s ? `⭐ <b>${s.xp} XP</b> · 🔥 Seriya: <b>${s.streak} kun</b>` : '',
    ].filter(Boolean)
    await editOrSend(env, chatId, messageId, lines.join('\n'), afterAnswerKeyboard())
  }
}

/* ── AI Ustoz inside Telegram ────────────────────────────────────────────── */

/** Any plain message from a linked learner → Iqra's AI backend (credits + BYOK respected). */
export async function telegramAiReply(env: Env, userId: string, message: string): Promise<string> {
  try {
    const row = await env.DB.prepare('SELECT email, name FROM users WHERE id = ?1').bind(userId).first()
    const s = await summaryOf(env, userId)
    const v7 = await import('./v7')
    const user = { id: userId, email: String(row?.email || ''), name: String(row?.name || ''), via: '', emailVerified: true }
    const spend = await v7.spendAiTurn(env, user)
    if (!spend.ok) {
      return `Bugungi AI Ustoz kreditingiz tugadi. Do‘st taklif qilib +25 kredit oling yoki ertaga qayta yozing.\n${APP_LINK}`
    }
    const [{ openKey }, ai, knowledge] = await Promise.all([import('./vault'), import('./ai'), import('./knowledge')])
    const byok = {
      gemini: (await openKey(env, userId, 'gemini').catch(() => '')) || undefined,
      upstage: (await openKey(env, userId, 'upstage').catch(() => '')) || undefined,
      openrouter: (await openKey(env, userId, 'openrouter').catch(() => '')) || undefined,
    }
    // Mostly-ASCII messages get an English answer; everything else Uzbek.
    const english = /^[\x09\x0A\x0D\x20-\x7E]+$/.test(message) && /[A-Za-z]{3,}/.test(message)
    const system = `${ai.AGENT_SYSTEM}\n\n${knowledge.IQRA_APP_MAP}\n\n${english ? knowledge.AGENT_LANG_EN : knowledge.AGENT_LANG_UZ}\n\nYou are replying inside Telegram: plain text only, no markdown tables, at most 90 words.`
    const appContext = {
      channel: 'telegram',
      track: s.track,
      stage: s.stage,
      xp: s.xp,
      streak: s.streak,
      dueCards: s.due,
      dueWords: s.dueWords.slice(0, 5).map((w) => w.ko),
    }
    const out = await ai.chatJson(env, {
      system,
      prompt: `appContext: ${JSON.stringify(appContext)}\nlearner: ${message}\n\nAnswer as the JSON object specified.`,
      maxTokens: 700,
      byok,
    })
    const text = str(out.data?.reply ?? out.data?.answer ?? out.data?.message, 1400)
    return text || `AI Ustoz hozir jim. Birozdan keyin qayta yozing yoki ilovadan davom eting: ${APP_LINK}`
  } catch {
    return `AI Ustoz hozir javob bera olmadi. Bir daqiqadan keyin qayta yozing yoki ilovadan davom eting: ${APP_LINK}`
  }
}

/* ── webhook ─────────────────────────────────────────────────────────────── */

async function handleMessage(env: Env, message: any): Promise<void> {
  const chatId = message?.chat?.id !== undefined ? String(message.chat.id) : ''
  const fromId = message?.from?.id !== undefined ? String(message.from.id) : ''
  const text = str(message?.text, 600)
  if (!chatId || !text) return
  const cmd = text.startsWith('/') ? text.split(/\s+/)[0].toLowerCase().replace(/@iqra_uz_bot$/, '') : ''
  const btn: BotButton = cmd ? '' : buttonKind(text)

  const linkedRow = await env.DB.prepare('SELECT id FROM users WHERE telegram_chat_id = ?1').bind(chatId).first().catch(() => null)

  if (cmd === '/start') {
    const payload = text.split(/\s+/)[1] || ''
    // v12.1 — 1-tap native Telegram app sign-in: /start login_<code> finishes the browser session.
    if (payload.startsWith('login_')) {
      const handled = await completeTelegramAppLogin(env, payload, message)
      if (handled) return
    }
    let userId: string | null = linkedRow ? String(linkedRow.id) : null
    let linkedNow = false
    if (payload) {
      const row = await env.DB.prepare('SELECT id FROM users WHERE telegram_link_token = ?1').bind(payload).first().catch(() => null)
      if (row) {
        const targetId = String(row.id)
        const tgName = [message?.from?.first_name, message?.from?.last_name].filter(Boolean).join(' ') || message?.from?.username || ''
        // v16 · one Telegram account belongs to one Iqra account: a provider-only ghost is folded
        // into this account (progress kept), a real other account refuses cleanly (#10714).
        const attached = await linkIdentity(env, targetId, 'telegram', fromId, '', String(tgName).slice(0, 60))
        if (!attached.ok) {
          await sendTelegramMessage(
            env,
            chatId,
            '⚠️ Bu Telegram hisobi boshqa Iqra hisobiga ulangan. Avval o‘sha hisobda Sozlamalar → Ulangan hisoblar bo‘limida Telegramni uzing, keyin bu yerda qayta «Start» bosing.',
          )
          return
        }
        await env.DB.prepare(
          'UPDATE users SET telegram_chat_id = ?1, telegram_id = COALESCE(telegram_id, ?2), telegram_notify = 1, telegram_link_token = NULL WHERE id = ?3',
        )
          .bind(chatId, fromId, targetId)
          .run()
        userId = targetId
        linkedNow = true
      }
    }
    if (!userId) {
      // Not linked yet: the persistent keyboard still opens — tapping a button explains how to link.
      await sendTelegramMessage(env, chatId, HELP_TEXT, REPLY_KEYBOARD)
      return
    }
    if (!linkedNow) await env.DB.prepare('UPDATE users SET telegram_notify = 1 WHERE id = ?1 AND telegram_chat_id = ?2').bind(userId, chatId).run()
    const s = await summaryOf(env, userId)
    await sendTelegramMessage(env, chatId, `${linkedNow ? '✅ Hisobingiz ulandi!\n\n' : ''}${welcomeText(s)}`, REPLY_KEYBOARD)
    return
  }

  if (!linkedRow) {
    const hint = btn || cmd === '/menu' ? 'Avval hisobni ulang: Ilova → Sozlamalar → Telegram → «Connect @iqra_uz_bot».' : HELP_TEXT
    await sendTelegramMessage(env, chatId, hint, REPLY_KEYBOARD)
    return
  }
  const userId = String(linkedRow.id)
  const s = await summaryOf(env, userId)

  if (btn === 'today' || cmd === '/today') {
    await sendTelegramMessage(env, chatId, await todayText(env, userId), REPLY_KEYBOARD)
  } else if (btn === 'quiz') {
    await sendQuiz(env, chatId)
  } else if (btn === 'oral' || cmd === '/oral') {
    await sendTelegramMessage(env, chatId, oralCoachText(), REPLY_KEYBOARD)
  } else if (btn === 'words') {
    await sendTelegramMessage(env, chatId, `${await myWordsText(env, userId)}\n\n${reviewText(s)}`, REPLY_KEYBOARD)
  } else if (btn === 'stats' || cmd === '/stats' || cmd === '/progress') {
    await sendTelegramMessage(env, chatId, statsText(s), REPLY_KEYBOARD)
  } else if (btn === 'app' || cmd === '/app') {
    await sendTelegramMessage(env, chatId, appLinkText(), APP_OPEN_KEYBOARD)
  } else if (cmd === '/menu' || cmd === '/help') {
    await sendTelegramMessage(env, chatId, `📋 <b>Menyu</b> — tanlang:\n\n${statsText(s)}`, REPLY_KEYBOARD)
  } else if (cmd === '/review') {
    await sendTelegramMessage(env, chatId, reviewText(s), REPLY_KEYBOARD)
  } else if (cmd === '/quiz') {
    await sendQuiz(env, chatId)
  } else if (cmd === '/words') {
    await sendTelegramMessage(env, chatId, await myWordsText(env, userId), REPLY_KEYBOARD)
  } else if (text.startsWith('/')) {
    await sendTelegramMessage(env, chatId, `${HELP_TEXT}\n\n${statsText(s)}`, REPLY_KEYBOARD)
  } else {
    // Any normal text → AI Ustoz inside Telegram (credits + BYOK respected).
    await telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'typing' })
    const answer = await telegramAiReply(env, userId, text)
    await sendTelegramMessage(env, chatId, escHtml(answer), MENU_KEYBOARD)
  }
}

async function handleCallback(env: Env, cq: any): Promise<void> {
  const data = str(cq?.data, 80)
  const chatId = String(cq?.message?.chat?.id ?? '')
  const messageId = Number(cq?.message?.message_id ?? 0) || undefined
  const row = await env.DB.prepare('SELECT id FROM users WHERE telegram_chat_id = ?1').bind(chatId).first().catch(() => null)
  if (!row) {
    await answerCallback(env, cq.id, 'Avval /start bilan hisobni ulang')
    return
  }
  const userId = String(row.id)
  if (data.startsWith('ans:')) {
    const [, qid, idx] = data.split(':')
    await gradeQuiz(env, cq, qid || '', Number(idx) || 0)
    return
  }
  if (data === 'quiz') {
    await answerCallback(env, cq.id, '🧠 Savol tayyor!')
    await sendQuiz(env, chatId, messageId)
    return
  }
  const s = await summaryOf(env, userId)
  if (data === 'stats') {
    await answerCallback(env, cq.id)
    await editOrSend(env, chatId, messageId, statsText(s), MENU_KEYBOARD)
  } else if (data === 'review') {
    await answerCallback(env, cq.id)
    await editOrSend(env, chatId, messageId, reviewText(s), MENU_KEYBOARD)
  } else if (data === 'words') {
    await answerCallback(env, cq.id)
    await editOrSend(env, chatId, messageId, await myWordsText(env, userId), MENU_KEYBOARD)
  } else {
    await answerCallback(env, cq.id)
    await editOrSend(env, chatId, messageId, `📋 <b>Menyu</b> — tanlang:\n\n${statsText(s)}`, MENU_KEYBOARD)
  }
}

export async function apiTelegramWebhook(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (!env.TELEGRAM_BOT_TOKEN) return fail(503, 'telegram_not_configured', 'Telegram bot is not configured.', request)
  const expected = await webhookSecretFor(env.TELEGRAM_BOT_TOKEN)
  const got = request.headers.get('x-telegram-bot-api-secret-token') || ''
  if (!safeEqual(got, expected)) return fail(401, 'bad_webhook_secret', 'Webhook secret mismatch.', request)
  const body = await readJson(request).catch(() => null)

  const work = (async () => {
    // v16: keep setMyCommands in sync once per isolate on the first update (#10587)
    await syncBotCommandsOnce(env).catch(() => undefined)
    if (body?.callback_query) return handleCallback(env, body.callback_query)
    const message = body?.message ?? body?.edited_message
    if (message) return handleMessage(env, message)
  })().catch(() => undefined)

  if (ctx?.waitUntil) ctx.waitUntil(work)
  else await work
  return reply({ ok: true }, 200, request)
}

/* ── authenticated link / preference / notification routes ───────────────── */

export async function apiTelegram(request: Request, env: Env, path: string, ctx?: Ctx): Promise<Response> {
  if (path === '/api/telegram/webhook') return apiTelegramWebhook(request, env, ctx ?? {})

  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Kirish kerak.', request)

  if (path === '/api/telegram/commands' && request.method === 'POST') {
    const ok = await syncBotCommands(env)
    return reply({ ok, synced: ok, commands: BOT_COMMANDS.map((c) => c.command) }, 200, request)
  }

  if (path === '/api/telegram/link' && request.method === 'POST') {
    const token = await telegramLinkToken(env, user.id)
    return reply(
      { ok: true, ...(await telegramState(env, user.id)), url: `${TELEGRAM_LINK_PREFIX}${encodeURIComponent(token)}`, botUsername: BOT_USERNAME },
      200,
      request,
    )
  }

  if (path === '/api/telegram/prefs' && request.method === 'POST') {
    const body = await readJson(request)
    const notify = body?.notify === true
    await env.DB.prepare('UPDATE users SET telegram_notify = ?1 WHERE id = ?2').bind(notify ? 1 : 0, user.id).run()
    return reply({ ok: true, ...(await telegramState(env, user.id)) }, 200, request)
  }

  if (path === '/api/telegram/notify' && request.method === 'POST') {
    const body = await readJson(request)
    const kind = str(body?.kind, 20)
    const sent = await notifyTelegramEvent(env, user.id, kind, body)
    return reply({ ok: true, sent }, 200, request)
  }

  if (path === '/api/telegram/test' && request.method === 'POST') {
    const state = await telegramState(env, user.id)
    if (!state.linked) return reply({ ok: false, error: 'not_linked', message: '@iqra_uz_bot hali ulanmagan.' }, 400, request)
    const s = await summaryOf(env, user.id)
    const sent = await sendTelegramMessage(env, await chatIdOf(env, user.id), `🔔 Test xabari\n\n${statsText(s)}`, MENU_KEYBOARD)
    return reply({ ok: sent, sent }, 200, request)
  }

  return fail(404, 'not_found', 'Unknown Telegram route.', request)
}

async function chatIdOf(env: Env, userId: string): Promise<string> {
  const row = await env.DB.prepare('SELECT telegram_chat_id FROM users WHERE id = ?1').bind(userId).first()
  return String(row?.telegram_chat_id || '')
}

/** Automatic notification to a linked, opted-in learner. Never throws. */
export async function notifyTelegram(env: Env, userId: string, text: string): Promise<boolean> {
  try {
    const row = await env.DB.prepare('SELECT telegram_chat_id, telegram_notify FROM users WHERE id = ?1').bind(userId).first()
    if (!row?.telegram_chat_id || Number(row?.telegram_notify ?? 0) !== 1) return false
    return await sendTelegramMessage(env, String(row.telegram_chat_id), text)
  } catch {
    return false
  }
}

export async function notifyTelegramEvent(env: Env, userId: string, kind: string, body: any): Promise<boolean> {
  const s = await summaryOf(env, userId).catch(() => null)
  const who = s ? `${s.name}` : 'Learner'
  if (kind === 'mock') {
    const exam = str(body?.exam, 60) || 'Mock exam'
    const score = Math.max(0, Math.min(100, Math.round(Number(body?.score) || 0)))
    const xp = Math.max(0, Math.round(Number(body?.xp) || 0))
    const weak = str(body?.weak, 80)
    const lines = [
      `📝 <b>${escHtml(exam)} yakunlandi!</b>`,
      `<blockquote>Ball: <b>${score}/100</b> · +${xp} XP`,
      weak ? `Eng zaif bo‘lim: <b>${escHtml(weak)}</b>` : '',
      s ? `🔥 Seriya: ${s.streak} kun · ⭐ Jami: ${s.xp} XP` : '',
      `</blockquote>`,
      `<a href="${APP_LINK}">Natijani ko‘ring</a>`,
    ].filter(Boolean)
    return notifyTelegram(env, userId, lines.join('\n'))
  }
  if (kind === 'placement') {
    const score = Math.max(0, Math.round(Number(body?.score) || 0))
    const stage = Math.max(0, Math.min(5, Math.round(Number(body?.stage) || 0)))
    const tier = str(body?.tier, 20) || 'core'
    const tierLabel = tier === 'full' ? "To'liq" : tier === 'standard' ? 'Standart' : 'Asosiy'
    return notifyTelegram(
      env,
      userId,
      [
        `🎯 <b>Joylashtirish testi yakunlandi, ${escHtml(who)}!</b>`,
        `<blockquote>Natija: <b>${score}/5</b> · <b>${stage}-bosqich</b> · Kunlik maqsad: ${escHtml(tierLabel)}</blockquote>`,
        `Sizga 20 bepul AI kredit va 15% bosh start qo‘shildi 🎁`,
        `<a href="${APP_LINK}">Bugungi 3 daqiqalik darsni boshlang</a>`,
      ].join('\n'),
    )
  }
  if (kind === 'certificate') {
    const title = str(body?.title, 120) || 'Iqra sertifikati'
    const score = Math.max(0, Math.round(Number(body?.score) || 0))
    const url = str(body?.verifyUrl, 300)
    return notifyTelegram(env, userId, [`🏅 <b>Tabriklaymiz, ${escHtml(who)}!</b> Yangi Iqra sertifikati:`, `<b>${escHtml(title)}</b> — <b>${score}/100</b>`, url ? `QR tekshiruv: <code>${escHtml(url)}</code>` : ''].filter(Boolean).join('\n'))
  }
  return false
}

