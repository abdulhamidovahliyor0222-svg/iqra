import { useSyncExternalStore } from 'react'
import type { StudioTrack, StudioVideo } from '../data/videoStudio'

/**
 * The Video Studio's player state, held outside React so the player element can live at the top of the
 * app and never be unmounted by a tab change.
 *
 * `mini` is the difference between the two shapes the same player takes: a large card pinned over the
 * Video Studio content, and the small bar at the bottom of any other tab. Because it is one element
 * whose class names change — never a new iframe — the lesson keeps playing through the switch.
 */
export interface StudioPlayerState {
  video: StudioVideo | null
  /** docked as the small bar instead of the full card */
  mini: boolean
  /** what the learner asked for; YouTube is told to match */
  playing: boolean
  /** true while the Video Studio screen itself is on top */
  open: boolean
  /** which track's list the Video Studio screen is showing, or null when it is closed */
  screen: StudioTrack | null
}

let state: StudioPlayerState = { video: null, mini: false, playing: false, open: false, screen: null }
const listeners = new Set<() => void>()

const commit = (next: StudioPlayerState) => {
  state = next
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useStudioPlayer = (): StudioPlayerState =>
  useSyncExternalStore(subscribe, () => state, () => state)
export const studioPlayerSnapshot = (): StudioPlayerState => state
export const subscribeStudioPlayer = subscribe

const applyMediaSession = (video: StudioVideo | null, playing: boolean) => {
  try {
    const ms = (navigator as Navigator & { mediaSession?: MediaSession }).mediaSession
    if (!ms) return
    if (!video) {
      ms.metadata = null
      ms.playbackState = 'none'
      return
    }
    ms.metadata = new MediaMetadata({
      title: video.title_en || video.title_uz,
      artist: 'Iqra Video Studio',
      album: video.author,
      artwork: [{ src: `https://i.ytimg.com/vi/${video.yt}/hqdefault.jpg`, sizes: '480x360', type: 'image/jpeg' }],
    })
    ms.playbackState = playing ? 'playing' : 'paused'
  } catch {
    /* a browser without the Media Session API simply shows nothing */
  }
}

export const studioPlayer = {
  /** A lesson was opened: the full card appears over the Video Studio content. */
  open(video: StudioVideo) {
    commit({ ...state, video, mini: false, playing: true, open: true, screen: video.track })
    applyMediaSession(video, true)
  },

  /** Show the Video Studio screen itself (from Materiallar, or by expanding the dock). */
  openScreen(track: StudioTrack) {
    const open = Boolean(state.video)
    commit({ ...state, screen: track, open, mini: open ? false : state.mini })
  },

  closeScreen() {
    commit({ ...state, screen: null, open: false })
  },

  /** The learner left the Video Studio screen: the same video docks to the bottom bar. */
  minimize() {
    if (!state.video) return
    commit({ ...state, mini: true, open: false })
  },

  /** Back into the Video Studio, on the same video. */
  expand() {
    if (!state.video) return
    commit({ ...state, mini: false, open: true, screen: state.video.track })
  },

  close() {
    commit({ ...state, video: null, mini: false, playing: false, open: false })
    applyMediaSession(null, false)
  },

  toggle() {
    const playing = !state.playing
    commit({ ...state, playing })
    applyMediaSession(state.video, playing)
  },

  setPlaying(playing: boolean) {
    if (state.playing === playing) return
    commit({ ...state, playing })
    applyMediaSession(state.video, playing)
  },

  /** Media Session buttons (lock screen, headphones) go through the same path as the UI. */
  bindMediaSession() {
    try {
      const ms = (navigator as Navigator & { mediaSession?: MediaSession }).mediaSession
      if (!ms) return
      ms.setActionHandler('play', () => studioPlayer.setPlaying(true))
      ms.setActionHandler('pause', () => studioPlayer.setPlaying(false))
      ms.setActionHandler('stop', () => studioPlayer.close())
    } catch {
      /* handlers are a nice-to-have */
    }
  },
}
