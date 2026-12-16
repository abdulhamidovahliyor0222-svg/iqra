/**
 * The device's own voice — the last resort, not the first choice.
 *
 * `speechSynthesis` is what v4 used for every word. On iPhone Safari it fails silently unless a voice
 * is installed, on a Mac without a Korean voice it reads Hangul as English, and in headless Chromium
 * there is no voice at all. So it is kept only as the fallback behind `/api/tts`.
 */

let cached: SpeechSynthesisVoice | null = null
let warmed = false
let endTimer: number | undefined

const isKo = (v: SpeechSynthesisVoice) => v.lang?.toLowerCase().startsWith('ko')

export const ttsSupported = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window

function pick(): SpeechSynthesisVoice | null {
  if (!ttsSupported()) return null
  const voices = window.speechSynthesis.getVoices()
  return voices.find((v) => isKo(v) && /female|yuna|sora|google/i.test(v.name)) ?? voices.find(isKo) ?? null
}

export function warmVoices() {
  if (!ttsSupported() || warmed) return
  warmed = true
  cached = pick()
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    cached = pick()
  })
}

export const hasKoreanVoice = (): boolean => {
  if (!ttsSupported()) return false
  return window.speechSynthesis.getVoices().some(isKo)
}

export interface SynthOpts {
  rate?: number
  onStart?: () => void
  onEnd?: () => void
  /** How long to wait for `onend` before calling it (some devices never fire it). */
  giveUpMs?: number
}

/** Speak with the device voice. Always calls `onEnd` exactly once, even when nothing is spoken. */
export function synthSpeak(text: string, opts: SynthOpts = {}) {
  const finish = () => {
    if (endTimer !== undefined) {
      window.clearTimeout(endTimer)
      endTimer = undefined
    }
    opts.onEnd?.()
  }
  if (!ttsSupported() || !text.trim()) {
    finish()
    return
  }
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ko-KR'
  u.rate = Math.min(2, Math.max(0.5, opts.rate ?? 1))
  u.pitch = 1
  const v = cached ?? pick()
  if (v) u.voice = v
  let started = false
  u.onstart = () => {
    started = true
    opts.onStart?.()
  }
  u.onend = finish
  u.onerror = finish
  // A device with no Korean voice fires nothing at all: the timer keeps the queue moving.
  const rate = u.rate || 1
  const estimate = Math.max(1800, Math.round((text.length * 95) / rate)) + 800
  endTimer = window.setTimeout(() => {
    if (!started) opts.onStart?.()
    finish()
  }, opts.giveUpMs ?? Math.min(20_000, estimate))
  try {
    synth.speak(u)
  } catch {
    finish()
  }
}

export function stopSynth() {
  if (endTimer !== undefined) {
    window.clearTimeout(endTimer)
    endTimer = undefined
  }
  if (ttsSupported()) window.speechSynthesis.cancel()
}
