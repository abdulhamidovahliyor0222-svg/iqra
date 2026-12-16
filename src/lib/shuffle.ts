/**
 * Answer shuffling.
 *
 * Every multiple-choice set in this app was authored with the key first (37/48 items in `exam.ts`
 * opened with the correct option), so a learner could pass the paper by always tapping the first row.
 * These helpers permute the options at display time, per attempt, with a seeded Fisher–Yates:
 *
 *   - the content keeps its authored order and index — nothing is rewritten;
 *   - one attempt (one exam run, one session, one question card) gets one stable permutation, so
 *     re-rendering never moves a tapped option under the finger;
 *   - a new attempt gets a new seed, so the key really moves between attempts;
 *   - the same seed always yields the same permutation, which is what makes it testable.
 */

/** Mulberry32: 32-bit PRNG, uniform enough for shuffling and identical everywhere. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** FNV-1a over a string, so an item id can seed its own permutation. */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function seedFor(key: string, salt: number): number {
  return (hashString(key) ^ Math.imul(salt >>> 0, 0x9e3779b1)) >>> 0
}

/** Fisher–Yates. Returns a new array; the input is never touched. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const rnd = mulberry32(seed)
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return out
}

export interface ShuffledMcq {
  /** options in display order */
  options: string[]
  /** where the correct option now sits */
  answer: number
  /** display index → authored index */
  order: number[]
}

/**
 * Shuffle a four-option question, keeping the mapping back to the authored index. A single-option or
 * malformed question comes back unchanged rather than broken.
 */
export function shuffleMcq(options: readonly string[], answer: number, seed: number): ShuffledMcq {
  const order = seededShuffle(
    options.map((_, i) => i),
    seed,
  )
  const shown = order.indexOf(Math.max(0, Math.min(options.length - 1, answer)))
  return { options: order.map((i) => options[i]!), answer: shown < 0 ? 0 : shown, order }
}

/** Convenience for a question inside a run: the seed follows the attempt and the item id. */
export function shuffleFor(options: readonly string[], answer: number, attempt: number, itemId: string): ShuffledMcq {
  return shuffleMcq(options, answer, seedFor(itemId, attempt))
}

/** Word tiles in the grammar drill: order only, the answer is a value and stays valid. */
export function shuffleTiles<T>(tiles: readonly T[], attempt: number, itemId: string): T[] {
  return seededShuffle(tiles, seedFor(`tiles:${itemId}`, attempt))
}

/**
 * A fresh attempt number for a new sitting. Time alone is not enough: two attempts a second apart —
 * a retake right after a finish, or two tabs opened together — would share a seed and the key would
 * not move. The clock is mixed with randomness so every sitting is its own permutation.
 */
export const newAttempt = (): number => ((Date.now() ^ Math.floor(Math.random() * 0x1_0000_0000)) >>> 0) || 1
