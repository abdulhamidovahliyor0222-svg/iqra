/**
 * Audio for every Korean word, sentence and dialogue line.
 *
 * The audio is a real MP3 from the app's own Worker (`GET /api/tts`), played through an
 * `HTMLAudioElement` so it works where `speechSynthesis` does not: iPhone Safari, a Mac without a
 * Korean voice, and headless Chromium. The device voice is used only when the network or the route
 * fails, and the bar says which one is speaking instead of playing silently.
 */
import { useSyncExternalStore } from 'react'
import { API_BASE } from './api'
import { hasKoreanVoice, stopSynth, synthSpeak } from './device-voice'
import { chunkText } from './chunks'

export type AudioStatus = 'idle' | 'loading' | 'playing' | 'device' | 'blocked' | 'error'
export type AudioSource = 'server' | 'device'

export interface AudioSnapshot {
  status: AudioStatus
  /** what is being spoken, for the caption */
  text: string
  source: AudioSource | null
  /** the last failure, in Uzbek, when the audio could not start at all */
  message: string
  
}

let snapshot: AudioSnapshot = { status: 'idle', text: '', source: null, message: '' }
const listeners = new Set<() => void>()
const set = (patch: Partial<AudioSnapshot>) => {
  snapshot = { ...snapshot, ...patch }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useAudio = (): AudioSnapshot => useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
export const audioSnapshot = (): AudioSnapshot => snapshot

/* ── text → chunks ───────────────────────────────────────────────────────── */

export { chunkText, MAX_CHUNK } from './chunks'

export function ttsUrl(text: string, lang = 'ko'): string {
  return `${API_BASE}/api/tts?text=${encodeURIComponent(text)}&lang=${lang}`
}

/* ── playback ────────────────────────────────────────────────────────────── */

let token = 0
let current: HTMLAudioElement | null = null

function stopCurrent() {
  stopSynth()
  if (current) {
    try {
      current.pause()
      current.src = ''
    } catch {
      /* already gone */
    }
    current = null
  }
}

export function stopAudio() {
  token += 1
  stopCurrent()
  set({ status: 'idle', text: '', source: null, message: '' })
}

export interface PlayOpts {
  rate?: number
  lang?: string
  onStart?: () => void
  onEnd?: () => void
}

type OneResult = 'played' | 'blocked' | 'failed'

function playOne(url: string, rate: number, myToken: number): Promise<OneResult> {
  return new Promise((resolve) => {
    const audio = new Audio()
    current = audio
    audio.preload = 'auto'
    audio.src = url
    try {
      audio.playbackRate = Math.min(2, Math.max(0.5, rate))
      ;(audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true
    } catch {
      /* playbackRate unsupported: play at 1× */
    }
    let settled = false
    const done = (r: OneResult) => {
      if (settled) return
      settled = true
      audio.onended = null
      audio.onerror = null
      resolve(r)
    }
    audio.onended = () => done('played')
    audio.onerror = () => done('failed')
    audio.play().catch((err: DOMException) => {
      done(err?.name === 'NotAllowedError' ? 'blocked' : 'failed')
    })
    // Safety net: a stalled download must not hang the caller forever.
    window.setTimeout(() => {
      if (myToken !== token) return done('failed')
      if (!settled && audio.readyState === 0) done('failed')
    }, 12_000)
  })
}

/**
 * Speak Korean text. Returns how it was spoken, or `'blocked'` when the browser refused to start
 * audio without a tap, so the caller can show the right line.
 */
export async function playKo(text: string, opts: PlayOpts = {}): Promise<'audio' | 'device' | 'blocked' | 'empty'> {
  const chunks = chunkText(text)
  if (chunks.length === 0) return 'empty'
  token += 1
  const myToken = token
  stopCurrent()

  const rate = opts.rate ?? 1
  opts.onStart?.()

  if (!API_BASE) {
    set({ status: 'device', text, source: 'device', message: 'Server audio sozlanmagan — qurilma ovozi.' })
    synthSpeak(text, { rate, onEnd: opts.onEnd })
    return 'device'
  }

  set({ status: 'loading', text, source: null, message: '' })
  let played = 0
  for (const chunk of chunks) {
    if (myToken !== token) return 'audio'
    const result = await playOne(ttsUrl(chunk, opts.lang ?? 'ko'), rate, myToken)
    if (myToken !== token) return 'audio'
    if (result === 'played') {
      played += 1
      set({ status: 'playing', source: 'server', text })
      continue
    }
    if (result === 'blocked' && played === 0) {
      // Autoplay policy: nothing was heard, and the device voice would be blocked too.
      set({
        status: 'blocked',
        source: null,
        message: 'Ovozni boshlash uchun karnay tugmasini yana bosing.',
      })
      opts.onEnd?.()
      return 'blocked'
    }
    if (result === 'failed') {
      if (played === 0) {
        // Server audio is unreachable: fall back to the device voice for the whole text and say so.
        set({
          status: 'device',
          source: 'device',
          message: hasKoreanVoice()
            ? 'Server ovozi javob bermadi — qurilma ovozi.'
            : 'Server ovozi javob bermadi, qurilmada koreys ovozi yo‘q.',
        })
        synthSpeak(text, { rate, onEnd: opts.onEnd })
        return 'device'
      }
      break
    }
  }
  set({ status: 'idle', source: null, text: '' })
  opts.onEnd?.()
  return 'audio'
}

/** Warm the first chunk so the tap plays instantly (best effort, ignored on failure). */
export function preloadKo(text: string) {
  if (!API_BASE) return
  const first = chunkText(text)[0]
  if (!first) return
  try {
    const a = new Audio()
    a.preload = 'auto'
    a.src = ttsUrl(first)
  } catch {
    /* a blocked preload costs nothing */
  }
}
