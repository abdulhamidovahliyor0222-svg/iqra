/**
 * The one function the app calls to make Korean audible.
 *
 * `speak()` is a thin wrapper over `playKo` so every existing call site (word cards, grammar drills,
 * dialogue, the mini-player, the oral model answers) now plays a real MP3 instead of hoping the
 * device has a Korean voice. The API is unchanged: `speak(text, { rate, onStart, onEnd })`.
 */
import { playKo, preloadKo, stopAudio } from './audio'
import { hasKoreanVoice, ttsSupported, warmVoices } from './device-voice'

export { hasKoreanVoice, ttsSupported, warmVoices }

export interface SpeakOpts {
  rate?: number
  onEnd?: () => void
  onStart?: () => void
}

export function speak(text: string, opts: SpeakOpts = {}) {
  void playKo(text, { rate: opts.rate ?? 1, onStart: opts.onStart, onEnd: opts.onEnd })
}

/** Warm the audio for a card about to be shown. */
export const prefetch = preloadKo

export function stopSpeaking() {
  stopAudio()
}
