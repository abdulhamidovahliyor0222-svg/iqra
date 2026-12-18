/**
 * Maslahat (hint) economy — kept pure so the rules can be unit-tested without React.
 *
 *   - every learner gets 3 free hints per day, rolling over on the KST calendar date;
 *   - earned bonus hints sit beside them and carry over from day to day;
 *   - spending takes from the daily allowance first, then from the bonus;
 *   - a high score on a full mock earns +1 (≥80%) or +2 (≥90%);
 *   - finishing a daily quest or the day's full Bugun goal earns +1 (handled in the store).
 *
 * The date is always Asia/Seoul (UTC+9, no DST): a learner abroad still resets with Korean midnight.
 */

export const DAILY_HINTS = 3
/** Free placement hints given before the app is open (not taken from the daily pool). */
export const PLACEMENT_HINTS = 2
/** High-score thresholds for bonus hints. */
export const HINT_SCORE_GOOD = 80
export const HINT_SCORE_GREAT = 90

export const HINT_EMPTY_MSG =
  'Bugungi maslahatlar tugadi — testda ≥80% natija yoki kunlik mashq bilan yangi maslahat yuting!'

export interface HintState {
  /** KST date key (`YYYY-MM-DD`) the daily allowance belongs to */
  key: string
  /** free daily hints left for that date */
  daily: number
  /** earned hints that carry over */
  bonus: number
}

/** `YYYY-MM-DD` in Asia/Seoul (UTC+9), independent of the device clock's timezone. */
export function kstDayKey(d: Date = new Date()): string {
  return new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
}

export function freshHints(dayKey: string = kstDayKey()): HintState {
  return { key: dayKey, daily: DAILY_HINTS, bonus: 0 }
}

/** Roll the daily allowance over when the KST date has moved on; bonus always carries. */
export function rollHints(h: HintState | undefined | null, now: Date = new Date()): HintState {
  const key = kstDayKey(now)
  if (!h || typeof h !== 'object') return freshHints(key)
  const bonus = Math.max(0, Math.floor(Number(h.bonus) || 0))
  if (h.key !== key) return { key, daily: DAILY_HINTS, bonus }
  const daily = Math.min(DAILY_HINTS, Math.max(0, Math.floor(Number(h.daily) || 0)))
  return { key, daily, bonus }
}

export const totalHints = (h: HintState): number => h.daily + h.bonus

/** Spend one hint: daily allowance first, then bonus. `null` means the learner is out. */
export function spendHint(h: HintState): { state: HintState; from: 'daily' | 'bonus' } | null {
  if (h.daily > 0) return { state: { ...h, daily: h.daily - 1 }, from: 'daily' }
  if (h.bonus > 0) return { state: { ...h, bonus: h.bonus - 1 }, from: 'bonus' }
  return null
}

/** Bonus hints a finished test score earns: ≥90% → +2, ≥80% → +1, otherwise 0. */
export function hintsForScore(pct: number): number {
  if (!Number.isFinite(pct)) return 0
  if (pct >= HINT_SCORE_GREAT) return 2
  if (pct >= HINT_SCORE_GOOD) return 1
  return 0
}

export function addBonus(h: HintState, n: number): HintState {
  const add = Math.max(0, Math.floor(n))
  if (add <= 0) return h
  return { ...h, bonus: h.bonus + add }
}

/* ── toast events (in-memory only — never persisted or synced) ─────────────── */

export type HintEventKind = 'earned' | 'empty' | 'info'

export interface HintEvent {
  id: number
  kind: HintEventKind
  text: string
  amount?: number
}

let seq = 0
const listeners = new Set<(e: HintEvent) => void>()

export function subscribeHintEvents(fn: (e: HintEvent) => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function emitHintEvent(e: { kind: HintEventKind; text: string; amount?: number }): HintEvent {
  const ev: HintEvent = { ...e, id: ++seq }
  listeners.forEach((l) => l(ev))
  return ev
}
