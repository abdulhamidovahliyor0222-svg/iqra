import { useSyncExternalStore } from 'react'
import { QUESTS, newlyPaid, questsWith, questXp, type Quest, type QuestId } from './quests'
import {
  HINT_EMPTY_MSG,
  addBonus,
  emitHintEvent,
  freshHints,
  hintsForScore,
  kstDayKey,
  rollHints,
  spendHint as spendOneHint,
  type HintState,
} from './hints'
import { planOf } from './plans'
import { srsGoodInterval } from './srs'
import { WORDS } from '../data/vocab'
import {
  applyStreakFreeze,
  freezesEarned,
  MAX_FREEZES,
  rollMystery,
  streakWithFreeze,
  type MysteryReward,
} from './retention'

export { QUESTS, type Quest, type QuestId }
export type { HintState }

export type Tier = 'core' | 'standard' | 'full'

/** The interface language: «Oʻzbekcha» or «English». Learning content stays Korean either way. */
export type UiLang = 'uz' | 'en'

/** The study track the app is focused on. */
export type StudyTrack = 'general' | 'topik' | 'kiip'
export type Source = 'drill' | 'exam' | 'srs' | 'trap' | 'reading' | 'writing'

export interface Response {
  /** the item's Rasch difficulty */
  b: number
  correct: boolean
  source: Source
  /** skill bucket for the Natija bars */
  skill: 'soz' | 'grammatika' | 'oqish' | 'gapirish' | 'madaniyat'
  /** v15: the exam section this answer came from (듣기 / 읽기 / 쓰기 …), for honest listening & writing stats */
  section?: string
  /** v15: a real rubric score 0–100 when the source produced one (e.g. AI writing correction) */
  score?: number
  at: number
}

export interface Mistake {
  id: string
  kind: 'grammar' | 'exam' | 'culture' | 'word'
  title_ko: string
  answer_ko: string
  note_uz: string
  count: number
  at: number
}

export interface SrsCard {
  due: number
  interval: number
  reps: number
  lapses: number
  ease: number
  last: number
}

export interface ExamRun {
  at: number
  score: number
  correct: number
  total: number
  mode: 'cbt' | 'pbt'
  /** which written paper was sat */
  setId?: 'set1' | 'set2'
}

export interface OralRun {
  at: number
  /** which interview */
  setId: 'oralA' | 'oralB'
  /** the written paper it pairs with, for the 100-point total */
  pair: 'set1' | 'set2'
  /** 0–5 read-aloud */
  read: number
  /** four answers, 0–5 each */
  answers: number[]
  /** 0–25 */
  total: number
  /** seconds recorded per part (0 when the mic was unavailable) */
  seconds: number[]
}

export interface SpeakRun {
  at: number
  promptId: string
  scores: { task: number; fluency: number; pron: number; content: number }
  seconds: number
  /** v15: real microphone timing signals — voiced ratio 0–1 and pause count */
  voiced?: number
  pauses?: number
}

export interface DayRecord {
  done: string[]
  target: number
}

/**
 * Today's counters, Duolingo-style: they feed the three daily quests and reset at midnight.
 * `key` is the date they belong to, so a stale day never shows as progress.
 */
export interface DayCounters {
  key: string
  cards: number
  correct: number
  xp: number
  /** quest ids already paid out today, so a bar reaching 100% never pays twice */
  quests: string[]
  /** true once today's full Bugun goal has paid its +1 bonus hint */
  goalPaid?: boolean
}

/** Which AI engine the learner chose in Settings (the server falls back on its own). */
export type EngineChoice = 'auto' | 'gemini' | 'upstage' | 'openrouter' | 'workers_ai'

/** A word the AI Ustoz agent made for this learner — it lives in the SRS deck like the rest. */
export interface CustomWord {
  id: string
  ko: string
  ro: string
  uz: string
  ko_ex: string
  uz_ex: string
  level: 1 | 2 | 3
  unit: string
  at: number
}

/** v21 · the Reader's own preferences and the last book the learner was reading (Continue Reading card). */
export interface ReaderLast {
  ref: string
  title_ko: string
  title_uz: string
  title_en: string
  sectionIndex: number
  sectionCount: number
  percent: number
  at: number
}

export type ReaderMode = 'pages' | 'scroll'
export type ReaderFace = 'serif' | 'sans'
export type ReaderLine = 'compact' | 'normal' | 'relaxed'

export interface ReaderPrefs {
  theme?: 'day' | 'sepia' | 'night'
  fontScale?: 1 | 2 | 3 | 4
  /** v22 · Kindle-style reading mode: paginated Pages (default) or continuous Scroll */
  mode?: ReaderMode
  /** v22 · Serif (book prose) or Sans (UI face) */
  font?: ReaderFace
  /** v22 · line spacing: compact / normal / relaxed */
  lineSpacing?: ReaderLine
  last?: ReaderLast | null
}

export interface AppState {
  version: 1
  tier: Tier
  script: 'latin' | 'cyrillic'
  startedAt: string
  days: Record<string, DayRecord>
  srs: Record<string, SrsCard>
  responses: Response[]
  mistakes: Mistake[]
  traps: Record<string, { right: number; wrong: number }>
  exams: ExamRun[]
  orals: OralRun[]
  speaks: SpeakRun[]
  peeks: Record<string, { date: string; used: number }>
  writing: Record<string, boolean>
  /** flashcards created by the AI agent and added to the deck */
  custom: Record<string, CustomWord>
  seenIntro: boolean
  /** where the learner was last working — the Netflix-style resume hero reads this */
  resume: ResumeSlot | null
  /** story cards already seen, per day key */
  stories: Record<string, string[]>
  /** Korean with Uzbek glosses (true) or Korean only (false) */
  bilingual: boolean
  /** the KIIP stage the placement test pointed at (0–5), null before it has been taken */
  stage: number | null
  /** audio speed for every word and dialogue line */
  audioRate: 0.8 | 1 | 1.2
  /** AI engine choice */
  engine: EngineChoice
  /** «Oʻzbekcha» (uz) or «한국어 + Oʻzbekcha» (both) — see Settings */
  lang: 'uz' | 'both'
  /**
   * The interface language (`uz` | `en`). Chosen on the landing page before an account exists and
   * carried through sign-up, onboarding and the signed-in app; changeable in Settings at any time.
   */
  uiLang: UiLang
  /** The track the whole app is focused on: General Korean, TOPIK I & II or KIIP. */
  track: StudyTrack
  /** Completed 0% (Hangul) lessons, by lesson id. */
  hangul: Record<string, boolean>
  /** Per-video study notes, by video id — saved locally and in /api/sync. */
  videoNotes: Record<string, { text: string; at: number }>
  /** Best post-video quiz result per video, in percent. */
  videoQuiz: Record<string, { best: number; at: number }>
  /** every XP the learner has ever earned */
  xp: number
  /** XP per day key, so the streak survives a day with no checklist step */
  xpDays: Record<string, number>
  /** today's counters and quest payouts */
  day: DayCounters
  /** daily + earned Maslahat (hint) balance, reset on the KST date */
  hints: HintState
  /** v12 — endowed progress: the 15% head-start from finishing Onboarding */
  headStart: boolean
  /** daily reminder-time commitment chosen in Onboarding («20:00»), null when not set */
  reminderTime: string | null
  /** Streak Freeze shields and the days they covered */
  freezes: number
  freezeDays: string[]
  freezeSpent: number
  /** Life-in-Korea micro-tracks finished, by track key */
  micro: Record<string, boolean>
  /** Audio Studio lessons finished (lesson id → timestamp) and the last one opened */
  audioDone: Record<string, number>
  audioBookmark: string | null
  /** the last mystery bonus, so a toast can replay it after a re-render */
  lastMystery: { kind: string; amount: number; at: number } | null
  /** Hangeul Typing Sprint personal best (words typed in 60 seconds) */
  typingBest: number
  /** v21 · Library & Reader: paper theme, font size, last-read book */
  reader: ReaderPrefs
}

/** The last place the learner worked, enough to offer «Davom ettirish». */
export interface ResumeSlot {
  route: string
  title_ko: string
  title_uz: string
  meta: string
  /** optional id inside the section, e.g. which dialogue scenario */
  ref?: string
  at: number
}

const KEY = 'kiip-uz.p2.v1'

export const todayKey = (d = new Date()): string => {
  const off = d.getTime() - d.getTimezoneOffset() * 60000
  return new Date(off).toISOString().slice(0, 10)
}

const initial = (): AppState => ({
  version: 1,
  tier: 'core',
  script: 'latin',
  startedAt: todayKey(),
  days: {},
  srs: {},
  responses: [],
  mistakes: [],
  traps: {},
  exams: [],
  orals: [],
  speaks: [],
  peeks: {},
  writing: {},
  custom: {},
  seenIntro: false,
  resume: null,
  stories: {},
  bilingual: true,
  stage: null,
  audioRate: 1,
  engine: 'auto',
  lang: 'both',
  uiLang: 'uz',
  track: 'general',
  hangul: {},
  videoNotes: {},
  videoQuiz: {},
  xp: 0,
  xpDays: {},
  day: { key: todayKey(), cards: 0, correct: 0, xp: 0, quests: [] },
  hints: freshHints(kstDayKey()),
  headStart: false,
  reminderTime: null,
  freezes: 1,
  freezeDays: [],
  freezeSpent: 0,
  micro: {},
  audioDone: {},
  audioBookmark: null,
  lastMystery: null,
  typingBest: 0,
  reader: { theme: 'day', fontScale: 2, mode: 'pages', font: 'serif', lineSpacing: 'normal', last: null },
})

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initial()
    const parsed = JSON.parse(raw) as AppState
    if (parsed.version !== 1) return initial()
    const base = initial()
    return { ...base, ...parsed, hints: rollHints(parsed.hints), reader: { ...base.reader, ...(parsed.reader ?? {}) } }
  } catch {
    return initial()
  }
}

/** When every step of today's plan is ticked, pay one bonus hint — once per day. */
function goalBonus(done: string[], tier: Tier, day: DayCounters): { day: DayCounters; earned: number } {
  const steps = planOf(tier).steps
  const allDone = steps.length > 0 && steps.every((st) => done.includes(st.id))
  if (!allDone || day.goalPaid) return { day, earned: 0 }
  return { day: { ...day, goalPaid: true }, earned: 1 }
}

let state: AppState = load()
const listeners = new Set<() => void>()

/** `<html lang>` follows the interface language, so the browser and screen readers agree with it. */
function applyDocumentLang(lang: UiLang) {
  try {
    document.documentElement.lang = lang === 'en' ? 'en' : 'uz'
  } catch {
    /* a locked document: the interface still follows the store */
  }
}
applyDocumentLang(state.uiLang)

function commit(next: AppState) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage full or blocked — the app still works in memory */
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useApp = (): AppState => useSyncExternalStore(subscribe, () => state, () => state)

/** Subscribe outside React — the cloud sync does this to push every change. */
export const subscribeState = subscribe

export const getState = (): AppState => state

// ── actions ────────────────────────────────────────────────────────────────

export const actions = {
  setTier(tier: Tier) {
    commit({ ...state, tier })
  },

  /** Today's counters, reset when the calendar day has moved on. */
  dayNow(): DayCounters {
    const key = todayKey()
    return state.day.key === key ? state.day : { key, cards: 0, correct: 0, xp: 0, quests: [] }
  },

  /**
   * XP for one finished piece of work. Also rolls today's counters, which the quests read, and pays
   * a quest the moment its bar fills — once, at the moment it fills, never again for that day.
   */
  award(input: { xp?: number; cards?: number; correct?: number }) {
    const key = todayKey()
    const base = actions.dayNow()
    const day: DayCounters = {
      ...base,
      cards: base.cards + (input.cards ?? 0),
      correct: base.correct + (input.correct ?? 0),
      xp: base.xp + (input.xp ?? 0),
    }
    const counters = { cards: day.cards, correct: day.correct, steps: state.days[key]?.done.length ?? 0 }
    const earned = newlyPaid(counters, day.quests)
    const gained = earned.map((q) => q.id)
    let hints = rollHints(state.hints)
    if (gained.length > 0) {
      day.quests = [...day.quests, ...gained]
      day.xp += questXp(gained)
      hints = addBonus(hints, gained.length)
    }
    const xp = state.xp + day.xp - base.xp
    commit({
      ...state,
      xp,
      day,
      xpDays: { ...state.xpDays, [key]: (state.xpDays[key] ?? 0) + (day.xp - base.xp) },
      hints,
    })
    actions.reconcileFreeze()
    if (gained.length > 0) {
      emitHintEvent({
        kind: 'earned',
        amount: gained.length,
        text: `+${gained.length} maslahat — kunlik vazifa bajarildi!`,
      })
    }
    return { xp: day.xp - base.xp, quests: gained, hints: gained.length }
  },

  /** The rolled hint balance for today (without committing). */
  hintsNow(): HintState {
    return rollHints(state.hints)
  },

  /** Spend one hint — daily allowance first, then bonus. Returns false when empty. */
  spendHint(): boolean {
    const cur = rollHints(state.hints)
    const next = spendOneHint(cur)
    if (!next) {
      emitHintEvent({ kind: 'empty', text: HINT_EMPTY_MSG })
      return false
    }
    commit({ ...state, hints: next.state })
    return true
  },

  /** Add earned bonus hints (carry over) and toast the reward. */
  addBonusHints(n: number, reason: string): number {
    const add = Math.max(0, Math.floor(n))
    if (add <= 0) return 0
    const cur = rollHints(state.hints)
    commit({ ...state, hints: addBonus(cur, add) })
    emitHintEvent({ kind: 'earned', amount: add, text: `+${add} maslahat — ${reason}` })
    return add
  },

  /** A finished mock pays bonus hints for a high score (≥80% → +1, ≥90% → +2). */
  awardHintsForScore(pct: number, label = 'test natijasi'): number {
    const n = hintsForScore(pct)
    if (n <= 0) return 0
    return actions.addBonusHints(n, `${label} · ${Math.round(pct)}%`)
  },

  setScript(script: 'latin' | 'cyrillic') {
    commit({ ...state, script })
  },

  markIntro() {
    if (state.seenIntro) return
    commit({ ...state, seenIntro: true })
  },

  toggleStep(stepId: string, target: number) {
    const day = todayKey()
    const rec = state.days[day] ?? { done: [], target }
    const done = rec.done.includes(stepId)
      ? rec.done.filter((s) => s !== stepId)
      : [...rec.done, stepId]
    const res = goalBonus(done, state.tier, actions.dayNow())
    let hints = rollHints(state.hints)
    if (res.earned) hints = addBonus(hints, res.earned)
    commit({
      ...state,
      days: { ...state.days, [day]: { done, target } },
      day: res.earned ? res.day : state.day,
      hints,
    })
    if (res.earned) {
      emitHintEvent({ kind: 'earned', amount: res.earned, text: '+1 maslahat — bugungi maqsad 100% bajarildi!' })
    }
    actions.reconcileFreeze()
  },

  completeStep(stepId: string, target: number) {
    const day = todayKey()
    const rec = state.days[day] ?? { done: [], target }
    if (rec.done.includes(stepId)) return
    const done = [...rec.done, stepId]
    const res = goalBonus(done, state.tier, actions.dayNow())
    let hints = rollHints(state.hints)
    if (res.earned) hints = addBonus(hints, res.earned)
    commit({
      ...state,
      days: { ...state.days, [day]: { done, target } },
      day: res.earned ? res.day : state.day,
      hints,
    })
    if (res.earned) {
      emitHintEvent({ kind: 'earned', amount: res.earned, text: '+1 maslahat — bugungi maqsad 100% bajarildi!' })
    }
    actions.reconcileFreeze()
  },

  record(r: Omit<Response, 'at'>) {
    const responses = [...state.responses, { ...r, at: Date.now() }].slice(-600)
    commit({ ...state, responses })
  },

  addMistake(m: Omit<Mistake, 'at' | 'count'>) {
    const found = state.mistakes.find((x) => x.id === m.id)
    const mistakes = found
      ? state.mistakes.map((x) => (x.id === m.id ? { ...x, count: x.count + 1, at: Date.now() } : x))
      : [{ ...m, count: 1, at: Date.now() }, ...state.mistakes]
    commit({ ...state, mistakes })
  },

  resolveMistake(id: string) {
    commit({ ...state, mistakes: state.mistakes.filter((m) => m.id !== id) })
  },

  clearMistakes() {
    commit({ ...state, mistakes: [] })
  },

  gradeWord(id: string, grade: 'again' | 'hard' | 'good') {
    const now = Date.now()
    const card: SrsCard = state.srs[id] ?? { due: now, interval: 0, reps: 0, lapses: 0, ease: 2.3, last: 0 }
    let next: SrsCard
    if (grade === 'again') {
      next = { ...card, due: now + 10 * 60_000, interval: 0, reps: 0, lapses: card.lapses + 1, last: now }
    } else if (grade === 'hard') {
      // «Qiyin» stays on the current rung of the 1·3·7·14·30 ladder (never below 1 day).
      const interval = card.interval > 0 ? Math.min(30, Math.max(1, Math.round(card.interval))) : 1
      next = { ...card, due: now + interval * 86_400_000, interval, reps: card.reps + 1, last: now }
    } else {
      // «Yodladim» climbs the 1 · 3 · 7 · 14 · 30-day ladder one rung per recall.
      const interval = srsGoodInterval(card.reps)
      next = { ...card, due: now + interval * 86_400_000, interval, reps: card.reps + 1, last: now }
    }
    commit({ ...state, srs: { ...state.srs, [id]: next } })
  },

  addTrapResult(id: string, right: boolean) {
    const prev = state.traps[id] ?? { right: 0, wrong: 0 }
    commit({
      ...state,
      traps: { ...state.traps, [id]: right ? { ...prev, right: prev.right + 1 } : { ...prev, wrong: prev.wrong + 1 } },
    })
  },

  addExam(run: Omit<ExamRun, 'at'>) {
    commit({ ...state, exams: [...state.exams, { ...run, at: Date.now() }].slice(-40) })
  },

  addOral(run: Omit<OralRun, 'at'>) {
    commit({ ...state, orals: [...state.orals, { ...run, at: Date.now() }].slice(-40) })
  },

  addSpeak(run: Omit<SpeakRun, 'at'>) {
    commit({ ...state, speaks: [...state.speaks, { ...run, at: Date.now() }].slice(-40) })
  },

  usePeek(passageId: string) {
    const day = todayKey()
    const prev = state.peeks[passageId]
    const used = prev && prev.date === day ? prev.used + 1 : 1
    commit({ ...state, peeks: { ...state.peeks, [passageId]: { date: day, used } } })
  },

  markWriting(id: string) {
    commit({ ...state, writing: { ...state.writing, [id]: true } })
  },

  /** Check or uncheck a daily step — used by the agent and the sync sheet. */
  setChecklist(stepId: string, done: boolean, target: number) {
    const day = todayKey()
    const rec = state.days[day] ?? { done: [], target }
    const has = rec.done.includes(stepId)
    if (done === has) return
    const nextDone = done ? [...rec.done, stepId] : rec.done.filter((s) => s !== stepId)
    const res = goalBonus(nextDone, state.tier, actions.dayNow())
    let hints = rollHints(state.hints)
    if (res.earned) hints = addBonus(hints, res.earned)
    commit({
      ...state,
      days: { ...state.days, [day]: { done: nextDone, target } },
      day: res.earned ? res.day : state.day,
      hints,
    })
    if (res.earned) {
      emitHintEvent({ kind: 'earned', amount: res.earned, text: '+1 maslahat — bugungi maqsad 100% bajarildi!' })
    }
  },

  /** Put an AI-made word into the deck, due now, so it is asked at once. */
  addCustomWord(word: { ko: string; ro?: string; uz: string; example_ko?: string; example_uz?: string; level?: 1 | 2 | 3; unit?: string }) {
    const ko = word.ko.trim()
    if (!ko) return null
    const existing = Object.values(state.custom).find((w) => w.ko === ko)
    if (existing) return existing.id
    const id = `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const card: CustomWord = {
      id,
      ko,
      ro: word.ro ?? '',
      uz: word.uz.trim(),
      ko_ex: word.example_ko ?? '',
      uz_ex: word.example_uz ?? '',
      level: word.level ?? 2,
      unit: word.unit ?? '',
      at: Date.now(),
    }
    const now = Date.now()
    commit({
      ...state,
      custom: { ...state.custom, [id]: card },
      srs: { ...state.srs, [id]: { due: now, interval: 0, reps: 0, lapses: 0, ease: 2.3, last: 0 } },
    })
    return id
  },

  /** Adopt the state pulled from D1 (another device's progress). */
  replaceState(next: Partial<AppState>) {
    if (!next || typeof next !== 'object') return
    commit({ ...initial(), ...next, version: 1, hints: rollHints(next.hints) })
  },

  /** Remember where the learner is, for «Davom ettirish» on Bugun. */
  setResume(slot: Omit<ResumeSlot, 'at'>) {
    commit({ ...state, resume: { ...slot, at: Date.now() } })
  },

  markStory(id: string) {
    const day = todayKey()
    const seen = state.stories[day] ?? []
    if (seen.includes(id)) return
    commit({ ...state, stories: { ...state.stories, [day]: [...seen, id] } })
  },

  setBilingual(bilingual: boolean) {
    commit({ ...state, bilingual })
  },

  setAudioRate(audioRate: 0.8 | 1 | 1.2) {
    commit({ ...state, audioRate })
  },

  setEngine(engine: EngineChoice) {
    commit({ ...state, engine })
  },

  setLang(lang: 'uz' | 'both') {
    commit({ ...state, lang, bilingual: true })
  },

  /** «Oʻzbekcha / English» — the whole interface, and the AI Ustoz reply language, follow it. */
  setUiLang(uiLang: UiLang) {
    applyDocumentLang(uiLang)
    commit({ ...state, uiLang })
  },

  /** Focus the app on one track (General Korean / TOPIK / KIIP). */
  setTrack(track: StudyTrack) {
    commit({ ...state, track })
  },

  /** A 0% (Hangul) lesson finished. */
  markHangul(id: string) {
    if (state.hangul[id]) return
    commit({ ...state, hangul: { ...state.hangul, [id]: true } })
  },

  /** Save one video lesson's notes. */
  setVideoNote(id: string, text: string) {
    commit({ ...state, videoNotes: { ...state.videoNotes, [id]: { text, at: Date.now() } } })
  },

  /** Remember the best post-video quiz percentage. */
  setVideoQuizBest(id: string, best: number) {
    const prev = state.videoQuiz[id]?.best ?? 0
    if (best <= prev) return
    commit({ ...state, videoQuiz: { ...state.videoQuiz, [id]: { best, at: Date.now() } } })
  },

  /** v12 — finish Onboarding: claim the endowed 15% head-start once. */
  grantEndowed() {
    if (state.headStart) return
    commit({ ...state, headStart: true, freezes: Math.max(1, state.freezes) })
  },

  /** Daily reminder-time commitment chosen in Onboarding. */
  setReminder(reminderTime: string | null) {
    commit({ ...state, reminderTime })
  },

  /** One Life-in-Korea micro-track finished. */
  completeMicro(key: string) {
    if (state.micro[key]) return
    commit({ ...state, micro: { ...state.micro, [key]: true } })
  },

  /** An Audio Studio lesson finished; remembers where the learner left off. */
  markAudioDone(id: string) {
    commit({ ...state, audioDone: { ...state.audioDone, [id]: Date.now() }, audioBookmark: id })
  },

  setAudioBookmark(id: string | null) {
    commit({ ...state, audioBookmark: id })
  },

  setTypingBest(score: number) {
    if (score <= (state.typingBest ?? 0)) return
    commit({ ...state, typingBest: score })
  },

  /** v21 · Reader paper theme (Day / Sepia / Night). */
  setReaderTheme(theme: 'day' | 'sepia' | 'night') {
    commit({ ...state, reader: { ...(state.reader ?? {}), theme } })
  },

  /** v21 · Reader font step (1 = 15px … 4 = 21px). */
  setReaderFont(fontScale: 1 | 2 | 3 | 4) {
    commit({ ...state, reader: { ...(state.reader ?? {}), fontScale } })
  },

  /** v22 · Kindle-style reading mode — paginated Pages (default) or Scroll. */
  setReaderMode(mode: ReaderMode) {
    commit({ ...state, reader: { ...(state.reader ?? {}), mode } })
  },

  /** v22 · Reader typeface — Serif or Sans. */
  setReaderFace(font: ReaderFace) {
    commit({ ...state, reader: { ...(state.reader ?? {}), font } })
  },

  /** v22 · Reader line spacing — compact / normal / relaxed. */
  setReaderLine(lineSpacing: ReaderLine) {
    commit({ ...state, reader: { ...(state.reader ?? {}), lineSpacing } })
  },

  /** v21 · remember the last-read book for the Bugun Continue Reading card and Library hero. */
  setReaderLast(last: Omit<ReaderLast, 'at'> | null) {
    commit({ ...state, reader: { ...(state.reader ?? {}), last: last ? { ...last, at: Date.now() } : null } })
  },

  /**
   * Variable reward: after real work a mystery bonus may drop (+XP or +1 hint).
   * Returns what dropped so the caller can toast it.
   */
  awardMystery(): MysteryReward {
    const reward = rollMystery()
    if (reward.kind === 'none') return reward
    if (reward.kind === 'hint') {
      actions.addBonusHints(reward.amount, reward.label_uz.toLocaleLowerCase())
      commit({ ...state, lastMystery: { kind: 'hint', amount: reward.amount, at: Date.now() } })
      return reward
    }
    actions.award({ xp: reward.amount })
    commit({ ...state, lastMystery: { kind: 'xp', amount: reward.amount, at: Date.now() } })
    return reward
  },

  /** Boot/after-work: cover one missed day with a Streak Freeze and earn a new one every 7 days. */
  reconcileFreeze() {
    const today = todayKey()
    const isActive = (key: string) => (state.days[key]?.done.length ?? 0) > 0 || (state.xpDays[key] ?? 0) > 0
    const res = applyStreakFreeze(isActive, today, state.freezes, state.freezeDays ?? [])
    let { freezes, freezeDays } = res
    let freezeSpent = state.freezeSpent ?? 0
    const streak = isActive(today) ? streakWithFreeze(isActive, today, freezeDays) : 0
    const earned = freezesEarned(streak, freezeSpent)
    if (earned > 0 && freezes < MAX_FREEZES) {
      freezes += earned
      freezeSpent += earned
    }
    if (freezes !== state.freezes || freezeDays !== state.freezeDays || freezeSpent !== state.freezeSpent) {
      commit({ ...state, freezes, freezeDays, freezeSpent })
    }
  },

  /** Adopt the placement result (server or just taken): the stage and the daily target together. */
  adoptPlacement(stage: number, tier: Tier) {
    commit({ ...state, stage, tier })
  },

  reset() {
    commit(initial())
  },

  /** Settings → Hisob → «Progressni tozalash»: every record, card and score, but keep the account. */
  resetProgress() {
    commit({
      ...initial(),
      stage: state.stage,
      tier: state.tier,
      engine: state.engine,
      audioRate: state.audioRate,
      bilingual: state.bilingual,
      uiLang: state.uiLang,
      track: state.track,
      seenIntro: true,
    })
  },
}

// ── selectors ──────────────────────────────────────────────────────────────

export const today = (s: AppState = state): DayRecord =>
  s.days[todayKey()] ?? { done: [], target: 45 }

/** consecutive days with at least one completed step or one finished lesson, ending today (or yesterday) */
export function streakDays(s: AppState = state): number {
  const isActive = (key: string) => (s.days[key]?.done.length ?? 0) > 0 || (s.xpDays[key] ?? 0) > 0
  return streakWithFreeze(isActive, todayKey(), s.freezeDays ?? [])
}

/** Total speaking seconds recorded, rounded into leaderboard minutes. */
export function speakingMinutes(s: AppState = state): number {
  const total = (s.speaks ?? []).reduce((sum, run) => sum + (Number(run.seconds) || 0), 0)
  return Math.round(total / 60)
}

/** The top due word cards (ko + uz), for the Telegram bot's /review and the sync payload. */
export function dueWordsPayload(s: AppState = state, max = 8): { ko: string; uz: string }[] {
  const due = new Set(dueCards(s))
  if (due.size === 0) return []
  const deck: { id: string; ko: string; uz: string }[] = [
    ...Object.values(s.custom).map((c) => ({ id: c.id, ko: c.ko, uz: c.uz })),
    ...WORDS.map((w) => ({ id: w.id, ko: w.ko, uz: w.uz })),
  ]
  return deck.filter((w) => due.has(w.id)).slice(0, max).map((w) => ({ ko: w.ko, uz: w.uz }))
}

/** The Mob/API stats payload the Jamoa leaderboard and the Telegram bot read. */
export function statsPayload(s: AppState = state) {
  return { streak: streakDays(s), speakMinutes: speakingMinutes(s), xp: s.xp, dueWords: dueWordsPayload(s) }
}

/* ── daily quests (Duolingo-style: three small goals, each with its own XP) ─── */

/** How far a quest has come today — read by the Bugun checklist and the control panel. */
export function questProgress(id: QuestId, s: AppState = state): number {
  const d = s.day.key === todayKey() ? s.day : { key: todayKey(), cards: 0, correct: 0, xp: 0, quests: [] }
  return Math.min(
    QUESTS.find((q) => q.id === id)?.target ?? 0,
    id === 'cards' ? d.cards : id === 'correct' ? d.correct : (s.days[todayKey()]?.done.length ?? 0),
  )
}

/** The day's three quests with their live progress and whether each has paid out. */
export function questsOf(s: AppState = state) {
  const d = s.day.key === todayKey() ? s.day : { key: todayKey(), cards: 0, correct: 0, xp: 0, quests: [] }
  return questsWith(
    { cards: d.cards, correct: d.correct, steps: s.days[todayKey()]?.done.length ?? 0 },
    d.quests,
  )
}

export function xpToday(s: AppState = state): number {
  return s.day.key === todayKey() ? s.day.xp : 0
}

/** Today's rolled Maslahat balance — what the pill and the spend button read. */
export const hintsOf = (s: AppState = state): HintState => rollHints(s.hints)
export const totalHintsOf = (s: AppState = state): number => {
  const h = hintsOf(s)
  return h.daily + h.bonus
}

export function dayNumber(s: AppState = state): number {
  const start = new Date(s.startedAt + 'T00:00:00')
  const diff = Math.floor((Date.now() - start.getTime()) / 86_400_000)
  return Math.max(1, diff + 1)
}

export function dueCards(s: AppState = state): string[] {
  const now = Date.now()
  return Object.entries(s.srs)
    .filter(([, c]) => c.due <= now)
    .map(([id]) => id)
}

export function masteryOf(s: AppState, wordId: string): number {
  const c = s.srs[wordId]
  if (!c) return 0
  if (c.reps === 0) return 1
  return Math.min(3, Math.max(1, Math.ceil(c.reps / 2)) + (c.interval >= 21 ? 1 : 0))
}
