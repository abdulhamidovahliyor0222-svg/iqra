/**
 * Retention psychology helpers — pure functions so they are testable and deterministic.
 *
 *   · Endowed progress: 15% head-start out of Onboarding + 20 welcome AI credits;
 *   · Variable reward: a mystery bonus XP / hint roll after real work (never guaranteed);
 *   · Streak Freeze: a shield that covers one missed day instead of resetting the streak;
 *   · Hick's Law: one unmistakable primary CTA — «Bugungi 3 daqiqalik darsni boshlash».
 */

import type { StepRoute } from './plans'

export const ENDOWED_HEAD_START = 15
export const WELCOME_AI_CREDITS = 20
export const PRIMARY_CTA_MINUTES = 3
export const MAX_FREEZES = 2
export const FREEZE_EARN_EVERY = 7

/* ── variable reward ─────────────────────────────────────────────────────── */

export type MysteryReward =
  | { kind: 'none' }
  | { kind: 'xp'; amount: number; label_uz: string; label_en: string }
  | { kind: 'hint'; amount: number; label_uz: string; label_en: string }

/** Map one uniform random number in [0,1) to a reward: ~55% nothing, ~40% XP, ~5% a hint. */
export function mysteryRewardFor(roll: number): MysteryReward {
  const r = Math.max(0, Math.min(0.9999, roll))
  if (r < 0.55) return { kind: 'none' }
  if (r < 0.80) return { kind: 'xp', amount: 10 + Math.floor(((r - 0.55) / 0.25) * 16), label_uz: 'Sirli bonus', label_en: 'Mystery bonus' }
  if (r < 0.95) return { kind: 'xp', amount: 25 + Math.floor(((r - 0.8) / 0.15) * 16), label_uz: 'Katta sirli bonus', label_en: 'Big mystery bonus' }
  return { kind: 'hint', amount: 1, label_uz: 'Sirli maslahat', label_en: 'Mystery hint' }
}

/** Roll the dice with Math.random (the store's wrapper). */
export const rollMystery = (): MysteryReward => mysteryRewardFor(Math.random())

/* ── streak freeze ───────────────────────────────────────────────────────── */

export const addDaysKey = (key: string, delta: number): string => {
  const d = new Date(`${key}T00:00:00`)
  d.setDate(d.getDate() + delta)
  const off = d.getTime() - d.getTimezoneOffset() * 60000
  return new Date(off).toISOString().slice(0, 10)
}

export interface FreezeState {
  freezes: number
  freezeDays: string[]
  consumed: boolean
}

/**
 * If yesterday had no study at all, one Streak Freeze covers it (if the learner has one) so the
 * streak survives. Called once when the app boots and before the streak is read.
 */
export function applyStreakFreeze(
  isActive: (dayKey: string) => boolean,
  todayKey: string,
  freezes: number,
  freezeDays: string[],
): FreezeState {
  const yesterday = addDaysKey(todayKey, -1)
  const covered = freezeDays.includes(yesterday)
  if (isActive(yesterday) || covered || freezes <= 0) return { freezes, freezeDays, consumed: false }
  // A freeze is spent only when the learner is back today after missing yesterday — never on a
  // day they have not shown up at all, and never before the account even started.
  if (!isActive(todayKey)) return { freezes, freezeDays, consumed: false }
  return { freezes: freezes - 1, freezeDays: [...freezeDays, yesterday].slice(-30), consumed: true }
}

/** How many freezes earned from the streak so far (one every 7 consecutive days, max 2). */
export function freezesEarned(streak: number, spent: number): number {
  return Math.max(0, Math.min(MAX_FREEZES, Math.floor(streak / FREEZE_EARN_EVERY) - spent))
}

/** The longest run of covered days ending today or yesterday. */
export function streakWithFreeze(isActive: (dayKey: string) => boolean, todayKey: string, freezeDays: string[]): number {
  let days = 0
  let cursor = isActive(todayKey) || freezeDays.includes(todayKey) ? todayKey : addDaysKey(todayKey, -1)
  if (!isActive(cursor) && !freezeDays.includes(cursor)) return 0
  for (let i = 0; i < 3660; i++) {
    if (isActive(cursor) || freezeDays.includes(cursor)) {
      days += 1
      cursor = addDaysKey(cursor, -1)
    } else break
  }
  return days
}

/* ── Hick's Law: one primary CTA ─────────────────────────────────────────── */

export interface PrimaryCta {
  key: 'hangul' | 'lesson' | 'review' | 'done'
  route: StepRoute
  title_uz: string
  title_en: string
  sub_uz: string
  sub_en: string
  minutes: number
}

/**
 * The single unmistakable next action for Bugun. One card, one tap, three minutes:
 * Hangul first while it is unfinished, then the next unfinished step of today's plan,
 * and if today's plan is complete the gentle «3-minute review» door.
 */
export function primaryCtaOf(input: {
  hangulDone: number
  hangulTotal: number
  nextRoute: PrimaryCta['route']
  nextTitleUz: string
  nextMeta: string
  allDone: boolean
  /** v16.3 — pacing of the next step inside today's goal (minute window) */
  stepFrom?: number
  stepTo?: number
  xpTarget?: number
}): PrimaryCta {
  if (input.hangulDone < input.hangulTotal) {
    return {
      key: 'hangul',
      route: 'boshlash',
      title_uz: 'Bugungi 3 daqiqalik darsni boshlash',
      title_en: "Start Today’s 3-Min Lesson",
      sub_uz: `0% Hangul · ${input.hangulDone}/${input.hangulTotal} dars tugadi`,
      sub_en: `0% Hangul · ${input.hangulDone}/${input.hangulTotal} lessons done`,
      minutes: PRIMARY_CTA_MINUTES,
    }
  }
  if (!input.allDone) {
    const span = input.stepFrom != null && input.stepTo != null ? `${input.stepFrom}–${input.stepTo}` : ''
    const xpTail = input.xpTarget != null ? ` · ${input.xpTarget} XP` : ''
    return {
      key: 'lesson',
      route: input.nextRoute,
      title_uz: 'Bugungi 3 daqiqalik darsni boshlash',
      title_en: "Start Today’s 3-Min Lesson",
      sub_uz: `${input.nextTitleUz} · ${input.nextMeta}${span ? ` · ${span} daq` : ''}${xpTail}`,
      sub_en: `${input.nextMeta}${span ? ` · ${span} min` : ''}${xpTail}`,
      minutes: PRIMARY_CTA_MINUTES,
    }
  }
  return {
    key: 'done',
    route: 'audio',
    title_uz: '3 daqiqalik takror — quloq bilan',
    title_en: '3-minute ear review',
    sub_uz: 'Ovozli dars: ekran qulflansa ham yangraydi',
    sub_en: 'Audio lesson: keeps playing with the screen locked',
    minutes: PRIMARY_CTA_MINUTES,
  }
}
