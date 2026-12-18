/**
 * Tap-any-word lookup dictionary for Korean lesson sentences.
 *
 * Built from Iqra's own word deck (WORDS), the Audio Studio flashcards and the Life-in-Korea
 * micro-track phrases. A tapped word is matched exactly, then by a short stem/substring match
 * (so 공부해요 finds 공부하다), and finally as a word inside a known phrase.
 */
import { WORDS } from '../data/vocab'
import { AUDIO_LESSONS } from '../data/audioLessons'
import { MICRO_TRACKS } from '../data/microTracks'
import { translateText } from './i18n'

export interface WordInfo {
  ko: string
  uz: string
  en: string
  ro?: string
}

export const stripKo = (raw: string): string => raw.replace(/[^가-힣]/g, '')

const EXACT = new Map<string, WordInfo>()
const PHRASES: { ko: string; uz: string; en: string }[] = []

function addWord(ko: string, uz: string, en: string, ro?: string) {
  const key = stripKo(ko)
  if (!key || EXACT.has(key)) return
  EXACT.set(key, { ko, uz, en: en || translateText(uz) || uz, ro })
}

for (const w of WORDS) addWord(w.ko, w.uz, translateText(w.uz) ?? '', w.ro)
for (const l of AUDIO_LESSONS) {
  for (const c of l.flashcards) addWord(c.ko, c.uz, c.en, c.rom)
  for (const s of l.segments) {
    const ko = stripKo(s.ko)
    if (ko) PHRASES.push({ ko: s.ko, uz: s.uz, en: s.en })
  }
}
for (const m of MICRO_TRACKS) {
  for (const p of m.phrases) PHRASES.push({ ko: p.ko, uz: p.uz, en: p.en })
  for (const x of m.exchange) PHRASES.push({ ko: x.ko, uz: x.uz, en: x.en })
}

export const DICT_SIZE = EXACT.size

/** Look one Korean word up: exact → stem/substring → null. */
export function lookupKo(raw: string): WordInfo | null {
  const word = stripKo(raw)
  if (!word) return null
  const exact = EXACT.get(word)
  if (exact) return exact
  if (word.length >= 2) {
    // A conjugated form (버려요, 공부해요) shares its stem with a dictionary entry (버리다).
    const ENDING = /(요|다|고|서|는|은|을|어|아|여|지|면|게|겠|습|라|자|네|죠|함|임)$/
    const lookingLikeVerb = ENDING.test(word)
    let best: WordInfo | null = null
    let bestLen = 0
    for (const [key, info] of EXACT) {
      if (key.length < 2) continue
      const stem = key.replace(/(하다|되다|이다|다)$/u, '')
      if (stem.length >= 2 && word.startsWith(stem) && stem.length > bestLen) {
        best = info
        bestLen = stem.length
      }
      // Vowel-harmony endings change the last stem syllable (버리다 → 버려요): compare the rest.
      if (lookingLikeVerb && stem.length >= 2 && word.length >= stem.length && word.startsWith(stem.slice(0, Math.max(1, stem.length - 1))) && stem.length > bestLen) {
        best = info
        bestLen = stem.length
      }
      // «-해요 / -했습니다» forms of an 하다 verb: rebuild it and look it up exactly.
      if (key.endsWith('하다')) {
        const base = key.slice(0, -2)
        const rebuilt = word.replace(/(해요|해|했|하고|한|할|하면|해서|하겠습니다|했습니다)$/u, '')
        if (rebuilt.length >= 2 && rebuilt === base) {
          best = info
          bestLen = key.length
        }
      }
      if (word.length >= 2 && key.includes(word) && key.length > bestLen && key.length <= word.length + 2) {
        best = info
        bestLen = key.length
      }
    }
    if (best) return best
  }
  return null
}

/** A known phrase or dialogue line that contains this word (whole-token match). */
export function findPhraseWith(raw: string): { ko: string; uz: string; en: string } | null {
  const word = stripKo(raw)
  if (!word) return null
  for (const p of PHRASES) {
    const tokens = p.ko.split(/\s+/).map(stripKo)
    if (tokens.includes(word)) return p
  }
  // fallback: substring
  for (const p of PHRASES) if (stripKo(p.ko).includes(word)) return p
  return null
}

export interface KoToken {
  raw: string
  korean: boolean
  word: string
}

/** Split a sentence into whitespace tokens, keeping punctuation attached and marking Korean ones. */
export function tokenizeKo(text: string): KoToken[] {
  return text
    .split(/(\s+)/)
    .filter((s) => s.length > 0)
    .map((raw) => {
      const word = stripKo(raw)
      return { raw, korean: word.length > 0, word }
    })
}
