import type { ExamSet } from './types'
import { EXAM } from './exam'
import { EXAM2 } from './exam2'

/**
 * The two full written papers of the KIIP exam. Both are 50 items / 75 points —
 * the 1-variant mirrors 사전평가 (2단계 → 3단계), the 2-variant the
 * 중간·종합평가 focus (3단계 → 4단계).
 */
export const EXAM_SETS: ExamSet[] = [
  {
    id: 'set1',
    no: 1,
    label_ko: '사전평가',
    label_uz: '1 · 사전평가',
    stage: '2 → 3',
    blurb_uz: '일상 회화와 기본 문법. 첫 응시나 3단계 배정을 목표로 할 때.',
    composition_uz: '어휘 10 · 문법 10 · 읽기 12 · 한국사회 6 · 한국문화 10 · 쓰기 2',
    items: EXAM,
  },
  {
    id: 'set2',
    no: 2,
    label_ko: '중간·종합평가',
    label_uz: '2 · 중간·종합평가',
    stage: '3 → 4',
    blurb_uz: '직장·은행·주거·법. 4단계를 목표로 할 때 보는 더 무거운 종이.',
    composition_uz: '어휘 12 · 문법 10 · 읽기 16 · 사회 4 · 문화 2 · 법·제도 4 · 쓰기 2',
    items: EXAM2,
  },
]

export const setOf = (id: 'set1' | 'set2'): ExamSet =>
  EXAM_SETS.find((s) => s.id === id) ?? EXAM_SETS[0]

export const totalOf = (set: ExamSet): number => set.items.reduce((s, i) => s + i.points, 0)
