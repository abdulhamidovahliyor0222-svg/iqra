/**
 * The Duolingo-style daily layer, kept free of React so it can be unit-tested directly:
 * three small quests that pay XP the moment their bar fills, XP for each piece of work,
 * and the streak that counts a day as kept when the learner did something that day.
 *
 * The clean-room rules this file encodes (see DUOLINGO_RE_V6.md):
 *   - a quest pays once per day, when it is reached, never again for the same day;
 *   - XP is small, frequent and visible — a card is worth more than a wrong answer;
 *   - the streak survives a day without a checklist step as long as a lesson was finished.
 */

export type QuestId = 'cards' | 'correct' | 'steps'

export interface Quest {
  id: QuestId
  target: number
  xp: number
  title: string
  hint: string
  unit: string
}

export const QUESTS: Quest[] = [
  { id: 'cards', target: 20, xp: 20, title: '20 ta kartani takrorlang', hint: 'So‘zlar', unit: 'karta' },
  { id: 'correct', target: 10, xp: 30, title: '10 ta to‘g‘ri javob bering', hint: 'Mashq', unit: 'to‘g‘ri' },
  { id: 'steps', target: 3, xp: 30, title: 'Bugungi 3 qadamni yoping', hint: 'Bugun', unit: 'qadam' },
]

/** One finished card pays by how well it was known. */
export const XP_PER_CARD = { good: 10, hard: 5, again: 2 } as const

/** A drill answer pays for the attempt, and a correct one pays more. */
export const XP_PER_ANSWER = { correct: 10, wrong: 2 } as const

export interface DailyCounters {
  cards: number
  correct: number
  steps: number
}

export interface QuestView extends Quest {
  value: number
  done: boolean
  paid: boolean
}

export function questValue(id: QuestId, c: DailyCounters): number {
  if (id === 'cards') return c.cards
  if (id === 'correct') return c.correct
  return c.steps
}

/** The three quests as the Bugun card and the control panel draw them. */
export function questsWith(c: DailyCounters, paid: string[]): QuestView[] {
  return QUESTS.map((q) => {
    const value = Math.min(q.target, Math.max(0, questValue(q.id, c)))
    return { ...q, value, done: value >= q.target, paid: paid.includes(q.id) }
  })
}

/** The quests that have just been reached and have not been paid today. */
export function newlyPaid(c: DailyCounters, paid: string[]): Quest[] {
  return QUESTS.filter((q) => !paid.includes(q.id) && questValue(q.id, c) >= q.target)
}

/** XP a quest pays when it fills. */
export const questXp = (ids: string[]): number => QUESTS.filter((q) => ids.includes(q.id)).reduce((n, q) => n + q.xp, 0)

/**
 * Consecutive days that count, ending today or yesterday. A day counts when a checklist step was
 * ticked or any XP was earned — finishing a lesson on a rest day keeps the flame alive.
 */
export function streakFrom(active: (key: string) => boolean, today: Date = new Date(), window = 400): number {
  let n = 0
  const d = new Date(today)
  for (let i = 0; i < window; i++) {
    const off = d.getTime() - d.getTimezoneOffset() * 60000
    const key = new Date(off).toISOString().slice(0, 10)
    if (active(key)) n++
    else if (i > 0) break
    d.setDate(d.getDate() - 1)
  }
  return n
}
