/**
 * v7 — identity handles, AI credits + referrals, the Jamoa social circle, and QR certificates.
 *
 * Everything here is server-enforced: a .handle is unique in D1, an AI turn is spent against a real
 * daily allowance (or is free with the learner's own API key), a referral pays out once and never to
 * the referrer himself, and a certificate is a real row that anyone can check by its id.
 */
import type { Env } from './lib'
import { newId, str } from './lib'
import { SECURITY_HEADERS, fail, readJson, reply } from './http'
import { sessionUser, type SessionUser } from './auth'
import { notifyTelegram, notifyTelegramEvent } from './telegramBot'

/* ── constants ───────────────────────────────────────────────────────────── */

export const FREE_DAILY_AI = 15
export const REFERRAL_BONUS = 25
/** The site the app is published on; a deployment can override it with APP_BASE_URL. */
export const APP_ORIGIN = 'https://iqra.useclasspilot.com'
export const appOrigin = (env: Env): string => (env.APP_BASE_URL || APP_ORIGIN).replace(/\/$/, '')
export const HANDLE_RE = /^[a-z0-9_]{3,20}$/
const EXAM_TYPES = ['KIIP', 'TOPIK I', 'TOPIK II', 'Umumiy koreys tili']

/** The KST calendar date, which is what "today" means to a learner in Korea. */
export const todayKST = (now = Date.now()): string => new Date(now + 9 * 3_600_000).toISOString().slice(0, 10)

export const displayHandle = (h: string): string => (h ? `.${h.replace(/^\./, '')}` : '')

/** `.Name` → `name`; anything outside `[a-z0-9_]{3,20}` is refused rather than repaired. */
export function normaliseHandle(raw: unknown): string | null {
  const value = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\./, '')
  return HANDLE_RE.test(value) ? value : null
}

const slug = (raw: string): string =>
  raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20)

const randomCode = (len = 8): string => {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(len))
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('')
}

/* ── handles ─────────────────────────────────────────────────────────────── */

async function handleTaken(env: Env, handle: string, exceptUserId?: string): Promise<boolean> {
  const row = await env.DB.prepare('SELECT id FROM users WHERE LOWER(handle) = ?1 LIMIT 1').bind(handle).first()
  if (!row) return false
  return !exceptUserId || String(row.id) !== exceptUserId
}

/** Give an account a .handle it can share. A taken candidate is retried, never overwritten. */
export async function ensureHandle(env: Env, userId: string, name = '', email = ''): Promise<string> {
  const row = await env.DB.prepare('SELECT handle FROM users WHERE id = ?1').bind(userId).first()
  if (row?.handle) return String(row.handle)
  const seeds = [slug(name), slug(String(email).split('@')[0] ?? '')].filter((s) => s.length >= 3)
  const base = seeds[0] ?? `learner_${randomCode(4)}`
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = attempt === 0 ? base : `${base.slice(0, 15)}_${randomCode(3 + (attempt % 2))}`
    if (candidate.length > 20 || !HANDLE_RE.test(candidate)) continue
    if (await handleTaken(env, candidate)) continue
    const done = await env.DB.prepare('UPDATE users SET handle = ?1 WHERE id = ?2 AND handle IS NULL').bind(candidate, userId).run()
    if (Number(done?.meta?.changes ?? 1) === 1) return candidate
    const again = await env.DB.prepare('SELECT handle FROM users WHERE id = ?1').bind(userId).first()
    if (again?.handle) return String(again.handle)
  }
  for (let i = 0; i < 10; i++) {
    const candidate = `u_${randomCode(6)}`
    if (await handleTaken(env, candidate)) continue
    await env.DB.prepare('UPDATE users SET handle = ?1 WHERE id = ?2 AND handle IS NULL').bind(candidate, userId).run()
    return candidate
  }
  throw new Error('handle_assignment_failed')
}

async function ensureReferralCode(env: Env, userId: string): Promise<string> {
  const row = await env.DB.prepare('SELECT referral_code FROM users WHERE id = ?1').bind(userId).first()
  if (row?.referral_code) return String(row.referral_code)
  for (let i = 0; i < 10; i++) {
    const code = randomCode(8)
    const clash = await env.DB.prepare('SELECT id FROM users WHERE referral_code = ?1').bind(code).first()
    if (clash) continue
    await env.DB.prepare('UPDATE users SET referral_code = ?1 WHERE id = ?2 AND referral_code IS NULL').bind(code, userId).run()
    return code
  }
  throw new Error('referral_code_failed')
}

export async function identityOf(env: Env, user: SessionUser) {
  // One read for both columns, instead of two sequential lookups on every request (#speed audit)
  const row = await env.DB.prepare('SELECT handle, referral_code FROM users WHERE id = ?1')
    .bind(user.id)
    .first()
    .catch(() => null)
  const handle = row?.handle ? String(row.handle) : await ensureHandle(env, user.id, user.name, user.email)
  const code = row?.referral_code ? String(row.referral_code) : await ensureReferralCode(env, user.id)
  return { handle, display: displayHandle(handle), referralCode: code, referralLink: `${appOrigin(env)}/?ref=${code}` }
}

/* ── AI credits ──────────────────────────────────────────────────────────── */

export interface CreditState {
  freeLimit: number
  freeUsed: number
  bonus: number
  used: number
  unlimited: boolean
  remaining: number
  referralCode: string
  referralLink: string
  referralCount: number
}

export async function creditState(env: Env, user: SessionUser): Promise<CreditState> {
  const today = todayKST()
  await env.DB.prepare(
    'UPDATE users SET ai_used_today = 0, ai_last_reset = ?2 WHERE id = ?1 AND (ai_last_reset IS NULL OR ai_last_reset <> ?2)',
  )
    .bind(user.id, today)
    .run()
  const row = await env.DB.prepare(
    'SELECT ai_credits, ai_used_today, referral_code, referral_count FROM users WHERE id = ?1',
  )
    .bind(user.id)
    .first()
  const keys = await env.DB.prepare('SELECT COUNT(*) AS n FROM vault_keys WHERE user_id = ?1').bind(user.id).first()
  const unlimited = Number(keys?.n ?? 0) > 0
  const used = Number(row?.ai_used_today ?? 0)
  const bonus = Math.max(0, Number(row?.ai_credits ?? 0))
  const code = String(row?.referral_code || (await ensureReferralCode(env, user.id)))
  const freeUsed = Math.min(used, FREE_DAILY_AI)
  return {
    freeLimit: FREE_DAILY_AI,
    freeUsed,
    bonus,
    used,
    unlimited,
    remaining: unlimited ? 999 : Math.max(0, FREE_DAILY_AI - used) + bonus,
    referralCode: code,
    referralLink: `${appOrigin(env)}/?ref=${code}`,
    referralCount: Number(row?.referral_count ?? 0),
  }
}

/**
 * One AI Ustoz turn. A learner with their own saved key spends nothing; otherwise the free daily
 * allowance goes first and the referral bonus after it. Never partially spends: a refusal spends nothing.
 */
export async function spendAiTurn(
  env: Env,
  user: SessionUser,
): Promise<{ ok: true; state: CreditState } | { ok: false; state: CreditState }> {
  const state = await creditState(env, user)
  if (state.unlimited) return { ok: true, state }
  if (state.used < FREE_DAILY_AI) {
    const done = await env.DB.prepare(
      'UPDATE users SET ai_used_today = ai_used_today + 1 WHERE id = ?1 AND ai_last_reset = ?2 AND ai_used_today < ?3',
    )
      .bind(user.id, todayKST(), FREE_DAILY_AI)
      .run()
    if (Number(done?.meta?.changes ?? 0) === 1) return { ok: true, state: { ...state, used: state.used + 1, freeUsed: state.freeUsed + 1, remaining: state.remaining - 1 } }
  }
  if (state.bonus > 0) {
    const done = await env.DB.prepare(
      'UPDATE users SET ai_credits = ai_credits - 1, ai_used_today = ai_used_today + 1 WHERE id = ?1 AND ai_credits > 0',
    )
      .bind(user.id)
      .run()
    if (Number(done?.meta?.changes ?? 0) === 1) {
      return { ok: true, state: { ...state, bonus: state.bonus - 1, used: state.used + 1, remaining: Math.max(0, state.remaining - 1) } }
    }
  }
  return { ok: false, state }
}

/** The 402 body: what is left, the exact link that earns more, and the Uzbek line the sheet shows. */
export function creditsExhaustedBody(state: CreditState) {
  return {
    ok: false,
    error: 'ai_credits_exhausted',
    message:
      "Bugungi AI Ustoz limiti tugadi. Do'stingizni taklif qilib +25 kredit oling yoki shaxsiy API kalitingizni qo'shing — u holda AI cheksiz ishlaydi.",
    referralCode: state.referralCode,
    referralLink: state.referralLink,
    credits: state,
  }
}

/* ── learner stats (friend streaks + speaking leaderboard) ───────────────── */

export interface LearnerStats {
  streak: number
  speakMinutes: number
  xp: number
  /** top due word cards, so the Telegram bot's /review can answer with real cards */
  dueWords?: { ko: string; uz: string }[]
}

/** Upsert the public study stats the Jamoa leaderboard and the Telegram bot read (from synced state). */
export async function recordStats(env: Env, userId: string, stats: Partial<LearnerStats>): Promise<void> {
  const streak = Math.max(0, Math.min(9999, Math.round(Number(stats.streak) || 0)))
  const speakMinutes = Math.max(0, Math.min(999_999, Math.round(Number(stats.speakMinutes) || 0)))
  const xp = Math.max(0, Math.min(9_999_999, Math.round(Number(stats.xp) || 0)))
  const due = Array.isArray(stats.dueWords)
    ? stats.dueWords
        .filter((w) => w && typeof w.ko === 'string' && w.ko.trim())
        .slice(0, 8)
        .map((w) => ({ ko: String(w.ko).slice(0, 60), uz: String(w.uz ?? '').slice(0, 120) }))
    : []
  try {
    await env.DB.prepare(
      `INSERT INTO user_stats (user_id, streak, speak_minutes, xp, due_words_json, updated_at) VALUES (?1,?2,?3,?4,?5,?6)
       ON CONFLICT(user_id) DO UPDATE SET streak=excluded.streak, speak_minutes=excluded.speak_minutes,
         xp=excluded.xp, due_words_json=excluded.due_words_json, updated_at=excluded.updated_at`,
    )
      .bind(userId, streak, speakMinutes, xp, JSON.stringify(due), Date.now())
      .run()
  } catch {
    /* migration not applied yet: stats are a nice-to-have, never fail a sync over them */
  }
}

/** Onboarding finished: mark the account onboarded and guarantee its 20-credit welcome balance. */
export async function grantWelcome(env: Env, user: SessionUser): Promise<CreditState> {
  try {
    await env.DB.prepare('UPDATE users SET onboarded = 1, ai_credits = MAX(ai_credits, 20) WHERE id = ?1 AND onboarded = 0')
      .bind(user.id)
      .run()
  } catch {
    await env.DB.prepare('UPDATE users SET ai_credits = MAX(ai_credits, 20) WHERE id = ?1').bind(user.id).run().catch(() => undefined)
  }
  return creditState(env, user)
}

/* ── referrals ───────────────────────────────────────────────────────────── */

async function resolveRef(env: Env, raw: unknown): Promise<{ id: string; handle: string } | null> {
  const value = String(raw ?? '').trim().replace(/^@/, '').replace(/^\./, '').toLowerCase()
  if (!value) return null
  const row = await env.DB.prepare(
    'SELECT id, handle, is_demo FROM users WHERE LOWER(referral_code) = ?1 OR LOWER(handle) = ?1 LIMIT 1',
  )
    .bind(value)
    .first()
  if (!row || Number(row.is_demo) === 1) return null
  return { id: String(row.id), handle: String(row.handle || '') }
}

/** Remember who invited this account — once, and never itself. */
export async function attachReferral(env: Env, userId: string, raw: unknown): Promise<boolean> {
  if (!raw) return false
  const referrer = await resolveRef(env, raw)
  if (!referrer || referrer.id === userId) return false
  const done = await env.DB.prepare(
    'UPDATE users SET referred_by = ?1 WHERE id = ?2 AND referred_by IS NULL AND referral_credited = 0',
  )
    .bind(referrer.id, userId)
    .run()
  return Number(done?.meta?.changes ?? 0) === 1
}

/**
 * Pay the referral the first time the invited account proves its email (or signs in with Google),
 * and never again: `referral_credited` is the guard, and the credit update is conditional on it.
 */
export async function creditPendingReferral(env: Env, userId: string): Promise<boolean> {
  const row = await env.DB.prepare(
    'SELECT referred_by, referral_credited, email_verified, is_demo, created_at FROM users WHERE id = ?1',
  )
    .bind(userId)
    .first()
  if (!row || !row.referred_by) return false
  if (Number(row.referral_credited) === 1) return false
  if (Number(row.email_verified) !== 1) return false
  if (Number(row.is_demo) === 1) return false
  if (String(row.referred_by) === userId) return false
  const claim = await env.DB.prepare(
    'UPDATE users SET referral_credited = 1 WHERE id = ?1 AND referral_credited = 0',
  )
    .bind(userId)
    .run()
  if (Number(claim?.meta?.changes ?? 0) !== 1) return false
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET ai_credits = ai_credits + ?1 WHERE id = ?2').bind(REFERRAL_BONUS, row.referred_by),
    env.DB.prepare('UPDATE users SET ai_credits = ai_credits + ?1 WHERE id = ?2').bind(REFERRAL_BONUS, userId),
    env.DB.prepare('UPDATE users SET referral_count = referral_count + 1 WHERE id = ?1').bind(row.referred_by),
  ])
  return true
}

/* ── handles + referral routes ───────────────────────────────────────────── */

export async function apiHandleCheck(request: Request, env: Env, url: URL): Promise<Response> {
  const raw = url.searchParams.get('handle') ?? url.searchParams.get('value') ?? ''
  const handle = normaliseHandle(raw)
  if (!handle) {
    return reply(
      { ok: true, available: false, handle: '', reason: 'format', message: '3–20 belgi: a–z, 0–9 va _' },
      200,
      request,
    )
  }
  const taken = await handleTaken(env, handle)
  return reply(
    {
      ok: true,
      available: !taken,
      handle: displayHandle(handle),
      reason: taken ? 'taken' : 'ok',
      message: taken ? 'Bu .handle allaqachon olingan' : 'Bo‘sh — olishingiz mumkin',
    },
    200,
    request,
  )
}

/** A chosen .handle for an account that has none yet (sign-up) or swaps its current one. */
export async function claimHandle(
  env: Env,
  userId: string,
  raw: unknown,
): Promise<{ ok: true; handle: string } | { ok: false; reason: 'format' | 'taken' }> {
  const handle = normaliseHandle(raw)
  if (!handle) return { ok: false, reason: 'format' }
  if (await handleTaken(env, handle, userId)) return { ok: false, reason: 'taken' }
  await env.DB.prepare('UPDATE users SET handle = ?1 WHERE id = ?2').bind(handle, userId).run()
  await ensureReferralCode(env, userId)
  return { ok: true, handle: displayHandle(handle) }
}

/** POST /api/handle — the learner picks or changes their own .handle. */
export async function apiHandleSet(request: Request, env: Env): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Kirish kerak.', request)
  const body = await readJson(request)
  const outcome = await claimHandle(env, user.id, body?.handle)
  if (outcome.ok) return reply({ ok: true, handle: outcome.handle }, 200, request)
  if (outcome.reason === 'taken') return fail(409, 'handle_taken', 'Bu .handle band — boshqasini tanlang.', request)
  return fail(400, 'bad_handle', '3–20 belgi: a–z, 0–9 va _.', request)
}

/** GET /api/referral — the link to share and what it has earned so far. */
export async function apiReferral(request: Request, env: Env): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Kirish kerak.', request)
  const identity = await identityOf(env, user)
  const state = await creditState(env, user)
  return reply(
    {
      ok: true,
      referralCode: identity.referralCode,
      referralLink: identity.referralLink,
      referralCount: state.referralCount,
      bonusPerFriend: REFERRAL_BONUS,
      credits: state,
      handle: identity.display,
    },
    200,
    request,
  )
}

/** POST /api/referral/claim — the app hands over the ?ref= it kept from the landing page. */
export async function apiReferralClaim(request: Request, env: Env): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Kirish kerak.', request)
  const body = await readJson(request)
  const attached = await attachReferral(env, user.id, body?.ref)
  const credited = await creditPendingReferral(env, user.id)
  const state = await creditState(env, user)
  return reply({ ok: true, attached, credited, bonusPerFriend: REFERRAL_BONUS, credits: state }, 200, request)
}

/* ── social: stories, posts, likes, comments, follows ────────────────────── */

const authorOf = (row: any) => ({
  handle: displayHandle(String(row.handle || '')),
  name: String(row.name || 'O‘quvchi'),
  isDemo: Number(row.is_demo) === 1,
})

function storyOf(row: any, meId: string) {
  return {
    id: String(row.id),
    kind: String(row.kind || 'tip'),
    text: String(row.text || ''),
    badge: String(row.badge || ''),
    bgStyle: String(row.bg_style || 'blue'),
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
    mine: String(row.user_id) === meId,
    author: authorOf(row),
  }
}

function postOf(row: any, meId: string, comments: any[] = []) {
  const hasPhoto = Boolean(row.photo_key)
  return {
    id: String(row.id),
    kind: String(row.kind || 'note'),
    title: String(row.title || ''),
    body: String(row.body || ''),
    scoreTag: String(row.score_tag || ''),
    photo: hasPhoto ? `/api/social/photo/${encodeURIComponent(String(row.id))}` : '',
    likes: Number(row.likes_count || 0),
    comments: Number(row.comments_count || 0),
    liked: Number(row.liked ?? 0) === 1,
    following: Number(row.following ?? 0) === 1,
    mine: String(row.user_id) === meId,
    createdAt: Number(row.created_at),
    author: authorOf(row),
    commentsPreview: comments.map((c) => ({
      id: Number(c.id),
      body: String(c.body || ''),
      createdAt: Number(c.created_at),
      author: authorOf(c),
    })),
  }
}

/* ── moderation: block, report ───────────────────────────────────────────── */

export const REPORT_REASONS = ['spam', 'nojoya', 'bezorilik', 'aldov', 'boshqa'] as const

/** True when `target` has been blocked by `me`. All moderation reads go through this one question. */
async function isBlocked(env: Env, me: string, target: string): Promise<boolean> {
  if (!target || target === me) return false
  try {
    const row = await env.DB.prepare('SELECT 1 AS x FROM social_blocks WHERE blocker_id = ?1 AND blocked_id = ?2')
      .bind(me, target)
      .first()
    return Boolean(row)
  } catch {
    return false
  }
}

async function blockUser(request: Request, env: Env, user: SessionUser, path: string): Promise<Response> {
  const body = await readJson(request)
  const handle = normaliseHandle(body?.handle)
  if (!handle) return fail(400, 'bad_handle', '.handle noto‘g‘ri.', request)
  const person = await env.DB.prepare('SELECT id, handle FROM users WHERE LOWER(handle) = ?1 AND is_demo = 0').bind(handle).first()
  if (!person) return fail(404, 'user_not_found', 'Bu .handle topilmadi.', request)
  const target = String(person.id)
  if (target === user.id) return fail(400, 'self_block', 'O‘zingizni bloklay olmaysiz.', request)
  const unblock = path === '/api/social/unblock'
  if (unblock) {
    await env.DB.prepare('DELETE FROM social_blocks WHERE blocker_id = ?1 AND blocked_id = ?2').bind(user.id, target).run()
    return reply({ ok: true, blocked: false, handle: displayHandle(String(person.handle || handle)) }, 200, request)
  }
  const now = Date.now()
  await env.DB.prepare('INSERT OR IGNORE INTO social_blocks (blocker_id, blocked_id, created_at) VALUES (?1,?2,?3)')
    .bind(user.id, target, now)
    .run()
  // A block is complete: the follow goes both ways, and the app stops showing anything of theirs.
  await env.DB.prepare('DELETE FROM social_follows WHERE (follower_id = ?1 AND following_id = ?2) OR (follower_id = ?2 AND following_id = ?1)')
    .bind(user.id, target)
    .run()
  return reply({ ok: true, blocked: true, handle: displayHandle(String(person.handle || handle)) }, 200, request)
}

async function reportPost(request: Request, env: Env, user: SessionUser): Promise<Response> {
  const body = await readJson(request)
  const reason = (REPORT_REASONS as readonly string[]).includes(String(body?.reason)) ? String(body.reason) : 'boshqa'
  const note = str(body?.note, 400)
  const postId = str(body?.postId, 60)
  const handle = normaliseHandle(body?.handle)
  let target = ''
  if (postId) {
    const post = await env.DB.prepare('SELECT user_id FROM social_posts WHERE id = ?1').bind(postId).first()
    if (!post) return fail(404, 'post_not_found', 'Bu post topilmadi.', request)
    target = String(post.user_id)
  } else if (handle) {
    const person = await env.DB.prepare('SELECT id FROM users WHERE LOWER(handle) = ?1 AND is_demo = 0').bind(handle).first()
    if (!person) return fail(404, 'user_not_found', 'Bu .handle topilmadi.', request)
    target = String(person.id)
  }
  if (!target) return fail(400, 'nothing_reported', 'Shikoyat uchun post yoki .handle kerak.', request)
  if (target === user.id) return fail(400, 'self_report', 'O‘z postingizni shikoyat qila olmaysiz.', request)
  const now = Date.now()
  const recent = await env.DB.prepare(
    "SELECT 1 AS x FROM social_reports WHERE reporter_id = ?1 AND status = 'open' AND created_at > ?2",
  )
    .bind(user.id, now - 86_400_000)
    .first()
  if (recent) {
    return reply(
      { ok: false, error: 'report_pending', message: 'Oldingi shikoyatingiz ko‘rib chiqilmoqda. 24 soatdan keyin yana yozishingiz mumkin.' },
      429,
      request,
    )
  }
  await env.DB.prepare(
    'INSERT INTO social_reports (id, reporter_id, target_user_id, post_id, reason, note, status, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)',
  )
    .bind(newId(), user.id, target, postId, reason, note, 'open', now)
    .run()
  return reply({ ok: true, reported: true, reason, reviewedWithinHours: 24 }, 200, request)
}

async function blockList(request: Request, env: Env, user: SessionUser): Promise<Response> {
  const rows = await env.DB.prepare(
    `SELECT u.handle, b.created_at FROM social_blocks b JOIN users u ON u.id = b.blocked_id
     WHERE b.blocker_id = ?1 ORDER BY b.created_at DESC LIMIT 100`,
  )
    .bind(user.id)
    .all()
  return reply(
    {
      ok: true,
      blocked: (rows?.results ?? []).map((r: any) => ({ handle: displayHandle(String(r.handle || '')), since: Number(r.created_at) })),
    },
    200,
    request,
  )
}

async function feed(request: Request, env: Env, user: SessionUser): Promise<Response> {
  const now = Date.now()
  const storiesRows = await env.DB.prepare(
    `SELECT s.*, u.name, u.handle, u.is_demo FROM social_stories s JOIN users u ON u.id = s.user_id
     WHERE s.expires_at > ?1 AND u.is_demo = 0
       AND NOT EXISTS (SELECT 1 FROM social_blocks b WHERE b.blocker_id = ?2 AND b.blocked_id = s.user_id)
     ORDER BY s.created_at DESC LIMIT 40`,
  )
    .bind(now, user.id)
    .all()
  const postRows = await env.DB.prepare(
    `SELECT p.*, u.name, u.handle, u.is_demo,
            EXISTS(SELECT 1 FROM social_likes l WHERE l.post_id = p.id AND l.user_id = ?1) AS liked,
            EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id = ?1 AND f.following_id = p.user_id) AS following
     FROM social_posts p JOIN users u ON u.id = p.user_id
     WHERE u.is_demo = 0
       AND NOT EXISTS (SELECT 1 FROM social_blocks b WHERE b.blocker_id = ?1 AND b.blocked_id = p.user_id)
     ORDER BY p.created_at DESC LIMIT 40`,
  )
    .bind(user.id)
    .all()
  const posts = postRows?.results ?? []
  let comments: any[] = []
  if (posts.length > 0) {
    const ids = posts.map((p: any) => String(p.id))
    const marks = ids.map((_: string, i: number) => `?${i + 2}`).join(',')
    const rows = await env.DB.prepare(
      `SELECT c.*, u.name, u.handle, u.is_demo FROM social_comments c JOIN users u ON u.id = c.user_id
       WHERE c.post_id IN (${marks}) AND u.is_demo = 0
         AND NOT EXISTS (SELECT 1 FROM social_blocks b WHERE b.blocker_id = ?1 AND b.blocked_id = c.user_id)
       ORDER BY c.created_at ASC`,
    )
      .bind(user.id, ...ids)
      .all()
    comments = rows?.results ?? []
  }
  const grouped = new Map<string, any[]>()
  for (const c of comments) {
    const key = String(c.post_id)
    const list = grouped.get(key) ?? []
    list.push(c)
    grouped.set(key, list)
  }
  const [followingRows, followers] = await Promise.all([
    env.DB.prepare(
      'SELECT u.handle FROM social_follows f JOIN users u ON u.id = f.following_id WHERE f.follower_id = ?1 AND u.is_demo = 0',
    )
      .bind(user.id)
      .all(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM social_follows WHERE following_id = ?1').bind(user.id).first(),
  ])
  // Real learners only: the speaking-minutes leaderboard and the people you follow.
  let leaderboard: any[] = []
  let friendStreaks: any[] = []
  let myStats: any = null
  try {
    const board = await env.DB.prepare(
      `SELECT u.name, u.handle, s.speak_minutes, s.streak, s.xp FROM user_stats s JOIN users u ON u.id = s.user_id
       WHERE u.is_demo = 0 AND u.handle IS NOT NULL
       ORDER BY s.speak_minutes DESC, s.xp DESC LIMIT 10`,
    ).all()
    leaderboard = (board?.results ?? []).map((r: any) => ({
      name: String(r.name || 'Learner'),
      handle: displayHandle(String(r.handle || '')),
      speakingMinutes: Number(r.speak_minutes || 0),
      streak: Number(r.streak || 0),
      xp: Number(r.xp || 0),
    }))
    const friends = await env.DB.prepare(
      `SELECT u.name, u.handle, COALESCE(s.streak, 0) AS streak, COALESCE(s.speak_minutes, 0) AS speak_minutes
       FROM social_follows f JOIN users u ON u.id = f.following_id LEFT JOIN user_stats s ON s.user_id = u.id
       WHERE f.follower_id = ?1 AND u.is_demo = 0 AND u.handle IS NOT NULL ORDER BY streak DESC LIMIT 20`,
    )
      .bind(user.id)
      .all()
    friendStreaks = (friends?.results ?? []).map((r: any) => ({
      name: String(r.name || 'Learner'),
      handle: displayHandle(String(r.handle || '')),
      streak: Number(r.streak || 0),
      speakingMinutes: Number(r.speak_minutes || 0),
    }))
    myStats = await env.DB.prepare('SELECT streak, speak_minutes, xp FROM user_stats WHERE user_id = ?1').bind(user.id).first()
  } catch {
    /* no user_stats table yet → empty leaderboards, never a failed feed */
  }
  let nudges: any[] = []
  try {
    const rows = await env.DB.prepare(
      `SELECT n.id, n.created_at, u.name, u.handle FROM friend_nudges n JOIN users u ON u.id = n.from_user_id
       WHERE n.to_user_id = ?1 AND n.created_at > ?2 ORDER BY n.created_at DESC LIMIT 10`,
    )
      .bind(user.id, now - 86_400_000)
      .all()
    nudges = (rows?.results ?? []).map((r: any) => ({
      id: String(r.id),
      name: String(r.name || 'Learner'),
      handle: displayHandle(String(r.handle || '')),
      createdAt: Number(r.created_at),
    }))
  } catch {
    /* migration 0009 not applied yet → no nudges */
  }
  const identity = await identityOf(env, user)
  const credits = await creditState(env, user)

  return reply(
    {
      ok: true,
      stories: (storiesRows?.results ?? []).map((r: any) => storyOf(r, user.id)),
      posts: posts.map((p: any) => postOf(p, user.id, (grouped.get(String(p.id)) ?? []).slice(-2))),
      me: {
        name: user.name,
        handle: identity.display,
        following: (followingRows?.results ?? []).map((r: any) => displayHandle(String(r.handle || ''))).filter(Boolean),
        followers: Number(followers?.n ?? 0),
        streak: Number(myStats?.streak ?? 0),
        speakingMinutes: Number(myStats?.speak_minutes ?? 0),
      },
      leaderboard,
      friendStreaks,
      nudges,
      credits,
    },
    200,
    request,
  )
}

async function postDetail(request: Request, env: Env, user: SessionUser, postId: string): Promise<Response> {
  const row = await env.DB.prepare(
    `SELECT p.*, u.name, u.handle, u.is_demo,
            EXISTS(SELECT 1 FROM social_likes l WHERE l.post_id = p.id AND l.user_id = ?1) AS liked,
            EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id = ?1 AND f.following_id = p.user_id) AS following
     FROM social_posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?2 AND u.is_demo = 0`,
  )
    .bind(user.id, postId)
    .first()
  if (!row) return fail(404, 'post_not_found', 'Bu post topilmadi.', request)
  if (await isBlocked(env, user.id, String(row.user_id))) {
    return fail(404, 'post_hidden', 'Bu post sizga ko‘rinmaydi.', request)
  }
  const comments = await env.DB.prepare(
    `SELECT c.*, u.name, u.handle, u.is_demo FROM social_comments c JOIN users u ON u.id = c.user_id
     WHERE c.post_id = ?1 AND u.is_demo = 0 ORDER BY c.created_at ASC LIMIT 200`,
  )
    .bind(postId)
    .all()
  return reply(
    {
      ok: true,
      post: postOf(row, user.id, []),
      comments: (comments?.results ?? []).map((c: any) => ({
        id: Number(c.id),
        body: String(c.body || ''),
        createdAt: Number(c.created_at),
        author: authorOf(c),
      })),
    },
    200,
    request,
  )
}

async function profile(request: Request, env: Env, user: SessionUser, handleRaw: string): Promise<Response> {
  const handle = normaliseHandle(handleRaw)
  if (!handle) return fail(400, 'bad_handle', 'Handle noto‘g‘ri.', request)
  const person = await env.DB.prepare('SELECT id, name, handle, is_demo FROM users WHERE LOWER(handle) = ?1 AND is_demo = 0')
    .bind(handle)
    .first()
  if (!person) return fail(404, 'user_not_found', 'Bu .handle topilmadi.', request)
  const blocked = await isBlocked(env, user.id, String(person.id))
  const posts = await env.DB.prepare(
    `SELECT p.*, u.name, u.handle, u.is_demo,
            EXISTS(SELECT 1 FROM social_likes l WHERE l.post_id = p.id AND l.user_id = ?1) AS liked,
            0 AS following
     FROM social_posts p JOIN users u ON u.id = p.user_id WHERE p.user_id = ?2 AND u.is_demo = 0 ORDER BY p.created_at DESC LIMIT 40`,
  )
    .bind(user.id, person.id)
    .all()
  const stats = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM social_follows WHERE following_id = ?1) AS followers,
       (SELECT COUNT(*) FROM social_follows WHERE follower_id = ?1) AS following`,
  )
    .bind(person.id)
    .first()
  const mine = String(person.id) === user.id
  const follows = mine
    ? false
    : Boolean(
        await env.DB.prepare('SELECT 1 AS x FROM social_follows WHERE follower_id = ?1 AND following_id = ?2')
          .bind(user.id, person.id)
          .first(),
      )
  return reply(
    {
      ok: true,
      profile: {
        name: String(person.name || 'O‘quvchi'),
        handle: displayHandle(String(person.handle || '')),
        isDemo: Number(person.is_demo) === 1,
        followers: Number(stats?.followers ?? 0),
        following: Number(stats?.following ?? 0),
        isMe: mine,
        follows,
        blocked,
      },
      posts: blocked ? [] : (posts?.results ?? []).map((p: any) => postOf(p, user.id)),
    },
    200,
    request,
  )
}

export async function apiSocial(request: Request, env: Env, path: string): Promise<Response> {
  // Public by unguessable post id: an <img> in the feed cannot send a Bearer header.
  const photoMatch = path.match(/^\/api\/social\/photo\/([^/]+)$/)
  if (photoMatch && request.method === 'GET') {
    if (!env.UPLOADS) return fail(503, 'storage_not_configured', 'Cloud storage is not configured on this server.', request)
    const postId = decodeURIComponent(photoMatch[1])
    const row = await env.DB.prepare('SELECT photo_key FROM social_posts WHERE id = ?1').bind(postId).first()
    const key = String(row?.photo_key || '')
    if (!key) return fail(404, 'photo_not_found', 'Bu postda rasm yo‘q.', request)
    const obj = await env.UPLOADS.get(key)
    if (!obj) return fail(404, 'photo_not_found', 'Rasm topilmadi.', request)
    const type = String(obj.httpMetadata?.contentType || '')
    if (!type.startsWith('image/')) return fail(404, 'photo_not_found', 'Rasm topilmadi.', request)
    return new Response(obj.body, {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        'content-type': type,
        'cache-control': 'public, max-age=86400',
      },
    })
  }

  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Jamoaga kirish uchun hisobingizga kiring.', request)

  if (path === '/api/social/feed' && request.method === 'GET') return feed(request, env, user)

  if ((path === '/api/social/block' || path === '/api/social/unblock') && request.method === 'POST') {
    return blockUser(request, env, user, path)
  }
  if (path === '/api/social/blocks' && request.method === 'GET') return blockList(request, env, user)
  if (path === '/api/social/report' && request.method === 'POST') return reportPost(request, env, user)

  if (path === '/api/social/stories' && request.method === 'POST') {
    const body = await readJson(request)
    const text = str(body?.text, 300)
    if (text.length < 2) return fail(400, 'bad_story', 'Hikoya matnini yozing.', request)
    const kind = ['streak', 'score', 'tip', 'question'].includes(String(body?.kind)) ? String(body.kind) : 'tip'
    const bg = ['blue', 'mint', 'violet', 'amber'].includes(String(body?.bg_style)) ? String(body.bg_style) : 'blue'
    const id = newId()
    const now = Date.now()
    await env.DB.prepare(
      'INSERT INTO social_stories (id, user_id, kind, text, badge, bg_style, created_at, expires_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)',
    )
      .bind(id, user.id, kind, text, str(body?.badge, 24), bg, now, now + 24 * 3_600_000)
      .run()
    const identity = await identityOf(env, user)
    return reply(
      {
        ok: true,
        story: {
          id,
          kind,
          text,
          badge: str(body?.badge, 24),
          bgStyle: bg,
          createdAt: now,
          expiresAt: now + 24 * 3_600_000,
          mine: true,
          author: { name: user.name, handle: identity.display, isDemo: false },
        },
      },
      200,
      request,
    )
  }

  if (path === '/api/social/posts' && request.method === 'POST') {
    const body = await readJson(request)
    const bodyText = str(body?.body, 2000)
    const title = str(body?.title, 120)
    if (bodyText.length < 4) return fail(400, 'bad_post', 'Post matnini yozing.', request)
    const kind = ['result', 'note', 'question', 'tip'].includes(String(body?.kind)) ? String(body.kind) : 'note'
    // Optional photo: an image the author uploaded to their own R2 storage first.
    let photoKey = ''
    const photoFile = str(body?.photo_file, 80)
    if (photoFile) {
      const fileRow = await env.DB.prepare('SELECT id, mime, r2_key FROM user_files WHERE id = ?1 AND user_id = ?2')
        .bind(photoFile, user.id)
        .first()
      if (!fileRow || !String(fileRow.mime || '').startsWith('image/')) {
        return fail(400, 'bad_photo', 'Rasm topilmadi — qaytadan yuklab ko‘ring.', request)
      }
      photoKey = String(fileRow.r2_key || '')
    }
    const id = newId()
    const now = Date.now()
    await env.DB.prepare(
      'INSERT INTO social_posts (id, user_id, kind, title, body, score_tag, photo_key, likes_count, comments_count, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,0,0,?8)',
    )
      .bind(id, user.id, kind, title, bodyText, str(body?.score_tag, 40), photoKey, now)
      .run()
    const identity = await identityOf(env, user)
    return reply(
      {
        ok: true,
        post: {
          id,
          kind,
          title,
          body: bodyText,
          scoreTag: str(body?.score_tag, 40),
          photo: photoKey ? `/api/social/photo/${encodeURIComponent(id)}` : '',
          likes: 0,
          comments: 0,
          liked: false,
          following: false,
          mine: true,
          createdAt: now,
          author: { name: user.name, handle: identity.display, isDemo: false },
          commentsPreview: [],
        },
      },
      200,
      request,
    )
  }

  const likeMatch = path.match(/^\/api\/social\/posts\/([^/]+)\/like$/)
  if (likeMatch && request.method === 'POST') {
    const postId = decodeURIComponent(likeMatch[1])
    const post = await env.DB.prepare('SELECT id FROM social_posts WHERE id = ?1').bind(postId).first()
    if (!post) return fail(404, 'post_not_found', 'Bu post topilmadi.', request)
    const already = await env.DB.prepare('SELECT 1 AS x FROM social_likes WHERE post_id = ?1 AND user_id = ?2')
      .bind(postId, user.id)
      .first()
    if (already) {
      await env.DB.prepare('DELETE FROM social_likes WHERE post_id = ?1 AND user_id = ?2').bind(postId, user.id).run()
    } else {
      await env.DB.prepare('INSERT OR IGNORE INTO social_likes (post_id, user_id, created_at) VALUES (?1,?2,?3)')
        .bind(postId, user.id, Date.now())
        .run()
    }
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM social_likes WHERE post_id = ?1').bind(postId).first()
    const likes = Number(count?.n ?? 0)
    await env.DB.prepare('UPDATE social_posts SET likes_count = ?1 WHERE id = ?2').bind(likes, postId).run()
    return reply({ ok: true, liked: !already, likes }, 200, request)
  }

  const commentsMatch = path.match(/^\/api\/social\/posts\/([^/]+)\/comments$/)
  if (commentsMatch) {
    const postId = decodeURIComponent(commentsMatch[1])
    const post = await env.DB.prepare('SELECT id FROM social_posts WHERE id = ?1').bind(postId).first()
    if (!post) return fail(404, 'post_not_found', 'Bu post topilmadi.', request)
    if (request.method === 'GET') return postDetail(request, env, user, postId)
    if (request.method === 'POST') {
      const body = await readJson(request)
      const text = str(body?.body, 600)
      if (text.length < 1) return fail(400, 'bad_comment', 'Izoh yozing.', request)
      const now = Date.now()
      const inserted = await env.DB.prepare('INSERT INTO social_comments (post_id, user_id, body, created_at) VALUES (?1,?2,?3,?4)')
        .bind(postId, user.id, text, now)
        .run()
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM social_comments WHERE post_id = ?1').bind(postId).first()
      const total = Number(count?.n ?? 0)
      await env.DB.prepare('UPDATE social_posts SET comments_count = ?1 WHERE id = ?2').bind(total, postId).run()
      const identity = await identityOf(env, user)
      return reply(
        {
          ok: true,
          comment: {
            id: Number(inserted?.meta?.last_row_id ?? 0),
            body: text,
            createdAt: now,
            author: { name: user.name, handle: identity.display, isDemo: false },
          },
          comments: total,
        },
        200,
        request,
      )
    }
  }

  const postMatch = path.match(/^\/api\/social\/posts\/([^/]+)$/)
  if (postMatch && request.method === 'DELETE') {
    const postId = decodeURIComponent(postMatch[1])
    const row = await env.DB.prepare('SELECT user_id FROM social_posts WHERE id = ?1').bind(postId).first()
    if (!row) return reply({ ok: true, deleted: postId }, 200, request)
    if (String(row.user_id) !== user.id) return fail(403, 'not_yours', 'Faqat o‘z postingizni o‘chirasiz.', request)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM social_likes WHERE post_id = ?1').bind(postId),
      env.DB.prepare('DELETE FROM social_comments WHERE post_id = ?1').bind(postId),
      env.DB.prepare('DELETE FROM social_posts WHERE id = ?1').bind(postId),
    ])
    return reply({ ok: true, deleted: postId }, 200, request)
  }

  if (path === '/api/social/nudge' && request.method === 'POST') {
    const body = await readJson(request)
    const handle = normaliseHandle(body?.handle)
    if (!handle) return fail(400, 'bad_handle', 'Handle noto‘g‘ri.', request)
    const person = await env.DB.prepare('SELECT id, name FROM users WHERE LOWER(handle) = ?1 AND is_demo = 0').bind(handle).first()
    if (!person) return fail(404, 'user_not_found', 'Bu .handle topilmadi.', request)
    if (String(person.id) === user.id) return fail(400, 'self_follow', 'O‘zingizga turtki bera olmaysiz.', request)
    const now = Date.now()
    try {
      // One nudge per friend per 24 hours — enough to wake someone, never spam.
      const last = await env.DB.prepare(
        'SELECT created_at FROM friend_nudges WHERE from_user_id = ?1 AND to_user_id = ?2 ORDER BY created_at DESC LIMIT 1',
      )
        .bind(user.id, person.id)
        .first()
      if (last && now - Number(last.created_at) < 86_400_000) {
        return reply({ ok: true, sent: false, already: true, message: 'Bugun allaqachon turtki yubordingiz.' }, 200, request)
      }
      await env.DB.prepare('INSERT INTO friend_nudges (id, from_user_id, to_user_id, created_at) VALUES (?1,?2,?3,?4)')
        .bind(newId(), user.id, String(person.id), now)
        .run()
      // If the friend linked @iqra_uz_bot and enabled notifications, the nudge also lands in Telegram.
      await notifyTelegram(
        env,
        String(person.id),
        `🔥 ${user.name || handle} (${handle}) sizni turtki berdi!\nBugungi mashqni boshlang: ${APP_ORIGIN}`,
      ).catch(() => false)
      return reply({ ok: true, sent: true, already: false, message: `${person.name || handle} turtki oldi 🔥` }, 200, request)
    } catch {
      return fail(503, 'nudge_unavailable', 'Turtki hozir yuborilmadi — keyinroq urinib ko‘ring.', request)
    }
  }

  if (path === '/api/social/follow' && request.method === 'POST') {
    const body = await readJson(request)
    const handle = normaliseHandle(body?.handle)
    if (!handle) return fail(400, 'bad_handle', 'Handle noto‘g‘ri.', request)
    const person = await env.DB.prepare('SELECT id, handle FROM users WHERE LOWER(handle) = ?1 AND is_demo = 0').bind(handle).first()
    if (!person) return fail(404, 'user_not_found', 'Bu .handle topilmadi.', request)
    if (String(person.id) === user.id) return fail(400, 'self_follow', 'O‘zingizni kuzata olmaysiz.', request)
    const already = await env.DB.prepare('SELECT 1 AS x FROM social_follows WHERE follower_id = ?1 AND following_id = ?2')
      .bind(user.id, person.id)
      .first()
    if (already) {
      await env.DB.prepare('DELETE FROM social_follows WHERE follower_id = ?1 AND following_id = ?2')
        .bind(user.id, person.id)
        .run()
    } else {
      await env.DB.prepare('INSERT OR IGNORE INTO social_follows (follower_id, following_id, created_at) VALUES (?1,?2,?3)')
        .bind(user.id, person.id, Date.now())
        .run()
    }
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM social_follows WHERE following_id = ?1').bind(person.id).first()
    return reply({ ok: true, following: !already, followers: Number(count?.n ?? 0) }, 200, request)
  }

  const profileMatch = path.match(/^\/api\/social\/profile\/(.+)$/)
  if (profileMatch && request.method === 'GET') return profile(request, env, user, decodeURIComponent(profileMatch[1]))

  return fail(404, 'not_found', 'Unknown social route.', request)
}

/* ── certificates ────────────────────────────────────────────────────────── */

function certOf(env: Env, row: any) {
  return {
    id: String(row.id),
    recipientName: String(row.recipient_name || ''),
    recipientHandle: String(row.recipient_handle || ''),
    examType: String(row.exam_type || 'KIIP'),
    title: String(row.title || ''),
    score: Number(row.score ?? 0),
    maxScore: Number(row.max_score ?? 100),
    levelLabel: String(row.level_label || ''),
    issuedAt: Number(row.issued_at),
    verifyUrl: `${appOrigin(env)}/?cert=${encodeURIComponent(String(row.id))}`,
  }
}

export async function apiCertificates(request: Request, env: Env, path: string): Promise<Response> {
  const idMatch = path.match(/^\/api\/certificates\/([^/]+)$/)
  if (idMatch && request.method === 'GET') {
    // Public: this is what a scanned QR code opens. No account, no email — the certificate only.
    const id = decodeURIComponent(idMatch[1])
    const row = await env.DB.prepare('SELECT * FROM certificates WHERE id = ?1').bind(id).first()
    if (!row) {
      return reply(
        { ok: false, error: 'certificate_not_found', message: 'Bunday sertifikat topilmadi yoki bekor qilingan.' },
        404,
        request,
      )
    }
    return reply(
      {
        ok: true,
        verified: true,
        certificate: certOf(env, row),
        issuer: 'Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi',
        checkedAt: Date.now(),
      },
      200,
      request,
      // Public verification page: a short shared cache keeps a QR burst cheap.
      { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=300' },
    )
  }

  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Kirish kerak.', request)
  const identity = await identityOf(env, user)

  if (path === '/api/certificates' && request.method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM certificates WHERE user_id = ?1 ORDER BY issued_at DESC LIMIT 60')
      .bind(user.id)
      .all()
    return reply({ ok: true, certificates: (rows?.results ?? []).map((row: any) => certOf(env, row)) }, 200, request)
  }

  if (path === '/api/certificates' && request.method === 'POST') {
    const body = await readJson(request)
    const examType = EXAM_TYPES.includes(String(body?.examType)) ? String(body.examType) : 'KIIP'
    const maxScore = Math.max(1, Math.min(1000, Number(body?.maxScore) || 100))
    const score = Math.max(0, Math.min(maxScore, Number(body?.score) || 0))
    const title = str(body?.title, 120) || `${examType} mock test`
    const levelLabel = str(body?.levelLabel, 40)
    const name = (str(body?.recipientName, 40) || user.name || 'O‘quvchi').trim()
    const id = newId()
    const now = Date.now()
    await env.DB.prepare(
      `INSERT INTO certificates (id, user_id, recipient_name, recipient_handle, exam_type, title, score, max_score, level_label, issued_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)`,
    )
      .bind(id, user.id, name, identity.display, examType, title, score, maxScore, levelLabel, now)
      .run()
    const row = await env.DB.prepare('SELECT * FROM certificates WHERE id = ?1').bind(id).first()
    const cert = row ? certOf(env, row) : null
    if (cert) {
      await notifyTelegramEvent(env, user.id, 'certificate', cert).catch(() => false)
    }
    return reply({ ok: true, certificate: cert }, 200, request)
  }

  if (idMatch && request.method === 'DELETE') {
    const id = decodeURIComponent(idMatch[1])
    const row = await env.DB.prepare('SELECT user_id FROM certificates WHERE id = ?1').bind(id).first()
    if (!row) return reply({ ok: true, deleted: id }, 200, request)
    if (String(row.user_id) !== user.id) return fail(403, 'not_yours', 'Bu sertifikat sizga tegishli emas.', request)
    await env.DB.prepare('DELETE FROM certificates WHERE id = ?1').bind(id).run()
    return reply({ ok: true, deleted: id }, 200, request)
  }

  return fail(404, 'not_found', 'Unknown certificate route.', request)
}

