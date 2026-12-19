/**
 * Screen-Off Audio for Video Studio — a 100% legal spoken lesson briefing.
 *
 * It never touches YouTube audio: every line is built from the lesson's own structured data
 * (title, key points, flashcards and their meanings) and voiced through Iqra's `/api/tts` MP3
 * endpoint in a single HTML5 `<audio>` element. With `navigator.audioSession.type = 'playback'`
 * and Media Session metadata + transport handlers, it keeps playing on an iPhone with the screen
 * locked and the Silent switch on.
 */
import { useSyncExternalStore } from 'react'
import { stopAudio, ttsUrl } from './audio'
import { chunkText } from './chunks'
import { currentLang } from './i18n'
import { audioStudio } from './audioStudio'
import { player } from './player'
import { studioPlayer, studioPlayerSnapshot, subscribeStudioPlayer } from './studioPlayer'
import {
  enablePlaybackAudioSession,
  safeActionHandler,
  setLockMetadata,
} from './mediaSession'
import type { StudioVideo } from '../data/videoStudio'

export type ScreenOffLang = 'uz' | 'en'

export type ScreenOffKind = 'title' | 'point' | 'ko' | 'meaning'

export interface ScreenOffSegment {
  /** text sent to /api/tts (≤ 200 characters) */
  text: string
  /** voice language for the TTS route */
  lang: 'ko' | 'uz' | 'en'
  kind: ScreenOffKind
}

export interface ScreenOffBriefing {
  videoId: string
  title: string
  album: string
  lang: ScreenOffLang
  segments: ScreenOffSegment[]
}

export interface ScreenOffState {
  briefing: ScreenOffBriefing | null
  videoId: string | null
  index: number
  playing: boolean
  loading: boolean
  progress: number
  error: string
  finished: boolean
}

const TTS_MAX = 180

/** Build the spoken briefing from the lesson's own title, points, cards and meanings. Pure. */
export function buildScreenOffBriefing(video: StudioVideo, lang: ScreenOffLang): ScreenOffBriefing {
  const title = lang === 'en' ? video.title_en : video.title_uz
  const segments: ScreenOffSegment[] = []
  const add = (text: string, ttsLang: 'ko' | 'uz' | 'en', kind: ScreenOffKind) => {
    const clean = (text || '').replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim()
    if (!clean) return
    for (const piece of chunkText(clean, TTS_MAX)) segments.push({ text: piece, lang: ttsLang, kind })
  }

  add(lang === 'en' ? `Video lesson: ${title}` : `Video dars: ${title}`, lang, 'title')

  const points = (lang === 'en' ? video.points_en : video.points_uz) ?? []
  for (const point of points) add(point, lang, 'point')

  for (const card of video.cards ?? []) {
    add(card.ko, 'ko', 'ko')
    const meaning = lang === 'en' ? card.en : card.uz
    if (meaning) add(meaning, lang, 'meaning')
  }

  return {
    videoId: video.id,
    title,
    album: lang === 'en' ? 'Iqra — Video Studio · Screen-off audio' : 'Iqra — Video Studio · Fon rejimida tinglash',
    lang,
    segments,
  }
}

/** Lock-screen metadata for the screen-off briefing. Pure, so unit tests can check it. */
export function screenOffMeta(briefing: ScreenOffBriefing, index: number) {
  const i = Math.min(Math.max(0, index), Math.max(0, briefing.segments.length - 1))
  const seg = briefing.segments[i]
  return {
    title: briefing.title,
    artist: 'Iqra',
    album: briefing.album,
    artwork: '/icons/icon-512.png',
    line: seg?.text ?? '',
    lang: briefing.lang,
  }
}

let state: ScreenOffState = {
  briefing: null,
  videoId: null,
  index: 0,
  playing: false,
  loading: false,
  progress: 0,
  error: '',
  finished: false,
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const set = (patch: Partial<ScreenOffState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const useScreenOffAudio = (): ScreenOffState =>
  useSyncExternalStore(subscribe, () => state, () => state)
export const screenOffSnapshot = (): ScreenOffState => state

let el: HTMLAudioElement | null = null
let wired = false
let playToken = 0

function audioEl(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  if (!el) el = new Audio()
  if (!wired) {
    wired = true
    el.preload = 'auto'
    el.addEventListener('ended', () => {
      const b = state.briefing
      if (!b || !state.playing) return
      if (state.index + 1 < b.segments.length) void loadAndPlay(state.index + 1)
      else {
        set({ playing: false, loading: false, progress: 1, finished: true })
        setPlaybackState('paused')
      }
    })
    el.addEventListener('timeupdate', () => {
      const d = el?.duration
      if (d && Number.isFinite(d) && d > 0) set({ progress: Math.min(1, (el!.currentTime || 0) / d) })
    })
    el.addEventListener('error', () => {
      if (!state.briefing) return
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

function mediaSession(): any {
  try {
    return typeof navigator !== 'undefined' ? (navigator as Navigator & { mediaSession?: any }).mediaSession : undefined
  } catch {
    return undefined
  }
}

function setPlaybackState(playing: 'playing' | 'paused' | 'none') {
  try {
    const ms = mediaSession()
    if (ms) ms.playbackState = playing
  } catch {
    /* browser without Media Session */
  }
}

function applyScreenOffMediaSession() {
  if (typeof navigator === 'undefined') return
  try {
    const ms = mediaSession()
    if (!ms) return
    const b = state.briefing
    if (!b) {
      ms.metadata = null
      ms.playbackState = 'none'
      return
    }
    const meta = screenOffMeta(b, state.index)
    setLockMetadata(ms, meta.title, meta.album)
    ms.playbackState = state.playing ? 'playing' : 'paused'
  } catch {
    /* metadata is a progressive enhancement */
  }
}

function bindScreenOffMediaSession() {
  if (typeof navigator === 'undefined') return
  try {
    const ms = mediaSession()
    if (!ms || typeof ms.setActionHandler !== 'function') return
    safeActionHandler(ms, 'play', () => screenOffAudio.play())
    safeActionHandler(ms, 'pause', () => screenOffAudio.pause())
    safeActionHandler(ms, 'previoustrack', () => screenOffAudio.prev())
    safeActionHandler(ms, 'nexttrack', () => screenOffAudio.next())
    safeActionHandler(ms, 'seekbackward', (details: any) => screenOffAudio.seekBy(-(Number(details?.seekOffset) || 10)))
    safeActionHandler(ms, 'seekforward', (details: any) => screenOffAudio.seekBy(Number(details?.seekOffset) || 10))
    safeActionHandler(ms, 'seekto', (details: any) => {
      if (details?.seekTime !== undefined) screenOffAudio.seekTo(Number(details.seekTime))
    })
    safeActionHandler(ms, 'stop', () => screenOffAudio.stop())
  } catch {
    /* older browser */
  }
}

async function loadAndPlay(index: number) {
  const b = state.briefing
  const a = audioEl()
  if (!b || !a) return
  const seg = b.segments[index]
  if (!seg) return
  const token = ++playToken
  enablePlaybackAudioSession()
  set({ index, loading: true, error: '', finished: false, progress: 0, playing: true })
  a.src = ttsUrl(seg.text, seg.lang)
  applyScreenOffMediaSession()
  try {
    await a.play()
    if (token === playToken) set({ loading: false })
  } catch (err) {
    if (token !== playToken) return
    const name = (err as DOMException)?.name
    set({
      loading: false,
      playing: false,
      error:
        name === 'NotAllowedError'
          ? 'Brauzer avtomatik ijozat bermadi — «Fon rejimida tinglash» tugmasini yana bir marta bosing.'
          : 'Audio boshlanmadi — internetni tekshiring.',
    })
    setPlaybackState('paused')
  }
}

export const screenOffAudio = {
  /** Build and start the legal spoken briefing for this video lesson. */
  start(video: StudioVideo, lang: ScreenOffLang = currentLang() === 'en' ? 'en' : 'uz') {
    const briefing = buildScreenOffBriefing(video, lang)
    if (briefing.segments.length === 0) return
    // One voice at a time: stop word TTS, Audio Studio, the daily queue and the YouTube player.
    stopAudio()
    try {
      audioStudio.close()
    } catch {
      /* nothing playing */
    }
    try {
      player.close()
    } catch {
      /* nothing playing */
    }
    try {
      studioPlayer.setPlaying(false)
    } catch {
      /* no video open */
    }
    enablePlaybackAudioSession()
    bindScreenOffMediaSession()
    set({
      briefing,
      videoId: video.id,
      index: 0,
      playing: true,
      loading: true,
      progress: 0,
      error: '',
      finished: false,
    })
    applyScreenOffMediaSession()
    void loadAndPlay(0)
  },

  play() {
    const b = state.briefing
    if (!b) return
    const a = audioEl()
    if (!a) return
    enablePlaybackAudioSession()
    bindScreenOffMediaSession()
    if (!a.src || state.finished) {
      void loadAndPlay(state.finished ? 0 : state.index)
      return
    }
    set({ playing: true, error: '' })
    applyScreenOffMediaSession()
    a.play()
      .then(() => set({ playing: true }))
      .catch(() => {
        set({ playing: false, error: 'Brauzer ijozat bermadi — tugmani yana bosing.' })
        setPlaybackState('paused')
      })
  },

  pause() {
    playToken += 1
    const a = audioEl()
    if (a) a.pause()
    set({ playing: false, loading: false })
    setPlaybackState('paused')
  },

  toggle() {
    if (state.playing) screenOffAudio.pause()
    else screenOffAudio.play()
  },

  next() {
    const b = state.briefing
    if (!b) return
    void loadAndPlay((state.index + 1) % b.segments.length)
  },

  prev() {
    const b = state.briefing
    if (!b) return
    void loadAndPlay((state.index - 1 + b.segments.length) % b.segments.length)
  },

  /** Nudge within the current clip; at the edges move to the previous/next line. */
  seekBy(seconds: number) {
    const b = state.briefing
    const a = audioEl()
    if (!b || !a) return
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
      if (state.index + 1 < b.segments.length) void loadAndPlay(state.index + 1)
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
      set({ progress: d ? Math.min(1, t / d) : 0 })
    } catch {
      /* not seekable yet */
    }
  },

  seekTo(seconds: number) {
    const a = audioEl()
    if (!a) return
    const d = Number.isFinite(a.duration) ? a.duration : 0
    const t = d ? Math.min(Math.max(0, seconds), d) : Math.max(0, seconds)
    try {
      a.currentTime = t
      set({ progress: d ? Math.min(1, t / d) : 0 })
    } catch {
      /* not seekable yet */
    }
  },

  /** Stop and clear the screen-off briefing. */
  stop() {
    const wasActive = Boolean(state.briefing)
    playToken += 1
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
    set({ briefing: null, videoId: null, index: 0, playing: false, loading: false, progress: 0, error: '', finished: false })
    if (wasActive) {
      try {
        const ms = mediaSession()
        if (ms) {
          ms.metadata = null
          ms.playbackState = 'none'
        }
      } catch {
        /* ignore */
      }
    }
  },
}

// A YouTube lesson starting (from Bugun, Materiallar or the mini bar) takes the speaker back:
// pause the screen-off briefing so two audios never play at once.
if (typeof window !== 'undefined') {
  let lastVideoPlaying = false
  subscribeStudioPlayer(() => {
    const p = studioPlayerSnapshot()
    const playing = Boolean(p.video && p.playing)
    if (playing && !lastVideoPlaying && state.briefing && state.playing) screenOffAudio.pause()
    lastVideoPlaying = playing
  })
}
