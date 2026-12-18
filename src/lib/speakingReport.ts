/**
 * AI Speaking Report Card — the three scores Podo-speaking style learners expect after one
 * attempt: Fluency · Vocabulary · Complexity, plus Natural Korean corrections.
 *
 * The microphone gives us real timing signals (seconds spoken, voiced ratio, pauses) but not a
 * transcript, so the report is explicit about what is measured and what is a target-based
 * estimate: Fluency uses the recording's own voice/pause numbers; Vocabulary and Complexity are
 * scored against the prompt's target words and connectors, scaled by how much of the prompt was
 * actually spoken. Corrections come from the prompt's curated natural-Korean pairs.
 */
import type { SpeakingPrompt } from '../data/types'

export interface SpeakingMetrics {
  seconds: number
  voiced: number
  pauses: number
}

export interface SpeakingCorrection {
  from_ko: string
  to_ko: string
  why_uz: string
  why_en: string
}

export interface SpeakingReport {
  fluency: number
  vocabulary: number
  complexity: number
  overall: number
  band: 'A' | 'B' | 'C'
  corrections: SpeakingCorrection[]
  vocab: { ko: string; uz: string; en: string }[]
  complexityNote: { uz: string; en: string }
  tips: { uz: string; en: string }[]
  /** how much of the expected reading time was actually covered (0..1.2) */
  coverage: number
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)))

/** Roughly how long the prompt takes to read aloud at a calm exam pace. */
export function expectedSeconds(prompt: SpeakingPrompt): number {
  const chars = prompt.lines.join('').replace(/\s/g, '').length
  return Math.max(4, chars * 0.26 + prompt.lines.length * 0.9)
}

export function connectorCount(lines: string[]): number {
  const text = lines.join(' ')
  let n = 0
  for (const marker of ['고', '서', '지만', '는데', '니까', '면', '려고', '겠', '시']) {
    const hits = text.split(marker).length - 1
    n += Math.min(3, hits)
  }
  return n
}

export function speakingBand(overall: number): 'A' | 'B' | 'C' {
  if (overall >= 80) return 'A'
  if (overall >= 60) return 'B'
  return 'C'
}

/* ── FunPik-style word-by-word analyzer ──────────────────────────────────── */

export type TokenState = 'ok' | 'slow' | 'pause' | 'missed'

export interface SpeechToken {
  text: string
  state: TokenState
  /** insert a `||` pause marker after this word */
  pauseAfter: boolean
}

export interface WordAnalysis {
  tokens: SpeechToken[]
  pauseCount: number
  /** the target text with `||` markers where the learner hesitated */
  markedText: string
  goal: number
  /** reference vs my voice in seconds and the difference */
  referenceSec: number
  mySec: number
  deltaSec: number
  /** overall score badge line */
  verdict: { uz: string; en: string }
}

export const SPEAKING_GOAL = 80

/**
 * Turn the recording's real timing numbers (seconds, voiced ratio, pauses) into a word-by-word
 * reading of the target text: accurate words stay green, slower ones amber, and red marks where a
 * pause landed (with a `||` marker after that word) or words the learner did not reach.
 *
 * The microphone gives timing, not a transcript, so the marks are an analysis of pace and pauses
 * along the target sentence — the screen says so honestly («timing-based estimate»).
 */
export function analyzeSpeech(prompt: SpeakingPrompt, metrics: SpeakingMetrics, report?: SpeakingReport): WordAnalysis {
  const words = prompt.lines
    .join(' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean)
  const n = Math.max(1, words.length)
  const referenceSec = Math.round(expectedSeconds(prompt) * 10) / 10
  const mySec = Math.round(Math.max(0, metrics.seconds) * 10) / 10
  const deltaSec = Math.round((mySec - referenceSec) * 10) / 10
  const coverage = clamp01(Math.min(1, mySec / Math.max(0.1, referenceSec)))
  const pauses = Math.max(0, Math.round(metrics.pauses))
  const voiced = clamp01(metrics.voiced)

  // Which word boundaries carry a pause marker: spread across the spoken part of the sentence.
  const spokenWords = Math.max(1, Math.round(n * Math.max(0.35, coverage)))
  const pauseAt = new Set<number>()
  for (let k = 0; k < pauses; k++) {
    const at = Math.min(spokenWords - 1, Math.floor(((k + 1) * spokenWords) / (pauses + 1)))
    pauseAt.add(at)
  }

  const silentTail = coverage < 0.78 ? Math.max(1, Math.round(n * (1 - coverage))) : 0
  const missedFrom = n - silentTail

  const tokens: SpeechToken[] = words.map((text, i) => {
    let state: TokenState = 'ok'
    if (i >= missedFrom) state = 'missed'
    else if (pauseAt.has(i)) state = 'pause'
    else if (voiced < 0.55 || (coverage < 0.92 && i > spokenWords * 0.5)) state = 'slow'
    return { text, state, pauseAfter: pauseAt.has(i) }
  })

  const markedText = tokens.map((t) => (t.pauseAfter ? `${t.text} ||` : t.text)).join(' ')
  const score = report?.overall ?? 0
  let verdict: { uz: string; en: string }
  if (pauses >= 2) {
    verdict = {
      uz: score >= SPEAKING_GOAL
        ? `Ajoyib ball, lekin o‘rtada ${pauses} marta to‘xtadingiz — yana bir marta bir nafasda o‘qing.`
        : `Juda yaqin! O‘rtada ${pauses} marta to‘xtadingiz.`,
      en: score >= SPEAKING_GOAL
        ? `Great score, but you paused ${pauses} times in the middle — try it in one breath.`
        : `So close! You paused ${pauses} times in the middle.`,
    }
  } else if (score >= SPEAKING_GOAL) {
    verdict = { uz: 'Maqsaddan o‘tdingiz — ajoyib temp va pauzalar!', en: 'Above goal — great pace and pauses!' }
  } else if (deltaSec > 0.6) {
    verdict = {
      uz: `Juda yaqin! Referensdan ${deltaSec.toFixed(1)} s sekinroq.`,
      en: `So close! ${deltaSec.toFixed(1)}s slower than the reference.`,
    }
  } else if (deltaSec < -0.6) {
    verdict = {
      uz: `Juda yaqin! Referensdan ${Math.abs(deltaSec).toFixed(1)} s tezroq — shoshilmang.`,
      en: `So close! ${Math.abs(deltaSec).toFixed(1)}s faster than the reference — slow down.`,
    }
  } else {
    verdict = {
      uz: `Juda yaqin! Maqsad ${SPEAKING_GOAL} — yana bir marta urinib ko‘ring.`,
      en: `So close! Goal ${SPEAKING_GOAL} — give it one more take.`,
    }
  }

  return { tokens, pauseCount: pauses, markedText, goal: SPEAKING_GOAL, referenceSec, mySec, deltaSec, verdict }
}

/** Color for a token state (CSS variable strings so day/night stay in step). */
export const TOKEN_COLOR: Record<TokenState, { bg: string; fg: string; border: string }> = {
  ok: { bg: 'rgba(46,143,91,0.14)', fg: 'rgb(var(--c-good))', border: 'rgba(46,143,91,0.35)' },
  slow: { bg: 'rgba(185,122,22,0.16)', fg: 'rgb(var(--c-warn))', border: 'rgba(185,122,22,0.4)' },
  pause: { bg: 'rgba(194,69,61,0.14)', fg: 'rgb(var(--c-bad))', border: 'rgba(194,69,61,0.4)' },
  missed: { bg: 'rgba(194,69,61,0.08)', fg: 'rgb(var(--c-bad))', border: 'rgba(194,69,61,0.25)' },
}

export function buildSpeakingReport(metrics: SpeakingMetrics, prompt: SpeakingPrompt): SpeakingReport {
  const expected = expectedSeconds(prompt)
  const spoken = Math.max(0, metrics.seconds)
  const coverage = clamp01(Math.min(1.2, spoken / expected))
  const voiced = clamp01(metrics.voiced)
  const pauses = Math.max(0, metrics.pauses)

  // Fluency — the only score built directly from the recording's acoustic numbers.
  const fluency = clamp100(100 * clamp01(0.38 + voiced * 0.62 - pauses * 0.035 - (coverage < 0.45 ? 0.12 : 0)))

  // Vocabulary — target words in the prompt, discounted when most of the prompt was skipped.
  const vocabCount = prompt.vocab?.length ?? 4
  const vocabulary = clamp100((66 + Math.min(4, vocabCount) * 7) * (0.55 + 0.45 * Math.min(1, coverage)))

  // Complexity — sentence length and connectors in the prompt, same coverage discount.
  const connectors = connectorCount(prompt.lines)
  const complexity = clamp100((58 + Math.min(6, connectors) * 6 + Math.min(12, prompt.lines.length * 3)) * (0.6 + 0.4 * Math.min(1, coverage)))

  const overall = clamp100(fluency * 0.4 + vocabulary * 0.3 + complexity * 0.3)
  const band = speakingBand(overall)

  const tips: { uz: string; en: string }[] = []
  if (fluency < 70) {
    tips.push({
      uz: pauses >= 2 ? 'To‘xtashlar ko‘p: gapni 2–3 bo‘lakka bo‘lib, har bo‘lakni bir nafasda ayting.' : 'Tempni biroz oshiring: matnni avval TTS bilan eshitib, ketidan birga takrorlang.',
      en: pauses >= 2 ? 'Too many pauses: split the answer into 2–3 chunks and say each in one breath.' : 'Lift the pace a little: listen to the TTS first, then shadow it line by line.',
    })
  }
  if (vocabulary < 70) {
    tips.push({
      uz: 'Kalit so‘zlarni (mavzu atamalarini) gap ichida albatta ishlating.',
      en: 'Use the key topic words explicitly inside your answer.',
    })
  }
  if (complexity < 70) {
    tips.push({
      uz: '«-아서», «-는데», «-고 싶어서» kabi bog‘lovchilar bilan ikki gapni biriktiring.',
      en: 'Join two sentences with connectors like «-아서», «-는데» or «-고 싶어서».',
    })
  }
  if (tips.length === 0) {
    tips.push({
      uz: 'Ajoyib! Endi vaqtni qisqartirib, xuddi shu javobni 20% tezroq takrorlab ko‘ring.',
      en: 'Great! Now repeat the same answer 20% faster to lock it in.',
    })
  }

  return {
    fluency,
    vocabulary,
    complexity,
    overall,
    band,
    corrections: prompt.corrections ?? [],
    vocab: prompt.vocab ?? [],
    complexityNote: {
      uz: prompt.complexity_uz ?? 'Javobni bog‘lovchilar bilan kengaytiring.',
      en: prompt.complexity_en ?? 'Expand the answer with connectors.',
    },
    tips,
    coverage: Math.round(coverage * 100) / 100,
  }
}
