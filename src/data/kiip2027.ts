/**
 * KIIP 2027 Round 1 사전평가 — the dates, the steps and the Busan operating institutions.
 *
 * Every number here comes from the 2027 KIIP test schedule published by the Ministry of Justice
 * (kiiptest.org / LearnKIIP, 2026-12-19): Round 1 registration opens 22 Dec 2026 09:00 KST and
 * closes 26 Dec 2026 24:00 KST for the 9 Jan 2027 test; 4,175 seats across 15 sites; the fee is
 * ₩38,000; results are published 22 Jan 2027 16:00. Busan institutions are from the 2025–2027
 * MoJ operating-institution notice (공고 제2024-516) — phone numbers can change, so the card tells
 * the learner to call before visiting.
 */

export interface KiipMilestone {
  /** Unix ms (KST) when registration opens. */
  openAt: number
  /** Unix ms (KST) when registration closes (24:00 on 26 Dec = 00:00 on 27 Dec). */
  closeAt: number
  testDate: string
  resultDate: string
  seats: number
  sites: number
  feeKrw: number
  siteUrl: string
}

export const KIIP_2027_ROUND1: KiipMilestone = {
  openAt: Date.parse('2026-12-22T09:00:00+09:00'),
  closeAt: Date.parse('2026-12-27T00:00:00+09:00'),
  testDate: '2027-01-09',
  resultDate: '2027-01-22 16:00 KST',
  seats: 4175,
  sites: 15,
  feeKrw: 38000,
  siteUrl: 'https://www.kiiptest.org',
}

export type DdayPhase = 'upcoming' | 'open' | 'closed'

export interface DdayState {
  phase: DdayPhase
  /** Whole days until opening (upcoming) or closing (open). */
  days: number
  /** Whole hours left inside the current phase beyond `days`. */
  hours: number
  /** Compact countdown label, e.g. «D-3» · «D-1» · «OPEN». */
  badge: string
}

const DAY = 86_400_000
const HOUR = 3_600_000

/** The KST calendar-day index of a timestamp (days since 1970-01-01 KST). */
const kstDayIndex = (ms: number): number => Math.floor((ms + 9 * HOUR) / DAY)

/** Where the 2027 Round 1 registration stands at `now` (ms). Pure — tested in tests/v16-check.mjs. */
export function kiipDdayState(now: number = Date.now(), m: KiipMilestone = KIIP_2027_ROUND1): DdayState {
  if (now < m.openAt) {
    const left = m.openAt - now
    // Calendar D-day on the KST clock: 19 Dec → 22 Dec is D-3 even at 22:25.
    const days = Math.max(0, kstDayIndex(m.openAt) - kstDayIndex(now))
    const hours = Math.floor((left % DAY) / HOUR)
    return { phase: 'upcoming', days, hours, badge: days >= 1 ? `D-${days}` : `D-0 · ${hours}h` }
  }
  if (now < m.closeAt) {
    const left = m.closeAt - now
    const days = Math.floor(left / DAY)
    const hours = Math.floor((left - days * DAY) / HOUR)
    return { phase: 'open', days, hours, badge: days >= 1 ? `OPEN · ${days}d` : `OPEN · ${hours}h` }
  }
  return { phase: 'closed', days: 0, hours: 0, badge: 'CLOSED' }
}

export interface GuideStep {
  uz: string
  en: string
}

/** What the learner does before (and on) registration day — the two-site path. */
export const KIIP_STEPS: GuideStep[] = [
  {
    uz: 'socinet.go.kr ga kiring → 「회원상세정보확인」 (profil ma’lumotlarini tasdiqlang) → 「단계배정」 bo‘limida hujjat va telefon raqamingizni tekshiring.',
    en: 'Sign in at socinet.go.kr → confirm your profile under 회원상세정보확인 → check your documents and phone number in the 단계배정 section.',
  },
  {
    uz: 'kiiptest.org da ro‘yxatdan o‘ting (22-dekabr, 09:00 KST dan boshlab). Joylar birinchi kelganga beriladi — 15 ta markazda jami 4 175 o‘rin.',
    en: 'Register at kiiptest.org from 22 December 09:00 KST. Seats are first-come: 4,175 seats across 15 sites.',
  },
  {
    uz: 'Test markazi, sana va vaqtni tanlang (9-yanvar 2027) va ₩38 000 to‘lovni tugating — «접수증» (qabul cheki) saqlanadi.',
    en: 'Pick the test site, date and time (9 January 2027) and pay the ₩38,000 fee — keep the 접수증 (receipt).',
  },
  {
    uz: 'Natija 22-yanvar 16:00 da e’lon qilinadi. Og‘zaki baho 3 balldan past bo‘lsa — daraja 0, yozma ball qanday bo‘lishidan qat’i nazar.',
    en: 'Results are published 22 January 16:00. An oral score below 3 points means Level 0, whatever the written score.',
  },
]

export interface Institution {
  name_ko: string
  name: string
  phone: string
  note_uz: string
  note_en: string
}

/** Busan 1 district (금정·남·동래·수영·해운대) — Nam-gu general institutions + the hub. */
export const BUSAN_INSTITUTIONS: Institution[] = [
  {
    name_ko: '경성대학교',
    name: 'Kyungsung University',
    phone: '051-663-5638',
    note_uz: 'Nam-gu · umumiy markaz (D-2 talabalar uchun qulay)',
    note_en: 'Nam-gu · general institution (close for D-2 students)',
  },
  {
    name_ko: '동명대학교',
    name: 'Dongmyung University',
    phone: '051-629-3415',
    note_uz: 'Nam-gu · umumiy markaz',
    note_en: 'Nam-gu · general institution',
  },
  {
    name_ko: '대한예수교장로회 평화교회',
    name: 'Pyeonghwa Church',
    phone: '051-627-3474',
    note_uz: 'Nam-gu · umumiy markaz',
    note_en: 'Nam-gu · general institution',
  },
  {
    name_ko: '부산외국어대학교',
    name: 'Busan University of Foreign Studies',
    phone: '1345',
    note_uz: 'Busan 1 거점 (hub) markazi — telefon uchun 1345',
    note_en: 'Busan 1 hub institution — dial 1345 for the current number',
  },
]

export const KIIP_ELIGIBILITY = {
  uz: [
    'Koreyada yashovchi har qanday chet el fuqarosi — faqat 외국인등록증 (ARC) bilan yozilishi mumkin.',
    'Universitet talabasi bo‘lishingiz shart emas: darslar universitet binolarida o‘tadi, lekin guruh hamma uchun ochiq.',
    'Daraja aniqlanmasa 0-darajadan boshlanadi (bepul); 1–4 darajalar ≈ ₩100 000, 5-daraja ₩70 000 + ₩30 000.',
    'Savol uchun: 1345 (immigratsiya call-markazi) yoki socinet.go.kr → 참여신청.',
  ],
  en: [
    'Any foreign resident in Korea — an ARC (외국인등록증) is all you need to enrol.',
    'You do not have to be a university student: classes often sit on a campus, but the group is open to everyone.',
    'Without a placement score you start at Level 0 (free); Levels 1–4 are about ₩100,000 each, Level 5 is ₩70,000 + ₩30,000.',
    'Questions: 1345 (immigration call centre) or socinet.go.kr → 참여신청.',
  ],
}
