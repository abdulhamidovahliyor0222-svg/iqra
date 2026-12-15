import { useSyncExternalStore } from 'react'
import { actions, getState, subscribeState, type AppState } from './store'

/**
 * The Worker this build talks to. Set at build time with VITE_API_URL
 * (see .env.production); empty means "run offline, no cloud at all".
 */
export const API_BASE = String(import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')
export const cloudAvailable = Boolean(API_BASE)

const TOKEN_KEY = 'kiip-uz.token.v1'
const SYNCED_KEY = 'kiip-uz.syncedAt.v1'

/* ── auth + sync state, observable from React ─────────────────────────────── */

export type CloudStatus =
  | 'local' // no API configured
  | 'signedOut'
  | 'checking'
  | 'signedIn'
  | 'syncing'
  | 'synced'
  | 'error'

export interface CloudSnapshot {
  status: CloudStatus
  email: string
  name: string
  lastSyncAt: number | null
  error: string
  busy: boolean
}

let snapshot: CloudSnapshot = {
  status: cloudAvailable ? 'signedOut' : 'local',
  email: '',
  name: '',
  lastSyncAt: null,
  error: '',
  busy: false,
}

const listeners = new Set<() => void>()

function set(patch: Partial<CloudSnapshot>) {
  snapshot = { ...snapshot, ...patch }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useCloud = (): CloudSnapshot => useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
export const cloudSnapshot = (): CloudSnapshot => snapshot

/* ── token + timestamps ───────────────────────────────────────────────────── */

function readToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* private mode — cloud stays unavailable this session */
  }
}

function readSyncedAt(): number {
  try {
    return Number(localStorage.getItem(SYNCED_KEY) ?? 0) || 0
  } catch {
    return 0
  }
}

function writeSyncedAt(ts: number) {
  try {
    localStorage.setItem(SYNCED_KEY, String(ts))
  } catch {
    /* ignore */
  }
}

/* ── request helper ───────────────────────────────────────────────────────── */

export class CloudError extends Error {
  code: string
  status: number
  constructor(message: string, code = 'error', status = 0) {
    super(message)
    this.code = code
    this.status = status
  }
}

async function call<T>(
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number; auth?: boolean } = {},
): Promise<T> {
  if (!API_BASE) throw new CloudError('Bulut sozlanmagan.', 'no_api')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = readToken()
  if (token && init.auth !== false) headers.Authorization = `Bearer ${token}`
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
      const message =
        data?.message ??
        data?.error ??
        (res.status === 401 ? 'Kirish kerak.' : `Server xatosi (${res.status}).`)
      throw new CloudError(message, data?.error ?? 'http', res.status)
    }
    return data as T
  } catch (error) {
    if (error instanceof CloudError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new CloudError('Server javob bermadi — birozdan keyin urinib ko‘ring.', 'timeout')
    }
    throw new CloudError('Internetga ulanib bo‘lmadi.', 'offline')
  } finally {
    window.clearTimeout(timer)
  }
}

/* ── auth ─────────────────────────────────────────────────────────────────── */

interface AuthReply {
  ok: boolean
  token: string
  user: { id: string; email: string; name: string }
}

export async function signUp(email: string, password: string, name: string): Promise<void> {
  set({ busy: true, error: '' })
  try {
    const res = await call<AuthReply>('/api/auth/signup', {
      method: 'POST',
      body: { email, password, name },
      auth: false,
    })
    writeToken(res.token)
    set({ status: 'signedIn', email: res.user.email, name: res.user.name, error: '' })
    await adoptOrPush()
  } catch (error) {
    set({ busy: false, error: error instanceof Error ? error.message : 'Ro‘yxatdan o‘tib bo‘lmadi.' })
    throw error
  } finally {
    set({ busy: false })
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  set({ busy: true, error: '' })
  try {
    const res = await call<AuthReply>('/api/auth/signin', {
      method: 'POST',
      body: { email, password },
      auth: false,
    })
    writeToken(res.token)
    set({ status: 'signedIn', email: res.user.email, name: res.user.name, error: '' })
    await adoptOrPush()
  } catch (error) {
    set({ busy: false, error: error instanceof Error ? error.message : 'Kirib bo‘lmadi.' })
    throw error
  } finally {
    set({ busy: false })
  }
}

export async function signOut(): Promise<void> {
  try {
    await call('/api/auth/signout', { method: 'POST' })
  } catch {
    /* the token is dropped locally either way */
  }
  writeToken(null)
  writeSyncedAt(0)
  set({ status: 'signedOut', email: '', name: '', lastSyncAt: null, error: '' })
}

async function me(): Promise<{ user: { id: string; email: string; name: string }; serverUpdatedAt: number | null }> {
  return call('/api/auth/me')
}

/* ── state sync ───────────────────────────────────────────────────────────── */

type PushReply = { ok: boolean; updatedAt: number; bytes: number }
type PullReply = { ok: boolean; state: AppState | null; updatedAt: number | null }

const stripVolatile = (state: AppState): AppState => ({ ...state, seenIntro: state.seenIntro })

export async function pushState(): Promise<number> {
  const res = await call<PushReply>('/api/sync', { method: 'POST', body: { state: stripVolatile(getState()) } })
  writeSyncedAt(res.updatedAt)
  set({ lastSyncAt: res.updatedAt, status: 'synced', error: '' })
  return res.updatedAt
}

/**
 * First contact after sign-in: the server copy wins when it is newer than the
 * last sync this device saw; otherwise this device pushes what it already has.
 * That is what carries progress from the iPhone to the Mac.
 */
async function adoptOrPush(): Promise<void> {
  set({ status: 'syncing', busy: true })
  try {
    const remote = await call<PullReply>('/api/sync')
    const localAt = readSyncedAt()
    if (remote.state && (remote.updatedAt ?? 0) > localAt) {
      actions.replaceState(remote.state)
      writeSyncedAt(remote.updatedAt ?? Date.now())
      set({ lastSyncAt: remote.updatedAt ?? Date.now(), status: 'synced', error: '' })
    } else {
      await pushState()
    }
  } catch (error) {
    set({ status: 'error', error: error instanceof Error ? error.message : 'Sinxronlashmadi.' })
  } finally {
    set({ busy: false })
  }
}

export async function syncNow(): Promise<void> {
  if (!readToken()) return
  set({ busy: true, status: 'syncing', error: '' })
  try {
    const remote = await call<PullReply>('/api/sync')
    if (remote.state && (remote.updatedAt ?? 0) > readSyncedAt()) {
      actions.replaceState(remote.state)
      writeSyncedAt(remote.updatedAt ?? Date.now())
      set({ lastSyncAt: remote.updatedAt ?? Date.now(), status: 'synced' })
    } else {
      await pushState()
      set({ status: 'synced' })
    }
  } catch (error) {
    set({ status: 'error', error: error instanceof Error ? error.message : 'Sinxronlashmadi.' })
  } finally {
    set({ busy: false })
  }
}

let pushTimer: number | undefined

/** Every local change is pushed a moment later — the app keeps working offline. */
function schedulePush() {
  if (!readToken()) return
  window.clearTimeout(pushTimer)
  pushTimer = window.setTimeout(() => {
    pushState().catch((error) => set({ status: 'error', error: String(error?.message ?? error) }))
  }, 1600)
}

let booted = false

export async function bootCloud(): Promise<void> {
  if (booted || !cloudAvailable) return
  booted = true
  subscribeState(schedulePush)
  if (!readToken()) {
    set({ status: 'signedOut' })
    return
  }
  set({ status: 'checking' })
  try {
    const res = await me()
    set({ status: 'signedIn', email: res.user.email, name: res.user.name, lastSyncAt: readSyncedAt() || null })
    await adoptOrPush()
  } catch (error) {
    if (error instanceof CloudError && error.status === 401) {
      writeToken(null)
      set({ status: 'signedOut', email: '', name: '' })
    } else {
      set({ status: 'error', error: error instanceof Error ? error.message : 'Ulanish yo‘q.' })
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && readToken()) {
      syncNow().catch(() => undefined)
    }
  })
  window.addEventListener('online', () => {
    if (readToken()) syncNow().catch(() => undefined)
  })
}

/* ── AI: video companion ──────────────────────────────────────────────────── */

export interface GuideFlashcard {
  ko: string
  ro: string
  uz: string
  example_ko: string
  example_uz: string
}

export interface GuideQuizItem {
  q_ko: string
  q_uz: string
  options: string[]
  answer: number
  explain_uz: string
}

export interface VideoGuide {
  title_uz: string
  summary_uz: string
  sections: { heading_uz: string; body_uz: string }[]
  expressions: { ko: string; uz: string; note_uz: string }[]
  flashcards: GuideFlashcard[]
  quiz: GuideQuizItem[]
}

export async function videoGuide(input: {
  videoId: string
  title: string
  unit: string
  level?: string
}): Promise<{ guide: VideoGuide; cached: boolean; model: string }> {
  return call('/api/video-ai', { method: 'POST', body: { ...input, level: input.level ?? '초급2 → 중급1' }, timeoutMs: 90_000 })
}

/* ── AI: the connected agent ──────────────────────────────────────────────── */

export interface AgentAction {
  type: 'create_flashcard' | 'add_to_mistakes' | 'toggle_checklist' | 'set_tier' | 'create_mini_quiz'
  ko?: string
  ro?: string
  uz?: string
  example_ko?: string
  example_uz?: string
  title_ko?: string
  answer_ko?: string
  note_uz?: string
  kind?: string
  step_id?: string
  done?: boolean
  tier?: string
  questions?: GuideQuizItem[]
}

export async function agentChat(input: {
  message: string
  appContext: Record<string, unknown>
  history: { role: 'user' | 'agent'; content: string }[]
}): Promise<{ reply: string; actions: AgentAction[]; model: string; signedIn: boolean }> {
  return call('/api/agent/chat', { method: 'POST', body: input, timeoutMs: 60_000 })
}

/* ── AI: dialogue roleplay coach ─────────────────────────────────────────── */

export interface DialogueCorrection {
  ok: boolean
  correction_uz: string
  corrected_ko: string
  natural_ko: string
  note_uz: string
  followup_ko: string
  followup_uz: string
  model: string
}

export async function dialogueCheck(input: {
  scene: string
  level: string
  turns: { role: 'partner' | 'me'; ko: string }[]
  reply: string
}): Promise<DialogueCorrection> {
  return call('/api/agent/dialogue', { method: 'POST', body: input, timeoutMs: 45_000 })
}
