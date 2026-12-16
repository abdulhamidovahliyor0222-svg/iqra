import { useSyncExternalStore } from 'react'
import { hasKoreanVoice, speak, stopSpeaking } from './speech'
import { cloudAvailable } from './api'
import { getState } from './store'

/**
 * The hands-free audio playlist behind the docked mini-player.
 *
 * One queue at a time: the daily SRS cards (word + its example sentence) and the
 * day's dialogue lines, read by Korean TTS and advanced automatically. It keeps
 * running across tabs because it lives outside React; the bar above the tab bar
 * only renders its state.
 *
 * If the device has no Korean voice, the queue still advances on a reading timer
 * and the bar says so — it never pretends to speak.
 */

export type TrackKind = 'soz' | 'suhbat'

export interface Track {
  id: string
  /** Korean line shown (and spoken) */
  title: string
  /** Uzbek meaning under it */
  sub: string
  /** what the voice reads */
  text: string
  kind: TrackKind
}

interface PlayerState {
  tracks: Track[]
  index: number
  playing: boolean
  rate: number
  visible: boolean
  noVoice: boolean
}

/** The three speeds Settings offers, in cycle order. */
const RATES = [0.8, 1, 1.2]

let state: PlayerState = {
  tracks: [],
  index: 0,
  playing: false,
  rate: 1,
  visible: false,
  noVoice: false,
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const set = (patch: Partial<PlayerState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const usePlayer = (): PlayerState => useSyncExternalStore(subscribe, () => state, () => state)

let timer: number | undefined

function clearTimer() {
  if (timer !== undefined) {
    window.clearTimeout(timer)
    timer = undefined
  }
}

/** A reading-time estimate, so the queue advances even when the voice never fires onend. */
const estimateMs = (text: string, rate: number) => Math.max(2400, Math.round((text.length * 88) / rate)) + 900

function scheduleAdvance(text: string) {
  clearTimer()
  timer = window.setTimeout(() => {
    if (state.playing) advance(1)
  }, estimateMs(text, state.rate))
}

function playCurrent() {
  const track = state.tracks[state.index]
  if (!track) return
  stopSpeaking()
  clearTimer()
  set({ playing: true, visible: true })
  const startedAt = Date.now()
  speak(track.text, {
    rate: state.rate,
    onEnd: () => {
      // Some devices fire `error` the moment an utterance starts (no Korean
      // voice, muted tab). Treating that as "finished" would race through the
      // whole queue in a second, so only a real end advances here — the
      // reading timer below covers the rest.
      if (!state.playing || Date.now() - startedAt < 1200) return
      advance(1)
    },
  })
  scheduleAdvance(track.text)
}

function advance(delta: number) {
  if (state.tracks.length === 0) return
  const next = (state.index + delta + state.tracks.length) % state.tracks.length
  set({ index: next })
  playCurrent()
}

export const player = {
  /** Start (or replace) the queue from a section of the app. */
  open(tracks: Track[], startAt = 0) {
    if (tracks.length === 0) return
    set({
      tracks,
      index: Math.min(Math.max(0, startAt), tracks.length - 1),
      visible: true,
      // Server audio needs no voice; only a fully offline app depends on the device's own.
      noVoice: !cloudAvailable && !hasKoreanVoice(),
      rate: getState().audioRate,
    })
    playCurrent()
  },

  toggle() {
    if (state.playing) {
      stopSpeaking()
      clearTimer()
      set({ playing: false })
    } else {
      playCurrent()
    }
  },

  next() {
    advance(1)
  },

  prev() {
    advance(-1)
  },

  /** 0.8× → 1× → 1.2× → 0.8× */
  cycleRate() {
    const i = RATES.indexOf(state.rate)
    const rate = RATES[(i + 1) % RATES.length]
    set({ rate })
    if (state.playing) playCurrent()
  },

  setRate(rate: number) {
    if (!RATES.includes(rate)) return
    set({ rate })
    if (state.playing) playCurrent()
  },

  close() {
    stopSpeaking()
    clearTimer()
    set({ playing: false, visible: false })
  },

  /** Stop without hiding the bar (used when a modal takes over the screen). */
  pause() {
    if (!state.playing) return
    stopSpeaking()
    clearTimer()
    set({ playing: false })
  },
}

export const RATE_STEPS = RATES

/** Read a percentage of the queue, for the bar's hairline. */
export const progressOf = (s: PlayerState) =>
  s.tracks.length === 0 ? 0 : Math.round(((s.index + 1) / s.tracks.length) * 100)
