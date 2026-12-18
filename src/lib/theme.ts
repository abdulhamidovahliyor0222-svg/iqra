/**
 * Day / Night / System.
 *
 * The palette lives in CSS variables (see index.css); this module only decides which set is active and
 * keeps the browser chrome in step. "System" follows `prefers-color-scheme` live and is the default
 * until the learner picks Day or Night, so a phone in night mode never opens the app in white.
 */
import { useSyncExternalStore } from 'react'

export type ThemeChoice = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'kiip-uz.theme.v2'
const THEME_COLOR: Record<ResolvedTheme, string> = { light: '#FAF8F5', dark: '#12161F' }

function readChoice(): ThemeChoice {
  try {
    const raw = localStorage.getItem(KEY)
    return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system'
  } catch {
    return 'system'
  }
}

const query = (): MediaQueryList | null =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

const systemDark = () => Boolean(query()?.matches)

let choice: ThemeChoice = readChoice()
const listeners = new Set<() => void>()

export const resolved = (): ResolvedTheme =>
  choice === 'system' ? (systemDark() ? 'dark' : 'light') : choice

export interface WipeOrigin {
  x: number
  y: number
}

/**
 * Apply the palette. When called from a toggle with the pointer position and the browser supports
 * View Transitions, the new theme is revealed as a radial wipe growing from that control.
 */
export function applyTheme(origin?: WipeOrigin) {
  const theme = resolved()
  const root = document.documentElement
  const commit = () => {
    root.dataset.theme = theme
    root.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  }
  const doc = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }) : null
  const reduce =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  if (doc?.startViewTransition && !reduce && origin && typeof window !== 'undefined') {
    const r = Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y))
    root.style.setProperty('--wipe-x', `${origin.x}px`)
    root.style.setProperty('--wipe-y', `${origin.y}px`)
    root.style.setProperty('--wipe-r', `${Math.ceil(r)}px`)
    root.classList.add('theme-wipe')
    try {
      const t = doc.startViewTransition(commit)
      void t.ready.finally(() => window.setTimeout(() => root.classList.remove('theme-wipe'), 520))
      return
    } catch {
      root.classList.remove('theme-wipe')
    }
  }
  commit()
}

function emit(origin?: WipeOrigin) {
  applyTheme(origin)
  listeners.forEach((l) => l())
}

let bound = false

/** Call once at boot: applies the saved choice and starts following the system. */
export function initTheme() {
  applyTheme()
  if (bound) return
  bound = true
  const mq = query()
  mq?.addEventListener('change', () => {
    if (choice === 'system') emit()
  })
}

export function setTheme(next: ThemeChoice, origin?: WipeOrigin) {
  choice = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* private mode: the choice holds for this session */
  }
  emit(origin)
}

export const themeChoice = (): ThemeChoice => choice

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useTheme = (): { choice: ThemeChoice; theme: ResolvedTheme; setTheme: (t: ThemeChoice, origin?: WipeOrigin) => void } => {
  const value = useSyncExternalStore(subscribe, resolved, resolved)
  return { choice, theme: value, setTheme }
}
