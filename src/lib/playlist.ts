import type { AppState } from './store'
import { dueCards, dayNumber } from './store'
import { WORDS } from '../data/vocab'
import { DIALOGUES } from '../data/dialogue'
import type { Track } from './player'

/**
 * The queue behind the mini-player. Two sources, one list:
 *   • today's SRS deck — 20 cards, due first, then new, then the rest
 *   • the day's dialogue — six authored lines, one scene a day
 * Korean is what the voice reads; the Uzbek line is the meaning under the title.
 */

const wordTracks = (s: AppState, limit = 20): Track[] => {
  const all = [
    ...Object.values(s.custom).map((c) => ({
      id: c.id,
      ko: c.ko,
      uz: c.uz,
      ex: c.ko_ex,
      unit: c.unit,
    })),
    ...WORDS.map((w) => ({ id: w.id, ko: w.ko, uz: w.uz, ex: w.ko_ex, unit: w.unit })),
  ]
  const due = new Set(dueCards(s))
  const ordered = [
    ...all.filter((w) => due.has(w.id)),
    ...all.filter((w) => !s.srs[w.id]),
    ...all.filter((w) => s.srs[w.id] && !due.has(w.id)),
  ]
  const seen = new Set<string>()
  return ordered
    .filter((w) => (seen.has(w.id) ? false : seen.add(w.id)))
    .slice(0, limit)
    .map((w) => ({
      id: w.id,
      title: w.ko,
      sub: w.uz,
      text: w.ex ? `${w.ko}. ${w.ex}` : w.ko,
      kind: 'soz' as const,
    }))
}

const dialogueTracks = (s: AppState): Track[] => {
  const scene = DIALOGUES[(dayNumber(s) - 1) % DIALOGUES.length] ?? DIALOGUES[0]
  const lines: Track[] = [
    { id: `${scene.id}-start`, title: scene.starter_ko, sub: scene.starter_uz, text: scene.starter_ko, kind: 'suhbat' },
    ...scene.turns.map((t, i) => ({
      id: `${scene.id}-${i}`,
      title: t.partner_ko,
      sub: t.partner_uz,
      text: t.partner_ko,
      kind: 'suhbat' as const,
    })),
    { id: `${scene.id}-close`, title: scene.close_ko, sub: scene.close_uz, text: scene.close_ko, kind: 'suhbat' },
  ]
  return lines
}

/** Everything for a hands-free session: words first, the dialogue after. */
export function buildDailyPlaylist(s: AppState): Track[] {
  return [...wordTracks(s), ...dialogueTracks(s)]
}

/** Words only — the playlist a learner starts from So'zlar. */
export function buildWordPlaylist(s: AppState, startId?: string): { tracks: Track[]; startAt: number } {
  const tracks = wordTracks(s)
  const startAt = startId ? Math.max(0, tracks.findIndex((t) => t.id === startId)) : 0
  return { tracks, startAt }
}

/** The day's dialogue only — started from Suhbat. */
export function buildDialoguePlaylist(s: AppState): Track[] {
  return dialogueTracks(s)
}
