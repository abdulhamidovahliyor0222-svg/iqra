/**
 * Shared iPhone lock-screen helpers for Iqra's HTML5 audio players.
 *
 * `navigator.audioSession.type = 'playback'` (Safari 17+) tells iOS the page is playing a real
 * media session, so the audio keeps going with the screen locked and the Silent switch on.
 * `LOCK_ARTWORK` is the single artwork shown on the lock screen and in Control Center.
 */

export const LOCK_ARTWORK = [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }]

/** Enable iOS playback audio session. Safe everywhere — browsers without it simply return false. */
export function enablePlaybackAudioSession(
  nav: unknown = typeof navigator !== 'undefined' ? navigator : undefined,
): boolean {
  try {
    if (nav && typeof nav === 'object' && 'audioSession' in nav) {
      const session = (nav as { audioSession?: { type?: string } }).audioSession
      if (session) {
        session.type = 'playback'
        return true
      }
    }
  } catch {
    /* older Safari or a locked-down webview */
  }
  return false
}

/** Register a Media Session action handler without throwing on browsers that lack that action. */
export function safeActionHandler(ms: any, action: string, handler: ((details?: any) => void) | null) {
  try {
    if (ms && typeof ms.setActionHandler === 'function') ms.setActionHandler(action, handler)
  } catch {
    /* unsupported action on this browser */
  }
}

/** Push the common lock-screen metadata shape: title, artist «Iqra», album and the app icon. */
export function setLockMetadata(ms: any, title: string, album: string) {
  try {
    if (!ms) return
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title,
        artist: 'Iqra',
        album,
        artwork: LOCK_ARTWORK,
      })
    }
  } catch {
    /* metadata is a progressive enhancement */
  }
}
