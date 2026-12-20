import type { StudyTrack, Tier } from './store'

export type StepRoute =
  | 'sozlar'
  | 'grammatika'
  | 'oqish'
  | 'gapirish'
  | 'xatolar'
  | 'materiallar'
  | 'suhbat'
  | 'sinov'
  | 'video'
  | 'boshlash'
  | 'audio'
  | 'micro'
  | 'writing'
  | 'typing'
  | 'kutubxona'
  | 'kitob'

export interface Step {
  id: string
  title: string
  meta: string
  minutes: number
  route: StepRoute
  icon: 'cards' | 'layers' | 'pen' | 'mic' | 'book' | 'play' | 'timer' | 'notebook'
  /** v16.3 — minute-by-minute pacing inside the daily goal: the step fills [from, to) of today's minutes */
  from: number
  to: number
  /** XP target for finishing this step (sums to the tier's xpTarget) */
  xp: number
}

export interface TierPlan {
  key: Tier
  label: string
  minutes: number
  /** v16.3 — the day's XP target for this goal (45m → 50, 80m → 90, 120m → 140) */
  xpTarget: number
  steps: Step[]
}

type StepSeed = Pick<Step, 'title' | 'meta' | 'route' | 'icon'>

const BASE_IDS = ['takrorlash', 'yangi', 'grammatika', 'yozma'] as const
const STANDARD_IDS = ['oqish', 'video'] as const
const FULL_IDS = ['sinov', 'xatolar'] as const

/** Every tier's steps add up exactly: core 45 · standard 80 · full 120 minutes. */
export const STEP_MINUTES: Record<string, number> = {
  takrorlash: 10,
  yangi: 10,
  grammatika: 15,
  yozma: 10,
  oqish: 15,
  video: 20,
  sinov: 20,
  xatolar: 20,
}

export const TIER_XP_TARGET: Record<Tier, number> = { core: 50, standard: 90, full: 140 }

/** Same step ids in every track (today's checklist & XP bonus stay compatible), tailored copy & route per track. */
const STEP_COPY: Record<StudyTrack, Record<string, StepSeed>> = {
  general: {
    takrorlash: { title: 'Takrorlash', meta: '20 karta', route: 'sozlar', icon: 'cards' },
    yangi: { title: "Yangi so'z", meta: "12 so'z", route: 'sozlar', icon: 'layers' },
    grammatika: { title: 'Grammatika', meta: '8 mashq', route: 'grammatika', icon: 'pen' },
    yozma: { title: 'Yozma va gapirish', meta: '1 + 2', route: 'gapirish', icon: 'mic' },
    oqish: { title: "O'qish", meta: '1 matn', route: 'oqish', icon: 'book' },
    video: { title: 'Video dars', meta: '1 dars', route: 'video', icon: 'play' },
    sinov: { title: 'Sinov', meta: '10 savol', route: 'sinov', icon: 'timer' },
    xatolar: { title: 'Xatolar takrori', meta: '8 xato', route: 'xatolar', icon: 'notebook' },
  },
  topik: {
    takrorlash: { title: 'Takrorlash', meta: '20 ta TOPIK karta', route: 'sozlar', icon: 'cards' },
    yangi: { title: "Yangi so'z", meta: "12 ta TOPIK so‘z", route: 'sozlar', icon: 'layers' },
    grammatika: { title: 'Grammatika', meta: '8 ta TOPIK 문법', route: 'grammatika', icon: 'pen' },
    yozma: { title: 'Yozma va gapirish', meta: 'TOPIK II 쓰기 1 + 말하기 2', route: 'gapirish', icon: 'mic' },
    oqish: { title: "O'qish", meta: 'TOPIK 읽기 1 matn', route: 'oqish', icon: 'book' },
    video: { title: 'Video dars', meta: 'TOPIK 1 video dars', route: 'video', icon: 'play' },
    sinov: { title: 'Sinov', meta: 'TOPIK 10 savol', route: 'sinov', icon: 'timer' },
    xatolar: { title: 'Xatolar takrori', meta: '8 xato', route: 'xatolar', icon: 'notebook' },
  },
  kiip: {
    takrorlash: { title: 'Takrorlash', meta: '20 ta KIIP karta', route: 'sozlar', icon: 'cards' },
    yangi: { title: "Yangi so'z", meta: "12 ta KIIP so‘z", route: 'sozlar', icon: 'layers' },
    grammatika: { title: 'Grammatika', meta: '8 ta KIIP 문법', route: 'grammatika', icon: 'pen' },
    yozma: { title: 'KIIP yozma va og‘zaki', meta: 'KIIP yozma 75 · og‘zaki 25', route: 'gapirish', icon: 'mic' },
    oqish: { title: "O'qish", meta: 'KIIP 읽기 1 matn', route: 'oqish', icon: 'book' },
    video: { title: 'Rasmiy video', meta: 'KIIP 1 rasmiy dars', route: 'video', icon: 'play' },
    sinov: { title: 'Sinov', meta: 'KIIP 10 savol', route: 'sinov', icon: 'timer' },
    xatolar: { title: 'Xatolar takrori', meta: '8 xato', route: 'xatolar', icon: 'notebook' },
  },
}

const TIER_LABEL: Record<Tier, string> = { core: 'Asosiy', standard: 'Standart', full: 'To‘liq' }

const seedStep = (id: string, seed: StepSeed, from: number): Step => ({
  id,
  title: seed.title,
  meta: seed.meta,
  route: seed.route,
  icon: seed.icon,
  minutes: STEP_MINUTES[id],
  from,
  to: from + STEP_MINUTES[id],
  xp: 0,
})

const built = (tier: Tier, track: StudyTrack): Step[] => {
  const ids: string[] = tier === 'core' ? [...BASE_IDS] : tier === 'standard' ? [...BASE_IDS, ...STANDARD_IDS] : [...BASE_IDS, ...STANDARD_IDS, ...FULL_IDS]
  const copy = STEP_COPY[track] ?? STEP_COPY.general
  let cursor = 0
  const steps = ids.map((id) => {
    const st = seedStep(id, copy[id], cursor)
    cursor = st.to
    return st
  })
  const total = steps.reduce((n, st) => n + st.minutes, 0)
  const xpTarget = TIER_XP_TARGET[tier]
  let assigned = 0
  steps.forEach((st, i) => {
    const xp = i === steps.length - 1 ? xpTarget - assigned : Math.round((xpTarget * st.minutes) / total)
    st.xp = xp
    assigned += xp
  })
  return steps
}

/** Static tier metadata (kept for printouts & tests); planOf(tier, track) is the live, track-tailored plan. */
export const TIERS: TierPlan[] = (['core', 'standard', 'full'] as Tier[]).map((tier) => {
  const steps = built(tier, 'general')
  return { key: tier, label: TIER_LABEL[tier], minutes: steps[steps.length - 1].to, xpTarget: TIER_XP_TARGET[tier], steps }
})

/**
 * v16.3 · the daily plan for a goal (45 / 80 / 120 min) tailored to the learner's active track:
 * every step carries its minute window [from, to), its task for that track, and its XP share.
 * Totals always equal the goal minutes and the tier's XP target.
 */
export const planOf = (tier: Tier, track: StudyTrack = 'general'): TierPlan => {
  const steps = built(tier, track)
  return {
    key: tier,
    label: TIER_LABEL[tier],
    minutes: steps[steps.length - 1]?.to ?? 0,
    xpTarget: TIER_XP_TARGET[tier],
    steps,
  }
}

/** What the resume hero shows for each place the learner can be. */
export const RESUME_LABEL: Record<string, { title_ko: string; title_uz: string; meta: string }> = {
  sozlar: { title_ko: '오늘의 단어', title_uz: "Kunlik so'zlar", meta: 'SRS · 20 karta' },
  grammatika: { title_ko: '문법 연습', title_uz: 'Grammatika mashqi', meta: '8 qo‘shimcha' },
  oqish: { title_ko: '읽기 연습', title_uz: "O'qish mashqi", meta: '1 matn · 3 peek' },
  gapirish: { title_ko: '말하기 연습', title_uz: 'Gapirish mashqi', meta: '2 topshiriq' },
  xatolar: { title_ko: '오답 노트', title_uz: 'Xatolar daftari', meta: 'takrorlash' },
  materiallar: { title_ko: '공식 영상', title_uz: 'Materiallar', meta: '30 video · 6 varaqa' },
  suhbat: { title_ko: '식당 전화 예약', title_uz: 'Suhbat mashqi', meta: 'roleplay' },
  sinov: { title_ko: '모의고사', title_uz: 'Sinov', meta: '100 ballik' },
  video: { title_ko: '공식 영상', title_uz: 'Rasmiy video', meta: '초급2 9과' },
  boshlash: { title_ko: '한글 기초', title_uz: 'Hangul asoslari', meta: '0% · 7 dars' },
  audio: { title_ko: '듣기 수업', title_uz: 'Ovozli dars', meta: 'Qulflangan ekran · audio' },
  micro: { title_ko: '한국 생활', title_uz: 'Hayot Koreyada', meta: '8 mikro-yo‘nalish' },
  writing: { title_ko: '쓰기 교정', title_uz: 'Yozma tekshiruv', meta: 'TOPIK II · AI Ustoz' },
  typing: { title_ko: '한글 타자', title_uz: 'Hangul typing', meta: '60 soniya sprint' },
  kutubxona: { title_ko: '책방', title_uz: 'Kutubxona', meta: 'Kitoblar · L0–L5 · PDF' },
  kitob: { title_ko: '읽기', title_uz: "O'qish", meta: 'AI xulosa · kartochkalar' },
  print: { title_ko: '오늘의 학습지', title_uz: 'Kunlik varaq', meta: 'PDF' },
}

export interface RoadmapLevel {
  n: number
  name: string
  threshold: number | null
  state: 'done' | 'now' | 'next' | 'locked'
}

export const ROADMAP: RoadmapLevel[] = [
  { n: 1, name: 'Boshlang‘ich', threshold: null, state: 'done' },
  { n: 2, name: '초급 1', threshold: null, state: 'done' },
  { n: 3, name: '초급 2', threshold: null, state: 'now' },
  { n: 4, name: '중급 1', threshold: 61, state: 'next' },
  { n: 5, name: '한국사회이해', threshold: 81, state: 'locked' },
]
