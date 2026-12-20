/**
 * Real learning-activity readouts for the Natija (Results) stat grid, the weekly XP chart and the
 * Bugun Mon–Sun streak strip. Everything here is derived from the learner's own stored progress
 * (`days`, `xpDays`, `speaks`) — there are no placeholder numbers.
 */
import type { AppState } from './store'
import { todayKey } from './store'
import { STEP_MINUTES } from './plans'
import { addDaysKey } from './retention'

export interface WeekDay {
  /** the local calendar day key, e.g. 2026-12-20 */
  key: string
  /** Monday = 0 … Sunday = 6 */
  index: number
}

/** The seven days (Monday first) of the week that contains `now`. */
export function weekDays(now: Date = new Date()): WeekDay[] {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const offsetFromMonday = (base.getDay() + 6) % 7
  const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offsetFromMonday)
  const out: WeekDay[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    out.push({ key: todayKey(d), index: i })
  }
  return out
}

/** A day counts as active when a checklist step was finished or any XP was earned. */
export function activeOn(s: AppState, key: string): boolean {
  return (s.days[key]?.done.length ?? 0) > 0 || (s.xpDays[key] ?? 0) > 0
}

/** XP earned on each day of the current Mon–Sun week, aligned with `weekDays()`. */
export function weekXp(s: AppState, now: Date = new Date()): number[] {
  return weekDays(now).map((d) => s.xpDays[d.key] ?? 0)
}

/** The longest run of consecutive active days ever (Streak Freeze days count as kept). */
export function bestStreak(s: AppState): number {
  const keys = new Set<string>()
  for (const [k, rec] of Object.entries(s.days ?? {})) if ((rec?.done.length ?? 0) > 0) keys.add(k)
  for (const [k, xp] of Object.entries(s.xpDays ?? {})) if ((xp ?? 0) > 0) keys.add(k)
  for (const k of s.freezeDays ?? []) keys.add(k)
  const sorted = [...keys].filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const k of sorted) {
    run = prev !== null && addDaysKey(prev, 1) === k ? run + 1 : 1
    if (run > best) best = run
    prev = k
  }
  return best
}

/**
 * Study time in whole minutes: the planned minutes of every completed checklist step plus the
 * recorded speaking time. A real, honest floor — only work the learner actually finished counts.
 */
export function studyMinutes(s: AppState): number {
  let minutes = 0
  for (const rec of Object.values(s.days ?? {})) {
    for (const id of rec?.done ?? []) minutes += STEP_MINUTES[id] ?? 0
  }
  const speakSeconds = (s.speaks ?? []).reduce((sum, run) => sum + (Number(run?.seconds) || 0), 0)
  return Math.round(minutes + speakSeconds / 60)
}

/** The next "nice" y-axis ceiling for a chart (10, 20, 25, 50, 100 …). Zero stays zero. */
export function niceCeil(value: number): number {
  if (!(value > 0)) return 0
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)))
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * magnitude
    if (candidate >= value) return candidate
  }
  return 10 * magnitude
}

/**
 * Five evenly spaced y-axis ticks (top → 0) for the weekly XP chart. The step is chosen so every
 * label is a tidy round number; a blank week gives five zeros.
 */
export function axisTicks(maxValue: number): { top: number; ticks: number[] } {
  if (!(maxValue > 0)) return { top: 0, ticks: [0, 0, 0, 0, 0] }
  const rough = maxValue / 4
  if (rough < 1) return { top: 4, ticks: [4, 3, 2, 1, 0] }
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)))
  const step = [1, 2, 2.5, 3, 4, 5, 10].map((s) => s * magnitude).find((v) => v >= rough) ?? 10 * magnitude
  const top = step * 4
  return { top, ticks: [4, 3, 2, 1, 0].map((k) => +(step * k).toFixed(2)) }
}

/** Compact study-time label: minutes under an hour, otherwise hours with one decimal. */
export function studyTimeParts(minutes: number): { value: string; unit: 'min' | 'hour' } {
  if (minutes < 60) return { value: String(Math.max(0, Math.round(minutes))), unit: 'min' }
  const hours = minutes / 60
  const rounded = hours >= 10 ? Math.round(hours) : Math.round(hours * 10) / 10
  return { value: String(rounded), unit: 'hour' }
}
