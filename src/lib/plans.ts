import type { Tier } from './store'

export type StepRoute =
  | 'sozlar'
  | 'grammatika'
  | 'oqish'
  | 'gapirish'
  | 'xatolar'
  | 'materiallar'
  | 'sinov'
  | 'video'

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
