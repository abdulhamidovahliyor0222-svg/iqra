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
const THEME_COLOR: Record<ResolvedTheme, string> = { light: '#F5F5F7', dark: '#000000' }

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

export function applyTheme() {
  const theme = resolved()
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}

function emit() {
  applyTheme()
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

export function setTheme(next: ThemeChoice) {
  choice = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* private mode: the choice holds for this session */
  }
  emit()
}

export const themeChoice = (): ThemeChoice => choice

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useTheme = (): { choice: ThemeChoice; theme: ResolvedTheme; setTheme: (t: ThemeChoice) => void } => {
  const value = useSyncExternalStore(subscribe, resolved, resolved)
  return { choice, theme: value, setTheme }
}
