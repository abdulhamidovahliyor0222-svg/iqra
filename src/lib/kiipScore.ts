/**
 * The KIIP 100-point math a learner needs before the result day.
 *
 *   written  = 75 points (50 questions)
 *   oral     = 25 points (5 tasks × 5)
 *   81–100   = Level 5
 *   ≥ 85     = Level 5 class skipped → may sit 영주용 종합평가 directly
 *   oral < 3 = Level 0, whatever the written score (the override that surprises strong learners)
 *
 * Pure functions — the calculator component and tests/v16-check.mjs both call `gapReport`.
 */

export const KIIP_GAP = {
  WRITTEN_MAX: 75,
  ORAL_MAX: 25,
  WRITTEN_QUESTIONS: 50,
  POINTS_PER_QUESTION: 1.5,
  ORAL_PER_TASK: 5,
  LEVEL5_AT: 81,
  EXEMPT_AT: 85,
  ORAL_OVERRIDE_BELOW: 3,
} as const

export type GapStatus = 'override' | 'exempt' | 'level5' | 'close' | 'far'

export interface GapReport {
  written: number
  oral: number
  total: number
  override: boolean
  reachedL5: boolean
  reachedExempt: boolean
  pointsTo81: number
  pointsTo85: number
  /** Written questions (1.5 pts each) needed to reach 81 / 85. */
  questionsTo81: number
  questionsTo85: number
  /** Oral tasks (5 pts each) needed to reach 81 / 85. */
  oralTasksTo81: number
  oralTasksTo85: number
  status: GapStatus
  message_uz: string
  message_en: string
}

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo)
const round1 = (v: number) => Math.round(v * 10) / 10

export function gapReport(writtenRaw: number, oralRaw: number): GapReport {
  const written = round1(clamp(Number(writtenRaw), 0, KIIP_GAP.WRITTEN_MAX))
  const oral = round1(clamp(Number(oralRaw), 0, KIIP_GAP.ORAL_MAX))
  const total = round1(written + oral)
  const override = oral < KIIP_GAP.ORAL_OVERRIDE_BELOW
  const reachedL5 = !override && total >= KIIP_GAP.LEVEL5_AT
  const reachedExempt = !override && total >= KIIP_GAP.EXEMPT_AT
  const pointsTo81 = Math.max(0, round1(KIIP_GAP.LEVEL5_AT - total))
  const pointsTo85 = Math.max(0, round1(KIIP_GAP.EXEMPT_AT - total))
  const questionsTo81 = Math.ceil(round1(pointsTo81 / KIIP_GAP.POINTS_PER_QUESTION))
  const questionsTo85 = Math.ceil(round1(pointsTo85 / KIIP_GAP.POINTS_PER_QUESTION))
  const oralTasksTo81 = Math.ceil(pointsTo81 / KIIP_GAP.ORAL_PER_TASK)
  const oralTasksTo85 = Math.ceil(pointsTo85 / KIIP_GAP.ORAL_PER_TASK)

  let status: GapStatus
  let message_uz: string
  let message_en: string
  if (override) {
    status = 'override'
    message_uz = `Og‘zaki ball ${oral} — 3 balldan past. Qoida bo‘yicha bu avtomatik 0-daraja: yozma ball qanchalik yuqori bo‘lsa ham hisobga olinmaydi. Avval qisqa, to‘g‘ri, tugal gap bilan javob berishni mashq qiling.`
    message_en = `Oral score ${oral} — below 3. By rule this is an automatic Level 0: the written score does not count, however high it is. Practise short, correct, complete answers first.`
  } else if (reachedExempt) {
    status = 'exempt'
    message_uz = `Tabriklaymiz — ${total} ball. 85 dan yuqori: 5-daraja darsini o‘tkazib, to‘g‘ridan-to‘g‘ri 영주용 종합평가 topshirishingiz mumkin.`
    message_en = `You made it — ${total} points. Above 85: you can skip the Level 5 class and sit the 영주용 종합평가 directly.`
  } else if (reachedL5) {
    status = 'level5'
    message_uz = `5-daraja ✓ (${total} ball). 85 gacha yana ${pointsTo85} ball — bu 5-daraja darsini o‘tkazib yuborish imkonini beradi.`
    message_en = `Level 5 ✓ (${total} points). ${pointsTo85} more points to 85 — enough to skip the Level 5 class.`
  } else if (pointsTo81 <= 10) {
    status = 'close'
    message_uz = `81 gacha atigi ${pointsTo81} ball yetmaydi — bu ${questionsTo81} ta yozma savol yoki ${oralTasksTo81} ta og‘zaki topshiriq (har biri 5 ball). Har bir og‘zaki javobni 3/5 dan 5/5 ga ko‘tarish eng arzon yo‘l.`
    message_en = `Only ${pointsTo81} points short of 81 — that is ${questionsTo81} written questions or ${oralTasksTo81} oral task${oralTasksTo81 === 1 ? '' : 's'} (5 points each). Lifting each oral answer from 3/5 to 5/5 is the cheapest route.`
  } else {
    status = 'far'
    message_uz = `81 gacha ${pointsTo81} ball kerak: ${questionsTo81} ta yozma savol yoki ${oralTasksTo81} ta og‘zaki topshiriq. Yozma va og‘zaki mashqni teng taqsimlang.`
    message_en = `${pointsTo81} points to 81: ${questionsTo81} written questions or ${oralTasksTo81} oral tasks. Split the work between the written and oral drills.`
  }

  return {
    written,
    oral,
    total,
    override,
    reachedL5,
    reachedExempt,
    pointsTo81,
    pointsTo85,
    questionsTo81,
    questionsTo85,
    oralTasksTo81,
    oralTasksTo85,
    status,
    message_uz,
    message_en,
  }
}
