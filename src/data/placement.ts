import type { Tier } from '../lib/store'

/**
 * The five-question placement test shown after sign-up (and from Settings → «Testni qaytadan»).
 *
 * Five items, one per skill the 사전평가 measures: vocabulary, two on honorifics and particles,
 * reading, and KIIP culture. They are written for this app — short, unambiguous, and each with a
 * single defensible answer — and their options are shuffled at display time, so the key is not
 * always the first row.
 */

export interface PlacementQuestion {
  id: string
  kind: 'So‘z' | 'Grammatika' | 'Hurmat' | 'O‘qish' | 'Madaniyat'
  /** a short reading box above the stem */
  box_ko?: string
  box_uz?: string
  q_ko: string
  q_uz: string
  /** authored order; the key is at `answer` (display order is shuffled) */
  options: string[]
  answer: number
  explain_uz: string
}

export const PLACEMENT: PlacementQuestion[] = [
  {
    id: 'pl-vocab',
    kind: 'So‘z',
    q_ko: '겨울이라 길이 ______ 미끄러워요.',
    q_uz: 'Qish bo‘lgani uchun yo‘l ______ sirpanchiq.',
    options: ['얼어서', '녹아서', '데워서', '말라서'],
    answer: 0,
    explain_uz: '«얼다» — muzlamoq. 길이 얼어서 = yo‘l muzlagani uchun.',
  },
  {
    id: 'pl-honorific',
    kind: 'Hurmat',
    q_ko: '사장님께서 지금 회의실에 ______.',
    q_uz: 'Direktor hozir majlislar xonasiga ______.',
    options: ['가셨어요', '갔어요', '갈 거예요', '가요'],
    answer: 0,
    explain_uz: 'Ega kattaroq kishi bo‘lsa «가다» → «가시다»: 가셨어요. «갔어요» hurmatsiz bo‘ladi.',
  },
  {
    id: 'pl-honorific-2',
    kind: 'Hurmat',
    q_ko: '할아버지께서 진지를 ______.',
    q_uz: 'Bobom ovqatni ______.',
    options: ['드셨어요', '먹었어요', '드렸어요', '먹어요'],
    answer: 0,
    explain_uz: '«먹다» ning hurmat shakli «드시다»: 드셨어요. «드렸어요» — men kimdandir oldim, ma’nosi boshqa.',
  },
  {
    id: 'pl-reading',
    kind: 'O‘qish',
    box_ko:
      '도서관은 월요일부터 금요일까지 오전 9시에 문을 열고 저녁 8시에 닫습니다. 주말에는 오후 6시에 닫습니다. 매월 첫째 주 월요일은 휴관합니다.',
    box_uz:
      'Kutubxona dushanbadan jumagacha ertalab 9 da ochilib, kechqurun 8 da yopiladi. Dam olish kunlari 18:00 da yopiladi. Har oyning birinchi dushanbasi yopiq.',
    q_ko: '도서관이 문을 열지 않는 날은 언제입니까?',
    q_uz: 'Kutubxona qaysi kuni ochilmaydi?',
    options: ['매월 첫째 주 월요일', '토요일', '금요일 저녁', '평일 오전'],
    answer: 0,
    explain_uz: '«휴관합니다» — yopiq. Har oyning birinchi dushanbasi.',
  },
  {
    id: 'pl-culture',
    kind: 'Madaniyat',
    q_ko: '한국에서 설날 아침에 가족이 함께 먹는 음식은 무엇입니까?',
    q_uz: 'Koreyada Yangi yil (설날) kuni oila birga nima yeydi?',
    options: ['떡국', '비빔밥', '김치찌개', '삼겹살'],
    answer: 0,
    explain_uz: '«떡국» — guruchli yumshoq chuchvara sho‘rva; 설날 da yeyiladi, «yana bir yosh» ma’nosi bor.',
  },
]

/** 0–5 correct → stage 0–5, and the daily target that stage suggests. */
export function resultOf(correct: number): { stage: number; tier: Tier; headline_uz: string; body_uz: string } {
  if (correct <= 1) {
    return {
      stage: 1,
      tier: 'core',
      headline_uz: `Boshlang‘ich bosqich · ${correct}/5`,
      body_uz:
        'Poydevordan boshlaymiz: kunlik 45 daqiqa — so‘z, qo‘shimchalar va qisqa matn. 1–2 haftada 을/를 va -아서/어서 mustahkamlanadi.',
    }
  }
  if (correct === 2) {
    return {
      stage: 2,
      tier: 'core',
      headline_uz: `초급1–2 oralig‘i · ${correct}/5`,
      body_uz:
        'Kundalik so‘z boyligingiz bor, lekin qo‘shimchalar tanlashda xato ko‘p. Kuniga 45 daqiqa: Grammatika + So‘zlar, haftada bir Sinov.',
    }
  }
  if (correct === 3) {
    return {
      stage: 3,
      tier: 'standard',
      headline_uz: `초급2 darajasi · ${correct}/5`,
      body_uz:
        '초급2 materialini bemalol o‘qiyapsiz. Kuniga 80 daqiqa: 20 daqiqa takrorlash, 40 daqiqa yangi mashq, 20 daqiqa o‘qish.',
    }
  }
  if (correct === 4) {
    return {
      stage: 4,
      tier: 'full',
      headline_uz: `초급2 → 중급1 · ${correct}/5`,
      body_uz:
        'Maqsad — 3–4 bosqich imtihoni. Kuniga 120 daqiqa: to‘liq variant, og‘zaki suhbat va yozma mashqlar.',
    }
  }
  return {
    stage: 5,
    tier: 'full',
    headline_uz: `중급1 ga tayyor · ${correct}/5`,
    body_uz:
      'Hurmat shakllari va o‘qish tushunarli. Kuniga 120 daqiqa, asosiy e’tibor vaqtni ushlash va og‘zaki qismga.',
  }
}

export const GOAL_LABEL: Record<Tier, { title: string; minutes: number; note: string }> = {
  core: { title: 'Core 45', minutes: 45, note: 'kuniga 45 daqiqa · engil start' },
  standard: { title: 'Standard 80', minutes: 80, note: 'kuniga 80 daqiqa · muvozanatli' },
  full: { title: 'Full 120', minutes: 120, note: 'kuniga 120 daqiqa · imtihonga yaqin' },
}
