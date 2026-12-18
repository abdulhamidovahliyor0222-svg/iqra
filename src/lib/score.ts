import type { ExamRun, OralRun, Response, SpeakRun } from './store'
import { EXAM, EXAM_TOTAL } from '../data/exam'

/** 1PL / Rasch: P(correct | θ, b) = 1 / (1 + e^-(θ-b)) */
export const p = (theta: number, b: number): number => 1 / (1 + Math.exp(-(theta - b)))

const PRIOR = { mu: -0.4, sd: 1.15 }

export interface Ability {
  theta: number
  se: number
  n: number
}

/**
 * MAP estimate of θ over a coarse grid with a weak normal prior. The prior keeps the
 * estimate sane before there is data — an honest baseline, not a random number.
 */
export function abilityOf(responses: Response[]): Ability {
  let best = PRIOR.mu
  let bestLL = -Infinity
  for (let t = -3; t <= 3.0001; t += 0.02) {
    let ll = -0.5 * ((t - PRIOR.mu) / PRIOR.sd) ** 2
    for (const r of responses) {
      const q = Math.min(0.985, Math.max(0.015, p(t, r.b)))
      ll += r.correct ? Math.log(q) : Math.log(1 - q)
    }
    if (ll > bestLL) {
      bestLL = ll
      best = t
    }
  }
  const info =
    responses.reduce((s, r) => {
      const q = p(best, r.b)
      return s + Math.max(0.01, q * (1 - q))
    }, 0) +
    1 / PRIOR.sd ** 2
  return { theta: best, se: Math.sqrt(1 / info), n: responses.length }
}

const scoreAt = (theta: number): number =>
  (EXAM.reduce((s, item) => s + p(theta, item.b) * item.points, 0) / EXAM_TOTAL) * 100

export interface Forecast {
  theta: number
  se: number
  n: number
  center: number
  lo: number
  hi: number
  /** how much of the band comes from having few answers */
  thin: boolean
}

export function forecast(responses: Response[]): Forecast {
  const { theta, se, n } = abilityOf(responses)
  const z = 1.2816 // 80 % two-sided
  const center = Math.round(scoreAt(theta))
  const lo = Math.max(0, Math.round(scoreAt(theta - z * se)))
  const hi = Math.min(100, Math.round(scoreAt(theta + z * se)))
  return { theta, se, n, center, lo, hi, thin: n < 30 }
}

// ── skills ────────────────────────────────────────────────────────────────

export type SkillKey = 'soz' | 'grammatika' | 'oqish' | 'gapirish'

export const SKILLS: { key: SkillKey; label: string; b: number }[] = [
  { key: 'soz', label: "So'z", b: -0.15 },
  { key: 'grammatika', label: 'Grammatika', b: 0.35 },
  { key: 'oqish', label: "O'qish", b: 0.2 },
  { key: 'gapirish', label: 'Gapirish', b: 0.55 },
]

/**
 * A skill number is the real accuracy for that skill once there are ≥6 answers,
 * otherwise the Rasch expectation at the current θ — never a decoration.
 */
export function skillPct(
  s: SkillKey,
  theta: number,
  responses: Response[],
  speaks: { scores: { task: number; fluency: number; pron: number; content: number } }[],
): { value: number; source: 'answers' | 'model' } {
  if (s === 'gapirish' && speaks.length > 0) {
    const last = speaks.slice(-5)
    const total = last.reduce((sum, r) => {
      const sc = r.scores
      return sum + sc.task * 40 + sc.fluency * 20 + sc.pron * 25 + sc.content * 15
    }, 0)
    const max = last.length * (40 + 20 + 25 + 15)
    return { value: Math.round((total / max) * 100), source: 'answers' }
  }
  const rel = responses.filter((r) => r.skill === s)
  if (rel.length >= 6) {
    return { value: Math.round((rel.filter((r) => r.correct).length / rel.length) * 100), source: 'answers' }
  }
  const b = SKILLS.find((x) => x.key === s)?.b ?? 0
  return { value: Math.round(p(theta, b) * 100), source: 'model' }
}

/** the weakest skill, used by the Natija CTA */
export function weakest(pcts: { key: SkillKey; value: number }[]): SkillKey {
  return [...pcts].sort((a, b) => a.value - b.value)[0].key
}

// ── the 100-point paper: 75 written + 25 oral ─────────────────────────────

export interface Combined {
  written: ExamRun | null
  oral: OralRun | null
  /** written score + oral score, null until both parts exist */
  total: number | null
  /** the written paper actually paired with the latest oral */
  pairId: 'set1' | 'set2' | null
}

/**
 * The latest finished paper on each side, paired by Written set when possible:
 * a Set 2 written answer combines with the oral interview that pairs with Set 2.
 */
export function combinedScore(exams: ExamRun[], orals: OralRun[]): Combined {
  const oral = orals[orals.length - 1] ?? null
  const byPair = oral ? [...exams].reverse().find((e) => (e.setId ?? 'set1') === oral.pair) : undefined
  const written = byPair ?? exams[exams.length - 1] ?? null
  const total = written && oral ? Math.round((written.score + oral.total) * 10) / 10 : null
  return { written, oral, total, pairId: written ? (written.setId ?? 'set1') : null }
}

/* ── v15 · real-data skill statistics (never model-guessed) ──────────────── */

export type RealSkillKey = 'soz' | 'grammatika' | 'oqish' | 'tinglash' | 'gapirish' | 'yozish'

export interface RealSkillStat {
  key: RealSkillKey
  total: number
  correct: number
  wrong: number
  /** 0–100 computed from real answers / speaking rubric / writing rubric; null when there is no data */
  pct: number | null
  kind: 'answers' | 'speaks' | 'writing' | 'none'
}

/** A speaking attempt's real rubric total (0–100) from the four scored dimensions. */
export function speakingScoreOf(run: { scores: { task: number; fluency: number; pron: number; content: number } }): number {
  const sc = run.scores
  return Math.round(Math.max(0, Math.min(100, sc.task * 40 + sc.fluency * 20 + sc.pron * 25 + sc.content * 15)))
}

/**
 * Exact accuracy per skill from what the learner actually did in this store:
 *   · So‘z / Grammatika / O‘qish / Tinglash — right ÷ answered from recorded responses;
 *   · Gapirish — the real microphone rubric score (or oral answers when no recording exists);
 *   · Yozish — the real AI writing-correction rubric score (or writing answers).
 * A skill with no recorded work returns `pct: null` — the UI shows «— / Ma’lumot yo‘q», never a guess.
 */
export function realSkillStats(responses: Response[], speaks: SpeakRun[]): Record<RealSkillKey, RealSkillStat> {
  const empty = (key: RealSkillKey): RealSkillStat => ({ key, total: 0, correct: 0, wrong: 0, pct: null, kind: 'none' })
  const fromAnswers = (key: RealSkillKey, list: Response[]): RealSkillStat => {
    if (list.length === 0) return empty(key)
    const correct = list.filter((r) => r.correct).length
    return { key, total: list.length, correct, wrong: list.length - correct, pct: Math.round((correct / list.length) * 100), kind: 'answers' }
  }

  const soz = fromAnswers('soz', responses.filter((r) => r.skill === 'soz'))
  const grammatika = fromAnswers(
    'grammatika',
    responses.filter((r) => r.skill === 'grammatika' && r.source !== 'writing' && r.section !== '쓰기'),
  )
  const oqish = fromAnswers('oqish', responses.filter((r) => r.skill === 'oqish' && r.section !== '듣기'))
  const tinglash = fromAnswers('tinglash', responses.filter((r) => r.section === '듣기'))

  let gapirish = empty('gapirish')
  if (speaks.length > 0) {
    const scores = speaks.map(speakingScoreOf)
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    const correct = scores.filter((x) => x >= 60).length
    gapirish = { key: 'gapirish', total: speaks.length, correct, wrong: speaks.length - correct, pct: avg, kind: 'speaks' }
  } else {
    gapirish = fromAnswers('gapirish', responses.filter((r) => r.skill === 'gapirish'))
  }

  let yozish = empty('yozish')
  const writingRows = responses.filter((r) => r.source === 'writing' || r.section === '쓰기')
  if (writingRows.length > 0) {
    const scored = writingRows.filter((r): r is Response & { score: number } => typeof r.score === 'number')
    const correct = writingRows.filter((r) => r.correct).length
    const pct = scored.length
      ? Math.round(scored.reduce((a, r) => a + r.score, 0) / scored.length)
      : Math.round((correct / writingRows.length) * 100)
    yozish = { key: 'yozish', total: writingRows.length, correct, wrong: writingRows.length - correct, pct, kind: 'writing' }
  }

  return { soz, grammatika, oqish, tinglash, gapirish, yozish }
}
