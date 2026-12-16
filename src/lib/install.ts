import { useSyncExternalStore } from 'react'

/**
 * PWA install state for Iqra — one shared store so the Landing page and Settings see the same
 * `beforeinstallprompt` event. The listeners attach at module load, before the first `prompt()`
 * can fire, so the 1-tap install is never missed on Android Chrome, Windows Edge/Chrome or macOS
 * Chrome. On iOS Safari and macOS Safari (where the prompt does not exist) the platform is
 * detected so the modal can show the exact system steps instead.
 */

export type InstallPlatform = 'ios' | 'ipad' | 'android' | 'mac-safari' | 'desktop-chromium' | 'windows' | 'other'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export interface InstallState {
  /** A captured `beforeinstallprompt` is waiting — one tap opens the browser's install dialog. */
  canPrompt: boolean
  /** `appinstalled` fired in this session. */
  installed: boolean
  /** The app is already running as an installed app (home screen / dock). */
  standalone: boolean
  platform: InstallPlatform
}

let deferred: BeforeInstallPromptEvent | null = null
let installedFlag = false
const listeners = new Set<() => void>()

const isBrowser = typeof window !== 'undefined'

function detectPlatform(): InstallPlatform {
  if (!isBrowser) return 'other'
  const ua = navigator.userAgent || ''
  const iPadOS = /Macintosh/i.test(ua) && (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints > 1
  if (/iPad/i.test(ua) || iPadOS) return 'ipad'
  if (/iPhone|iPod/i.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Macintosh/i.test(ua)) {
    const safari = /Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|CriOS|FxiOS/i.test(ua)
    return safari ? 'mac-safari' : 'desktop-chromium'
  }
  if (/Windows/i.test(ua)) return 'windows'
  return 'other'
}

function detectStandalone(): boolean {
  if (!isBrowser) return false
  try {
    const modes = ['standalone', 'minimal-ui', 'window-controls-overlay', 'fullscreen']
    return (
      modes.some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches) ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    )
  } catch {
    return false
  }
}

let cached: InstallState | null = null

function snapshot(): InstallState {
  if (!cached) {
    cached = {
      canPrompt: Boolean(deferred),
      installed: installedFlag,
      standalone: detectStandalone(),
      platform: detectPlatform(),
    }
  }
  return cached
}

function emit() {
  cached = null
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

if (isBrowser) {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep the event: Chrome/Edge only allow prompt() later, from a user gesture.
    event.preventDefault()
    deferred = event as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installedFlag = true
    emit()
  })
  try {
    window.matchMedia('(display-mode: standalone)').addEventListener?.('change', emit)
  } catch {
    /* older WebKit: the initial read is enough */
  }
}

/** Opens the browser's own install dialog when the platform gave us a prompt. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable'
  const ev = deferred
  try {
    await ev.prompt()
    const choice = await ev.userChoice
    if (choice.outcome === 'accepted') {
      deferred = null
      emit()
    }
    return choice.outcome
  } catch {
    return 'unavailable'
  }
}

export const useInstall = (): InstallState => useSyncExternalStore(subscribe, snapshot, snapshot)

/** Human label for a platform, used on the badges and inside the modal. */
export function platformLabel(platform: InstallPlatform): string {
  switch (platform) {
    case 'ios':
      return 'iPhone (Safari)'
    case 'ipad':
      return 'iPad (Safari)'
    case 'android':
      return 'Android (Chrome)'
    case 'mac-safari':
      return 'Mac (Safari)'
    case 'desktop-chromium':
      return 'Kompyuter (Chrome / Edge)'
    case 'windows':
      return 'Windows (Edge / Chrome)'
    default:
      return 'Brauzer'
  }
}
