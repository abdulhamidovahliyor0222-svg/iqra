/**
 * Ovozli dars / Audio Studio player — one HTMLAudioElement that lives outside React.
 *
 * Every segment is a real MP3 from Iqra's own Worker (`/api/tts?lang=ko`). The element plays
 * segment after segment, and `navigator.mediaSession` carries the lesson title, artwork and
 * Play / Pause / Prev / Next handlers, so on a phone the audio keeps going with the screen
 * locked and the lockscreen shows the controls. Because the element is a module singleton, a
 * tab switch (or the docked mini-player) never unmounts it and never stops the lesson.
 */
import { useSyncExternalStore } from 'react'
import { API_BASE } from './api'
import { stopAudio, ttsUrl } from './audio'
import { player } from './player'
import { currentLang } from './i18n'
import { enablePlaybackAudioSession, safeActionHandler, setLockMetadata } from './mediaSession'
import type { AudioLesson } from '../data/audioLessons'

export interface AudioStudioState {
  lesson: AudioLesson | null
  index: number
  playing: boolean
  loading: boolean
  visible: boolean
  /** 0..1 within the current segment */
  progress: number
  rate: number
  error: string
  /** true once the last segment finished */
  finished: boolean
}

export const AUDIO_RATES = [0.85, 1, 1.15] as const

let state: AudioStudioState = {
  lesson: null,
  index: 0,
  playing: false,
  loading: false,
  visible: false,
  progress: 0,
  rate: 1,
  error: '',
  finished: false,
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const set = (patch: Partial<AudioStudioState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const useAudioStudio = (): AudioStudioState =>
  useSyncExternalStore(subscribe, () => state, () => state)
export const audioStudioSnapshot = (): AudioStudioState => state

let el: HTMLAudioElement | null = null
let wired = false

function audioEl(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  if (!el) el = new Audio()
  if (!wired) {
    wired = true
    el.preload = 'auto'
    el.addEventListener('ended', () => {
      if (!state.lesson || !state.playing) return
      if (state.index + 1 < state.lesson.segments.length) {
        void loadAndPlay(state.index + 1)
      } else {
        set({ playing: false, loading: false, progress: 1, finished: true })
        setMediaPlayback('paused')
      }
    })
    el.addEventListener('timeupdate', () => {
      const d = el?.duration
      if (d && Number.isFinite(d) && d > 0) set({ progress: Math.min(1, (el!.currentTime || 0) / d) })
    })
    el.addEventListener('error', () => {
      if (!state.lesson) return
      set({ playing: false, loading: false, error: 'Audio yuklanmadi — internetni tekshirib, qayta urinib ko‘ring.' })
    })
    el.addEventListener('loadedmetadata', () => set({ loading: false }))
    el.addEventListener('play', () => set({ playing: true }))
    el.addEventListener('pause', () => {
      if (state.playing && !el?.ended) set({ playing: false })
    })
  }
  return el
}

/** Media Session metadata helper — exported so the unit test can check the lockscreen text. */
export function audioStudioMeta(lesson: AudioLesson, index: number, lang: 'uz' | 'en' = 'uz') {
  const seg = lesson.segments[Math.min(index, lesson.segments.length - 1)]
  return {
    title: lang === 'en' ? lesson.title_en : lesson.title_uz,
    artist: lang === 'en' ? `Iqra · Audio lesson ${index + 1}/${lesson.segments.length}` : `Iqra · Ovozli dars ${index + 1}/${lesson.segments.length}`,
    album: lang === 'en' ? 'Iqra Audio Studio' : 'Iqra — Ovozli dars',
    line: seg ? seg.ko : '',
  }
}

function setMediaPlayback(playing: 'playing' | 'paused' | 'none') {
  try {
    const ms = typeof navigator !== 'undefined' ? (navigator as Navigator & { mediaSession?: any }).mediaSession : undefined
    if (ms) ms.playbackState = playing
  } catch {
    /* browser without Media Session */
  }
}

function applyMediaSession() {
  if (typeof navigator === 'undefined') return
  try {
    const ms = (navigator as Navigator & { mediaSession?: any }).mediaSession
    if (!ms) return
    const lesson = state.lesson
    if (!lesson) {
      ms.metadata = null
      ms.playbackState = 'none'
      return
    }
    const lang = currentLang() === 'en' ? 'en' : 'uz'
    const meta = audioStudioMeta(lesson, state.index, lang)
    setLockMetadata(ms, meta.title, meta.album)
    ms.playbackState = state.playing ? 'playing' : 'paused'
  } catch {
    /* metadata is a progressive enhancement */
  }
}

function bindMediaSession() {
  if (typeof navigator === 'undefined') return
  try {
    const ms = (navigator as Navigator & { mediaSession?: any }).mediaSession
    if (!ms || typeof ms.setActionHandler !== 'function') return
    safeActionHandler(ms, 'play', () => audioStudio.play())
    safeActionHandler(ms, 'pause', () => audioStudio.pause())
    safeActionHandler(ms, 'previoustrack', () => audioStudio.prev())
    safeActionHandler(ms, 'nexttrack', () => audioStudio.next())
    safeActionHandler(ms, 'seekbackward', (details: any) => {
      const a = audioEl()
      if (a) nudgeAudio(a, -(Number(details?.seekOffset) || 10))
    })
    safeActionHandler(ms, 'seekforward', (details: any) => {
      const a = audioEl()
      if (a) nudgeAudio(a, Number(details?.seekOffset) || 10)
    })
    safeActionHandler(ms, 'stop', () => audioStudio.close())
    safeActionHandler(ms, 'seekto', (details: any) => {
      if (details?.seekTime !== undefined) {
        const a = audioEl()
        if (a) {
          try {
            a.currentTime = details.seekTime
          } catch {
            /* not seekable yet */
          }
        }
      }
    })
  } catch {
    /* older browser */
  }
}

/** ±seconds inside the current segment; at the edges move to the previous / next line. */
function nudgeAudio(a: HTMLAudioElement, seconds: number) {
  const lesson = state.lesson
  if (!lesson) return
  const d = Number.isFinite(a.duration) ? a.duration : 0
  const t = (a.currentTime || 0) + seconds
  if (t < 0) {
    if (state.index > 0) void loadAndPlay(state.index - 1)
    else {
      try {
        a.currentTime = 0
      } catch {
        /* not seekable yet */
      }
    }
    return
  }
  if (d && t >= d - 0.15) {
    if (state.index + 1 < lesson.segments.length) void loadAndPlay(state.index + 1)
    else {
      try {
        a.currentTime = Math.max(0, d - 0.05)
      } catch {
        /* not seekable yet */
      }
    }
    return
  }
  try {
    a.currentTime = t
  } catch {
    /* not seekable yet */
  }
}

async function loadAndPlay(index: number) {
  const lesson = state.lesson
  const a = audioEl()
  if (!lesson || !a) return
  const seg = lesson.segments[index]
  if (!seg) return
  const url = `${ttsUrl(seg.ko, 'ko')}${API_BASE ? '' : ''}`
  set({ index, loading: true, error: '', finished: false, progress: 0, playing: true })
  try {
    a.playbackRate = state.rate
    ;(a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true
  } catch {
    /* playbackRate unsupported */
  }
  a.src = url
  applyMediaSession()
  enablePlaybackAudioSession()
  try {
    await a.play()
    set({ loading: false })
  } catch (err) {
    const name = (err as DOMException)?.name
    set({
      loading: false,
      playing: false,
      error:
        name === 'NotAllowedError'
          ? 'Brauzer avtomatik ijozat bermadi — «Tinglash» tugmasini yana bir marta bosing.'
          : 'Audio boshlanmadi — internetni tekshiring.',
    })
  }
}

export const audioStudio = {
  /** Open a lesson and start it from the first (or given) segment. */
  open(lesson: AudioLesson, startAt = 0) {
    stopAudio()
    try {
      player.close()
    } catch {
      /* nothing playing */
    }
    bindMediaSession()
    const idx = Math.min(Math.max(0, startAt), lesson.segments.length - 1)
    set({ lesson, index: idx, visible: true, error: '', finished: false })
    void loadAndPlay(idx)
  },

  /** Play from the current segment (used by lockscreen play and after a pause). */
  play() {
    const lesson = state.lesson
    if (!lesson) return
    const a = audioEl()
    if (!a) return
    if (!a.src || state.finished) {
      void loadAndPlay(state.finished ? 0 : state.index)
      return
    }
    a.playbackRate = state.rate
    enablePlaybackAudioSession()
    a.play()
      .then(() => {
        set({ playing: true })
        applyMediaSession()
      })
      .catch(() => set({ playing: false, error: 'Brauzer ijozat bermadi — «Tinglash» tugmasini bosing.' }))
  },

  pause() {
    const a = audioEl()
    if (a) a.pause()
    set({ playing: false })
    setMediaPlayback('paused')
  },

  toggle() {
    if (state.playing) audioStudio.pause()
    else audioStudio.play()
  },

  next() {
    if (!state.lesson) return
    const idx = (state.index + 1) % state.lesson.segments.length
    void loadAndPlay(idx)
  },

  prev() {
    if (!state.lesson) return
    const idx = (state.index - 1 + state.lesson.segments.length) % state.lesson.segments.length
    void loadAndPlay(idx)
  },

  /** Jump to a transcript line; keeps playing if the lesson was playing. */
  seek(index: number) {
    if (!state.lesson) return
    const wasPlaying = state.playing
    if (wasPlaying) void loadAndPlay(index)
    else {
      set({ index, progress: 0, finished: false })
      applyMediaSession()
    }
  },

  cycleRate() {
    const i = AUDIO_RATES.indexOf(state.rate as (typeof AUDIO_RATES)[number])
    const rate = AUDIO_RATES[(i + 1) % AUDIO_RATES.length]
    set({ rate })
    const a = audioEl()
    if (a) {
      try {
        a.playbackRate = rate
      } catch {
        /* ignore */
      }
    }
  },

  /** Hide the studio and stop playback. */
  close() {
    const a = audioEl()
    if (a) {
      try {
        a.pause()
        a.removeAttribute('src')
        a.load()
      } catch {
        /* already gone */
      }
    }
    set({ lesson: null, visible: false, playing: false, loading: false, progress: 0, finished: false, error: '' })
    try {
      const ms = typeof navigator !== 'undefined' ? (navigator as Navigator & { mediaSession?: any }).mediaSession : undefined
      if (ms) {
        ms.metadata = null
        ms.playbackState = 'none'
      }
    } catch {
      /* ignore */
    }
  },

  /** Leave the screen but keep the audio playing in the docked mini-player. */
  minimize() {
    set({ visible: false })
  },

  /** Bring the full Audio Studio screen back. */
  expand() {
    set({ visible: true })
  },
}

export const audioStudioProgress = (s: AudioStudioState): number => {
  if (!s.lesson) return 0
  const total = s.lesson.segments.length
  const within = s.playing || s.progress > 0 ? s.progress : 0
  return Math.round(((s.index + within) / total) * 100)
}
