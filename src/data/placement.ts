import type { Tier } from '../lib/store'
import { mulberry32, seededShuffle } from '../lib/shuffle'

/**
 * The placement test bank shown after sign-up (and from Settings → «Testni qaytadan»).
 *
 * Five skills are measured — vocabulary, grammar/particles, honorifics, reading and KIIP culture —
 * and every sitting draws one fresh question from each skill pool (then shuffles their order and
 * their options), so a new account or a retake never sees the same five questions again.
 * Every item is written for this app: short, unambiguous, one defensible answer, and the Uzbek
 * translation/explanation is hidden behind the Maslahat hint during the test.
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

export const PLACEMENT_KINDS: PlacementQuestion['kind'][] = [
  'So‘z',
  'Grammatika',
  'Hurmat',
  'O‘qish',
  'Madaniyat',
]

export const PLACEMENT_BANK: PlacementQuestion[] = [
  /* ── So‘z · vocabulary (5) ─────────────────────────────────────────────── */
  {
    id: 'pl-vocab-1',
    kind: 'So‘z',
    q_ko: '겨울이라 길이 ______ 미끄러워요.',
    q_uz: 'Qish bo‘lgani uchun yo‘l ______ sirpanchiq.',
    options: ['얼어서', '녹아서', '데워서', '말라서'],
    answer: 0,
    explain_uz: '«얼다» — muzlamoq. 길이 얼어서 = yo‘l muzlagani uchun.',
  },
  {
    id: 'pl-vocab-2',
    kind: 'So‘z',
    q_ko: '아침에 밥을 ______ 후에 학교에 가요.',
    q_uz: 'Ertalab ovqat ______ keyin maktabga boraman.',
    options: ['먹은', '마신', '산', '본'],
    answer: 0,
    explain_uz: '«먹다» — yemoq; -(으)ㄴ 후에 = «...dan keyin».',
  },
  {
    id: 'pl-vocab-3',
    kind: 'So‘z',
    q_ko: '약국에서 감기약을 ______.',
    q_uz: 'Dorixonadan shamollash dorisini ______.',
    options: ['팔았어요', '샀어요', '빌렸어요', '잃어버렸어요'],
    answer: 1,
    explain_uz: '«사다» — sotib olmoq; 샀어요 — o‘tgan zamon.',
  },
  {
    id: 'pl-vocab-4',
    kind: 'So‘z',
    q_ko: '길을 건널 때 ______ 를 확인하세요.',
    q_uz: 'Ko‘chani kesib o‘tayotganda ______ ni tekshiring.',
    options: ['냉장고', '세탁기', '신호등', '우체통'],
    answer: 2,
    explain_uz: '«신호등» — svetofor.',
  },
  {
    id: 'pl-vocab-5',
    kind: 'So‘z',
    q_ko: '방이 너무 ______ 창문을 열어 주세요.',
    q_uz: 'Xona juda ______ derazani ochib bering.',
    options: ['추워서', '조용해서', '밝아서', '더워서'],
    answer: 3,
    explain_uz: '«덥다» — issiq; 더워서 — issiq bo‘lgani uchun.',
  },

  /* ── Grammatika · particles & endings (5) ──────────────────────────────── */
  {
    id: 'pl-gram-1',
    kind: 'Grammatika',
    q_ko: '저는 아침마다 커피 ______ 마셔요.',
    q_uz: 'Men har kuni ertalab qahva ______ ichaman.',
    options: ['를', '가', '에', '은'],
    answer: 0,
    explain_uz: '«커피» unli bilan tugaydi → «-를» (tushum kelishigi).',
  },
  {
    id: 'pl-gram-2',
    kind: 'Grammatika',
    q_ko: '친구가 도서관 ______ 공부해요.',
    q_uz: 'Do‘stim kutubxona ______ o‘qiydi.',
    options: ['에', '에서', '을', '에게'],
    answer: 1,
    explain_uz: '«-에서» — harakat joyi. «-에» faqat turgan joy yoki manzil uchun.',
  },
  {
    id: 'pl-gram-3',
    kind: 'Grammatika',
    q_ko: '비가 와 ______ 집에 있었어요.',
    q_uz: 'Yomg‘ir yog‘ ______ uyda edim.',
    options: ['고', '지만', '서', '으면'],
    answer: 2,
    explain_uz: '«-아서/어서» — sabab; 오다 → 와서.',
  },
  {
    id: 'pl-gram-4',
    kind: 'Grammatika',
    q_ko: '밥을 먹 ______ 학교에 갔어요.',
    q_uz: 'Ovqat ______ maktabga bordim.',
    options: ['아서', '으면', '는데', '고'],
    answer: 3,
    explain_uz: '«-고» — ketma-ketlik: ovqat yedim, keyin bordim.',
  },
  {
    id: 'pl-gram-5',
    kind: 'Grammatika',
    q_ko: '내일은 시간 ______ 없어요.',
    q_uz: 'Ertaga vaqt ______ yo‘q.',
    options: ['이', '가', '는', '을'],
    answer: 0,
    explain_uz: '«있다/없다» bilan «이/가» ishlatiladi: 시간이 없어요.',
  },

  /* ── Hurmat · honorifics (5) ───────────────────────────────────────────── */
  {
    id: 'pl-honorific-1',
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
    options: ['먹었어요', '드셨어요', '드렸어요', '먹어요'],
    answer: 1,
    explain_uz: '«먹다» ning hurmat shakli «드시다»: 드셨어요. «드렸어요» — men kimdandir oldim, ma’nosi boshqa.',
  },
  {
    id: 'pl-honorific-3',
    kind: 'Hurmat',
    q_ko: '어머니께 꽃을 ______.',
    q_uz: 'Onamga gul ______.',
    options: ['주었어요', '받았어요', '드렸어요', '보냈어요'],
    answer: 2,
    explain_uz: '«드리다» — hurmatli kishiga bermoq; «주다» oddiy shakl.',
  },
  {
    id: 'pl-honorific-4',
    kind: 'Hurmat',
    q_ko: '선생님 ______ 오셨어요.',
    q_uz: 'Ustoz ______ keldilar.',
    options: ['이', '가', '에게', '께서'],
    answer: 3,
    explain_uz: '«-께서» — hurmatli ega; fe’lga ham «-시-» qo‘shiladi: 오셨어요.',
  },
  {
    id: 'pl-honorific-5',
    kind: 'Hurmat',
    q_ko: '아버지께서 지금 신문을 ______.',
    q_uz: 'Otam hozir gazeta ______.',
    options: ['읽으세요', '읽어요', '읽었어요', '읽고 싶어요'],
    answer: 0,
    explain_uz: '«읽다» + «-(으)시-» → 읽으세요 (hozirgi zamon hurmat shakli).',
  },

  /* ── O‘qish · short reading (5) ────────────────────────────────────────── */
  {
    id: 'pl-reading-1',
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
    id: 'pl-reading-2',
    kind: 'O‘qish',
    box_ko: '오늘은 오후에 비가 옵니다. 바람도 강하게 불겠습니다. 우산을 꼭 가지고 나가세요.',
    box_uz: 'Bugun tushdan keyin yomg‘ir yog‘adi. Kuchli shamol ham bo‘ladi. Soyabonni albatta oling.',
    q_ko: '오후에 무엇을 가지고 나가야 합니까?',
    q_uz: 'Tushdan keyin nima olib chiqish kerak?',
    options: ['모자', '우산', '가방', '물'],
    answer: 1,
    explain_uz: '«우산을 꼭 가지고 나가세요» — soyabonni albatta olib chiqing.',
  },
  {
    id: 'pl-reading-3',
    kind: 'O‘qish',
    box_ko:
      '저는 아침 일곱 시에 일어나서 세수를 합니다. 그리고 아침을 먹고 여덟 시에 집을 나갑니다.',
    box_uz:
      'Men ertalab yettida uyg‘onib yuz-ko‘z yuvaman. Keyin nonushta qilib sakkizda uydan chiqaman.',
    q_ko: '이 사람은 몇 시에 집을 나갑니까?',
    q_uz: 'Bu odam soat nechada uydan chiqadi?',
    options: ['7시', '8시', '9시', '6시'],
    answer: 1,
    explain_uz: '«여덟 시에 집을 나갑니다» — soat sakkizda uydan chiqadi.',
  },
  {
    id: 'pl-reading-4',
    kind: 'O‘qish',
    box_ko:
      '수업은 오전 9시에 시작합니다. 수업 전에 책상에 교과서와 연필을 준비하세요.',
    box_uz:
      'Dars ertalab soat 9 da boshlanadi. Darsdan oldin partaga darslik va qalamni tayyorlang.',
    q_ko: '수업 전에 무엇을 준비해야 합니까?',
    q_uz: 'Darsdan oldin nimalarni tayyorlash kerak?',
    options: ['음식과 물', '운동화와 모자', '교과서와 연필', '핸드폰과 지갑'],
    answer: 2,
    explain_uz: '«교과서와 연필을 준비하세요» — darslik va qalamni tayyorlang.',
  },
  {
    id: 'pl-reading-5',
    kind: 'O‘qish',
    box_ko:
      '주말에 친구와 등산을 갑니다. 아침 8시에 학교 앞에서 만납니다. 늦지 마세요.',
    box_uz:
      'Dam olish kunida do‘stim bilan tog‘ga chiqamiz. Ertalab 8 da maktab oldida uchrashamiz. Kechikmang.',
    q_ko: '언제, 어디에서 만납니까?',
    q_uz: 'Qachon va qayerda uchrashasizlar?',
    options: ['토요일 저녁, 학교 안', '아침 7시, 산 입구', '점심때, 집 앞', '아침 8시, 학교 앞'],
    answer: 3,
    explain_uz: '«아침 8시에 학교 앞에서 만납니다» — ertalab 8 da maktab oldida.',
  },

  /* ── Madaniyat · KIIP culture (5) ──────────────────────────────────────── */
  {
    id: 'pl-culture-1',
    kind: 'Madaniyat',
    q_ko: '한국에서 설날 아침에 가족이 함께 먹는 음식은 무엇입니까?',
    q_uz: 'Koreyada Yangi yil (설날) kuni oila birga nima yeydi?',
    options: ['떡국', '비빔밥', '김치찌개', '삼겹살'],
    answer: 0,
    explain_uz: '«떡국» — guruchli yumshoq sho‘rva; 설날 da yeyiladi, «yana bir yosh» ma’nosi bor.',
  },
  {
    id: 'pl-culture-2',
    kind: 'Madaniyat',
    q_ko: '한국에서 새해 첫날 아이들이 어른께 "새해 복 많이 받으세요"라고 하며 하는 큰절을 무엇이라고 합니까?',
    q_uz: 'Koreyada yangi yil birinchi kunida bolalar kattalarga «Yangi yil baxt keltirsin» deb ta’zim qilishi nima deb ataladi?',
    options: ['결혼식', '세배', '생일', '환갑'],
    answer: 1,
    explain_uz: '«세배» — yangi yil ta’zimi; shundan keyin «세뱃돈» (pul) beriladi.',
  },
  {
    id: 'pl-culture-3',
    kind: 'Madaniyat',
    q_ko: '한국에서 전통 한복을 입는 대표적인 명절은 언제입니까?',
    q_uz: 'Koreyada an’anaviy hanbok kiyiladigan asosiy bayramlar qachon?',
    options: ['어린이날', '광복절', '설날과 추석', '현충일'],
    answer: 2,
    explain_uz: '«설날» (yangi yil) va «추석» (kuzgi hosil bayrami).',
  },
  {
    id: 'pl-culture-4',
    kind: 'Madaniyat',
    q_ko: '한국의 대표적인 발효 음식으로, 매운 고춧가루와 배추로 만드는 것은 무엇입니까?',
    q_uz: 'Koreyaning achchiq qalampir va karamdan tayyorlanadigan mashhur fermentlangan taomi nima?',
    options: ['불고기', '비빔밥', '잡채', '김치'],
    answer: 3,
    explain_uz: '«김치» — karam va achchiq qalampir bilan tuzlangan fermentlangan taom.',
  },
  {
    id: 'pl-culture-5',
    kind: 'Madaniyat',
    q_ko: '한국의 대표적인 추석 음식은 무엇입니까?',
    q_uz: 'Koreyada Chuseok (kuzgi bayram) ning asosiy taomi nima?',
    options: ['송편', '떡국', '삼계탕', '떡볶이'],
    answer: 0,
    explain_uz: '«송편» — Chuseok da yeyiladigan qovunrang shirin guruchli kulcha.',
  },
]

/** Backwards-compatible name for the whole bank (tests and older imports read this). */
export const PLACEMENT: PlacementQuestion[] = PLACEMENT_BANK

/**
 * Draw one fresh placement paper: one question from each skill pool (balanced across levels),
 * then a seeded shuffle of the five so the order itself also changes each sitting.
 * The same seed always gives the same paper — which is what makes it testable.
 */
export function samplePlacement(seed: number): PlacementQuestion[] {
  const rnd = mulberry32(seed >>> 0)
  const picked = PLACEMENT_KINDS.map((kind) => {
    const pool = PLACEMENT_BANK.filter((q) => q.kind === kind)
    return pool[Math.floor(rnd() * pool.length)] ?? pool[0]
  })
  return seededShuffle(picked, (seed ^ 0x5bd1e995) >>> 0)
}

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
  core: { title: 'Asosiy', minutes: 45, note: 'kuniga 45 daqiqa · 4 qadam · 50 XP' },
  standard: { title: 'Standart', minutes: 80, note: 'kuniga 80 daqiqa · 6 qadam · 90 XP' },
  full: { title: 'To‘liq', minutes: 120, note: 'kuniga 120 daqiqa · 8 qadam · 140 XP' },
}
