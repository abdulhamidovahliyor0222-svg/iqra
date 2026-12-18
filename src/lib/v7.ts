/**
 * v7 client: .handles, AI credits, referrals, the Jamoa social circle and certificates.
 * All calls go through the same authenticated JSON helper the rest of the app uses.
 */
import { cloudAvailable, CloudError } from './api'

export const API_BASE = String(import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

const TOKEN_KEY = 'kiip-uz.token.v1'

function token(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

async function call<T>(path: string, init: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  if (!API_BASE) throw new CloudError('Bulut sozlanmagan.', 'no_api')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const t = token()
  if (t) headers.Authorization = `Bearer ${t}`
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), init.timeoutMs ?? 20_000)
  try {
    const res = await fetch(API_BASE + path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    })
    const data: any = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new CloudError(data?.message ?? data?.error ?? `Server xatosi (${res.status}).`, data?.error ?? 'http', res.status, data)
    }
    return data as T
  } catch (e) {
    if (e instanceof CloudError) throw e
    if (e instanceof DOMException && e.name === 'AbortError') throw new CloudError('Server javob bermadi.', 'timeout')
    throw new CloudError('Internetga ulanib bo‘lmadi.', 'offline')
  } finally {
    window.clearTimeout(timer)
  }
}

/* ── credits & referrals ─────────────────────────────────────────────────── */

export interface Credits {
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

export interface ReferralInfo {
  referralCode: string
  referralLink: string
  referralCount: number
  bonusPerFriend: number
  credits: Credits
  handle: string
}

export const checkHandle = (handle: string) =>
  call<{ ok: boolean; available: boolean; handle: string; reason: string; message: string }>(
    `/api/handles/check?handle=${encodeURIComponent(handle)}`,
    { timeoutMs: 10_000 },
  )

export const setHandle = (handle: string) => call<{ ok: boolean; handle: string }>('/api/handle', { method: 'POST', body: { handle } })

export const referralInfo = () => call<ReferralInfo>('/api/referral', { timeoutMs: 12_000 })

export const claimReferral = (ref: string) =>
  call<{ ok: boolean; attached: boolean; credited: boolean; credits: Credits }>('/api/referral/claim', {
    method: 'POST',
    body: { ref },
    timeoutMs: 12_000,
  })

/* ── social ──────────────────────────────────────────────────────────────── */

export interface SocialAuthor {
  handle: string
  name: string
  isDemo: boolean
}

export interface SocialStory {
  id: string
  kind: 'streak' | 'score' | 'tip' | 'question'
  text: string
  badge: string
  bgStyle: 'blue' | 'mint' | 'violet' | 'amber'
  createdAt: number
  expiresAt: number
  mine: boolean
  author: SocialAuthor
}

export interface SocialComment {
  id: number
  body: string
  createdAt: number
  author: SocialAuthor
}

export interface SocialPost {
  id: string
  kind: 'result' | 'note' | 'question' | 'tip'
  title: string
  body: string
  scoreTag: string
  /** v15: path of the attached photo on the API (e.g. /api/social/photo/…) or '' */
  photo?: string
  likes: number
  comments: number
  liked: boolean
  following: boolean
  mine: boolean
  createdAt: number
  author: SocialAuthor
  commentsPreview: SocialComment[]
}

export interface SocialFeed {
  ok: boolean
  stories: SocialStory[]
  posts: SocialPost[]
  me: { name: string; handle: string; following: string[]; followers: number; streak?: number; speakingMinutes?: number }
  leaderboard?: { name: string; handle: string; speakingMinutes: number; streak: number; xp: number }[]
  friendStreaks?: { name: string; handle: string; streak: number; speakingMinutes: number }[]
  nudges?: { id: string; name: string; handle: string; createdAt: number }[]
  credits: Credits
}

export const socialFeed = () => call<SocialFeed>('/api/social/feed', { timeoutMs: 25_000 })

export const postStory = (input: { kind: string; text: string; badge?: string; bg_style?: string }) =>
  call<{ ok: boolean; story: SocialStory }>('/api/social/stories', { method: 'POST', body: input })

export const createPost = (input: { kind: string; title: string; body: string; score_tag?: string; photo_file?: string }) =>
  call<{ ok: boolean; post: SocialPost }>('/api/social/posts', { method: 'POST', body: input })

export const likePost = (id: string) =>
  call<{ ok: boolean; liked: boolean; likes: number }>(`/api/social/posts/${encodeURIComponent(id)}/like`, { method: 'POST' })

export const commentPost = (id: string, body: string) =>
  call<{ ok: boolean; comment: SocialComment; comments: number }>(`/api/social/posts/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body: { body },
  })

export const postComments = (id: string) =>
  call<{ ok: boolean; post: SocialPost; comments: SocialComment[] }>(
    `/api/social/posts/${encodeURIComponent(id)}/comments`,
    { timeoutMs: 15_000 },
  )

export const deletePost = (id: string) => call<{ ok: boolean }>(`/api/social/posts/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const followHandle = (handle: string) =>
  call<{ ok: boolean; following: boolean; followers: number }>('/api/social/follow', { method: 'POST', body: { handle } })

export const nudgeFriend = (handle: string) =>
  call<{ ok: boolean; sent: boolean; already: boolean; message: string }>('/api/social/nudge', { method: 'POST', body: { handle } })

export const socialProfile = (handle: string) =>
  call<{
    ok: boolean
    profile: {
      name: string
      handle: string
      isDemo: boolean
      followers: number
      following: number
      isMe: boolean
      follows: boolean
      blocked?: boolean
    }
    posts: SocialPost[]
  }>(`/api/social/profile/${encodeURIComponent(handle.replace(/^\./, ''))}`, { timeoutMs: 15_000 })

/* ── certificates ────────────────────────────────────────────────────────── */

export interface Certificate {
  id: string
  recipientName: string
  recipientHandle: string
  examType: string
  title: string
  score: number
  maxScore: number
  levelLabel: string
  issuedAt: number
  verifyUrl: string
}

export const issueCertificate = (input: {
  examType: string
  title: string
  score: number
  maxScore: number
  levelLabel?: string
  recipientName?: string
}) => call<{ ok: boolean; certificate: Certificate }>('/api/certificates', { method: 'POST', body: input })

export const listCertificates = async (): Promise<Certificate[]> => {
  if (!cloudAvailable || !token()) return []
  try {
    const res = await call<{ ok: boolean; certificates: Certificate[] }>('/api/certificates', { timeoutMs: 12_000 })
    return res.certificates ?? []
  } catch {
    return []
  }
}

export const deleteCertificate = (id: string) =>
  call<{ ok: boolean }>(`/api/certificates/${encodeURIComponent(id)}`, { method: 'DELETE' })

/** Public: what a scanned QR opens, with no session at all. */
export const verifyCertificate = (id: string) =>
  call<{ ok: boolean; verified: boolean; certificate: Certificate; issuer: string; checkedAt: number }>(
    `/api/certificates/${encodeURIComponent(id)}`,
    { timeoutMs: 15_000 },
  )

export { captureRefFromUrl, pendingRef, clearRef } from './ref'

/* ── moderation (App Store 1.2: report and block) ────────────────────────── */

export const REPORT_REASONS = [
  { key: 'spam', label: 'Spam yoki reklama' },
  { key: 'nojoya', label: 'Nomaqbul so‘z yoki rasm' },
  { key: 'bezorilik', label: 'Bezorilik yoki tahdid' },
  { key: 'aldov', label: 'Aldov yoki birovning natijasi' },
  { key: 'boshqa', label: 'Boshqa sabab' },
] as const

export type ReportReason = (typeof REPORT_REASONS)[number]['key']

export const reportContent = (input: { postId?: string; handle?: string; reason: ReportReason; note?: string }) =>
  call<{ ok: boolean; reported: boolean; reviewedWithinHours?: number }>('/api/social/report', {
    method: 'POST',
    body: input,
    timeoutMs: 15_000,
  })

/** Blocks the person behind a `.handle`; their posts, stories and comments stop appearing at once. */
export const blockHandle = (handle: string) =>
  call<{ ok: boolean; blocked: boolean; handle: string }>('/api/social/block', {
    method: 'POST',
    body: { handle: handle.replace(/^\./, '') },
    timeoutMs: 15_000,
  })

export const unblockHandle = (handle: string) =>
  call<{ ok: boolean; blocked: boolean; handle: string }>('/api/social/unblock', {
    method: 'POST',
    body: { handle: handle.replace(/^\./, '') },
    timeoutMs: 15_000,
  })

export const blockedHandles = () =>
  call<{ ok: boolean; blocked: { handle: string; since: number }[] }>('/api/social/blocks', { timeoutMs: 12_000 })
