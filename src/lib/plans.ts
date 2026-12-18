import type { Tier } from './store'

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

export interface Step {
  id: string
  title: string
  meta: string
  minutes: number
  route: StepRoute
  icon: 'cards' | 'layers' | 'pen' | 'mic' | 'book' | 'play' | 'timer' | 'notebook'
}

export interface TierPlan {
  key: Tier
  label: string
  minutes: number
  steps: Step[]
}

const BASE: Step[] = [
  { id: 'takrorlash', title: 'Takrorlash', meta: '20 karta', minutes: 10, route: 'sozlar', icon: 'cards' },
  { id: 'yangi', title: "Yangi so'z", meta: "12 so'z", minutes: 10, route: 'sozlar', icon: 'layers' },
  { id: 'grammatika', title: 'Grammatika', meta: '8 mashq', minutes: 15, route: 'grammatika', icon: 'pen' },
  { id: 'yozma', title: 'Yozma va gapirish', meta: '1 + 2', minutes: 10, route: 'gapirish', icon: 'mic' },
]

const STANDARD_EXTRA: Step[] = [
  { id: 'oqish', title: "O'qish", meta: '1 matn', minutes: 15, route: 'oqish', icon: 'book' },
  { id: 'video', title: 'Rasmiy video', meta: '1 dars', minutes: 20, route: 'video', icon: 'play' },
]

const FULL_EXTRA: Step[] = [
  { id: 'sinov', title: 'Sinov', meta: '10 savol', minutes: 20, route: 'sinov', icon: 'timer' },
  { id: 'xatolar', title: 'Xatolar takrori', meta: '8 xato', minutes: 20, route: 'xatolar', icon: 'notebook' },
]

export const TIERS: TierPlan[] = [
  { key: 'core', label: 'Asosiy', minutes: 45, steps: BASE },
  { key: 'standard', label: 'Standart', minutes: 80, steps: [...BASE, ...STANDARD_EXTRA] },
  { key: 'full', label: "To'liq", minutes: 120, steps: [...BASE, ...STANDARD_EXTRA, ...FULL_EXTRA] },
]

export const planOf = (t: Tier): TierPlan => TIERS.find((x) => x.key === t) ?? TIERS[0]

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
