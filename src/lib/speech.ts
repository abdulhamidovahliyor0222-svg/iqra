/** Korean TTS through the Web Speech API. Labelled «sintetik ovoz» wherever it plays. */

let cached: SpeechSynthesisVoice | null = null
let warmed = false

const isKo = (v: SpeechSynthesisVoice) => v.lang?.toLowerCase().startsWith('ko')

export const ttsSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window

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

export interface SpeakOpts {
  rate?: number
  onEnd?: () => void
  onStart?: () => void
}

export function speak(text: string, opts: SpeakOpts = {}) {
  if (!ttsSupported()) {
    opts.onEnd?.()
    return
  }
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ko-KR'
  u.rate = opts.rate ?? 1
  u.pitch = 1
  const v = cached ?? pick()
  if (v) u.voice = v
  const fallback = window.setTimeout(() => opts.onStart?.(), 120)
  u.onstart = () => {
    window.clearTimeout(fallback)
    opts.onStart?.()
  }
  u.onend = () => opts.onEnd?.()
  u.onerror = () => opts.onEnd?.()
  synth.speak(u)
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel()
}

export const hasKoreanVoice = (): boolean => {
  if (!ttsSupported()) return false
  return window.speechSynthesis.getVoices().some(isKo)
}
