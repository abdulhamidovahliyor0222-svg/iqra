/**
 * Spaced-repetition schedule surfaced in Review: 1 · 3 · 7 · 14 · 30 days.
 *
 * «Yodladim» climbs one rung per successful recall; «Qiyin» stays on the current rung (minimum
 * 1 day); «Yana» sends the card back into the same session (10 minutes) without losing its rung.
 */
export const SRS_LADDER = [1, 3, 7, 14, 30] as const

export function srsGoodInterval(reps: number): number {
  const i = Math.max(0, Math.min(SRS_LADDER.length - 1, Math.floor(reps)))
  return SRS_LADDER[i]
}

/** The rung (0..4) a card's current interval sits on. */
export function srsRung(intervalDays: number): number {
  if (!intervalDays || intervalDays <= 0) return 0
  let rung = 0
  for (let i = 0; i < SRS_LADDER.length; i++) if (intervalDays >= SRS_LADDER[i]) rung = i
  return rung
}

/** What «Yodladim» will schedule next for a card with this many successful reps. */
export function srsPreviewGood(reps: number): number {
  return srsGoodInterval(reps)
}

/** Whole days until the next review, for the ladder caption. */
export function srsDueInDays(due: number, now = Date.now()): number {
  return Math.max(0, Math.round((due - now) / 86_400_000))
}
