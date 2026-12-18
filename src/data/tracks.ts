import type { StudyTrack } from '../lib/store'

/**
 * The three study tracks Iqra teaches, from 0% (no Korean at all) to 100%.
 *
 * A track is not a filter on the same content: it is the path the learner is on. General Korean
 * walks a beginner through everyday Korean, TOPIK I & II rehearses that exam's sections, and KIIP
 * follows the Ministry of Justice programme from 사전평가 to stage 5. Every track starts at 0% with
 * the Hangul lessons in `hangul.ts`, so a learner who cannot read 한 글 yet is never dropped into a
 * TOPIK paper.
 */
export interface Level {
  /** where this level starts on the 0–100% path */
  pct: number
  uz: string
  en: string
}

export interface TrackMeta {
  key: StudyTrack
  uz: string
  en: string
  /** the Korean name shown under the English/Uzbek one */
  ko: string
  blurb_uz: string
  blurb_en: string
  /** which exam this track rehearses */
  exam_uz: string
  exam_en: string
  levels: Level[]
}

export const TRACK_META: Record<StudyTrack, TrackMeta> = {
  general: {
    key: 'general',
    uz: 'Umumiy koreys tili',
    en: 'General Korean',
    ko: '일반 한국어',
    blurb_uz: 'Noldan kundalik koreys tiligacha — Hangul, salomlashish, raqamlar, suhbat va o‘qish.',
    blurb_en: 'From zero to everyday Korean — Hangul, greetings, numbers, conversation and reading.',
    exam_uz: 'Kundalik suhbat va o‘z-o‘zini tekshirish',
    exam_en: 'Everyday conversation and self-check',
    levels: [
      { pct: 0, uz: '0% · Hangul asoslari', en: '0% · Hangul foundations' },
      { pct: 20, uz: '20% · Salomlashish va raqamlar', en: '20% · Greetings and numbers' },
      { pct: 45, uz: '45% · Kundalik suhbat', en: '45% · Everyday conversation' },
      { pct: 70, uz: '70% · O‘qish va yozish', en: '70% · Reading and writing' },
      { pct: 100, uz: '100% · Erkin muloqot', en: '100% · Free conversation' },
    ],
  },
  topik: {
    key: 'topik',
    uz: 'TOPIK I & II',
    en: 'TOPIK I & II',
    ko: '한국어능력시험',
    blurb_uz: 'TOPIK I (1–2급) va TOPIK II (3–6급) bo‘limlari: tinglash, o‘qish, yozish.',
    blurb_en: 'TOPIK I (levels 1–2) and TOPIK II (levels 3–6) sections: listening, reading, writing.',
    exam_uz: 'TOPIK I · TOPIK II mocklari',
    exam_en: 'TOPIK I · TOPIK II mocks',
    levels: [
      { pct: 0, uz: '0% · Hangul va talaffuz', en: '0% · Hangul and pronunciation' },
      { pct: 25, uz: '25% · TOPIK I tinglash', en: '25% · TOPIK I listening' },
      { pct: 50, uz: '50% · TOPIK I o‘qish', en: '50% · TOPIK I reading' },
      { pct: 75, uz: '75% · TOPIK II tinglash va o‘qish', en: '75% · TOPIK II listening and reading' },
      { pct: 100, uz: '100% · TOPIK II 쓰기', en: '100% · TOPIK II 쓰기' },
    ],
  },
  kiip: {
    key: 'kiip',
    uz: 'KIIP',
    en: 'KIIP',
    ko: '사회통합프로그램',
    blurb_uz: 'Adliya vazirligi dasturi: 사전평가, 0–5 bosqich va 100 ballik yakuniy baholash.',
    blurb_en: 'The Ministry of Justice programme: 사전평가, stages 0–5 and the 100-point final test.',
    exam_uz: 'KIIP yozma (75) + og‘zaki (25)',
    exam_en: 'KIIP written (75) + oral (25)',
    levels: [
      { pct: 0, uz: '0% · Hangul asoslari', en: '0% · Hangul foundations' },
      { pct: 20, uz: '20% · 초급 1', en: '20% · 초급 1' },
      { pct: 45, uz: '45% · 초급 2', en: '45% · 초급 2' },
      { pct: 70, uz: '70% · 중급 1', en: '70% · 중급 1' },
      { pct: 100, uz: '100% · 한국사회이해', en: '100% · 한국사회이해' },
    ],
  },
}

export const TRACK_LIST: TrackMeta[] = [TRACK_META.general, TRACK_META.topik, TRACK_META.kiip]

/**
 * Where this learner is on the chosen track, as a percentage.
 *
 * The placement stage (0–5) is the backbone; the 0% Hangul lessons move a learner who has not
 * finished them yet, one lesson at a time, so the bar is never stuck at zero on day one.
 */
export function trackPct(track: StudyTrack, stage: number | null, hangulDone: number, hangulTotal: number, headStart = false): number {
  const base = track === 'topik' ? [0, 18, 34, 52, 76, 92] : [0, 14, 30, 46, 66, 84]
  const fromStage = base[Math.max(0, Math.min(5, stage ?? 0))] ?? 0
  const starter = hangulTotal > 0 ? Math.round((hangulDone / hangulTotal) * 12) : 0
  // v12 endowed progress: finishing Onboarding starts the track with a 15% head-start.
  const endowed = headStart ? 15 : 0
  return Math.max(0, Math.min(100, Math.max(fromStage, starter, endowed)))
}

/** The level row this percentage sits in. */
export function levelOf(track: StudyTrack, pct: number): Level {
  const levels = TRACK_META[track].levels
  let out = levels[0]
  for (const l of levels) if (pct >= l.pct) out = l
  return out
}
