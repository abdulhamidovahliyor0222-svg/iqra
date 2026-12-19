/**
 * Official KIIP textbook map (0–5): 사회통합프로그램 한국어와 한국문화 (levels 0–4) and
 * 한국사회이해 (level 5) — the Ministry of Justice series published for the Korea Immigration
 * Foundation. Titles and course hours are the official ones; the theme list under each level is a
 * study preview written for Iqra (what a level's units practise), not a copied table of contents.
 */

export interface TextbookTheme {
  ko: string
  uz: string
  en: string
}

export interface TextbookLevel {
  level: 0 | 1 | 2 | 3 | 4 | 5
  /** Official book title. */
  title_ko: string
  subtitle_uz: string
  subtitle_en: string
  /** Class hours for the level (0 = 15h; 1–4 = 100h; 5 = 70h basic + 30h advanced). */
  hours_uz: string
  hours_en: string
  fee_uz: string
  fee_en: string
  /** What to type into a bookstore (Coupang / Kyobo) to find the book. */
  search: string
  themes: TextbookTheme[]
}

export const KIIP_TEXTBOOKS: TextbookLevel[] = [
  {
    level: 0,
    title_ko: '사회통합프로그램 한국어와 한국문화 0 (입문)',
    subtitle_uz: 'Noldan boshlash: hangul, salomlashish, raqamlar',
    subtitle_en: 'Starting from zero: Hangul, greetings, numbers',
    hours_uz: '15 soat · bepul',
    hours_en: '15 hours · free',
    fee_uz: '0 ₩ (daraja 0 bepul)',
    fee_en: '₩0 (Level 0 is free)',
    search: '사회통합프로그램 한국어와 한국문화 0',
    themes: [
      { ko: '한글 자모와 발음', uz: 'Hangul harflari va talaffuz', en: 'Hangul letters and pronunciation' },
      { ko: '인사와 자기소개', uz: 'Salomlashish va o‘zini tanishtirish', en: 'Greetings and self-introduction' },
      { ko: '숫자와 시간', uz: 'Raqamlar va vaqt', en: 'Numbers and time' },
      { ko: '학교·집·가게', uz: 'Maktab, uy, do‘kon', en: 'School, home, shop' },
    ],
  },
  {
    level: 1,
    title_ko: '사회통합프로그램 한국어와 한국문화 초급 1',
    subtitle_uz: 'Kundalik hayot: xarid, transport, uchrashuv',
    subtitle_en: 'Daily life: shopping, transport, appointments',
    hours_uz: '100 soat · ≈ ₩100 000',
    hours_en: '100 hours · ≈ ₩100,000',
    fee_uz: '≈ 100 000 ₩ (davomat 100% bo‘lsa 50% qaytariladi)',
    fee_en: '≈ ₩100,000 (50% back with 100% attendance)',
    search: '사회통합프로그램 한국어와 한국문화 초급1',
    themes: [
      { ko: '일상생활과 하루 일과', uz: 'Kundalik hayot va kun tartibi', en: 'Daily life and routine' },
      { ko: '물건 사기와 가격 묻기', uz: 'Xarid va narx so‘rash', en: 'Shopping and asking prices' },
      { ko: '교통과 길 찾기', uz: 'Transport va yo‘l topish', en: 'Transport and directions' },
      { ko: '약속과 시간 표현', uz: 'Uchrashuv va vaqt ifodalari', en: 'Appointments and time expressions' },
      { ko: '초대와 전화', uz: 'Taklif va telefon suhbati', en: 'Invitations and phone calls' },
    ],
  },
  {
    level: 2,
    title_ko: '사회통합프로그램 한국어와 한국문화 초급 2',
    subtitle_uz: 'Xizmatlar: bank, shifoxona, kvartira',
    subtitle_en: 'Services: bank, hospital, housing',
    hours_uz: '100 soat · ≈ ₩100 000',
    hours_en: '100 hours · ≈ ₩100,000',
    fee_uz: '≈ 100 000 ₩',
    fee_en: '≈ ₩100,000',
    search: '사회통합프로그램 한국어와 한국문화 초급2',
    themes: [
      { ko: '은행과 우체국', uz: 'Bank va pochta', en: 'Bank and post office' },
      { ko: '병원과 건강', uz: 'Shifoxona va sog‘liq', en: 'Hospital and health' },
      { ko: '집 구하기와 이사', uz: 'Uy topish va ko‘chish', en: 'Finding housing and moving' },
      { ko: '공공기관 이용', uz: 'Davlat muassasalaridan foydalanish', en: 'Using public offices' },
      { ko: '주말과 취미', uz: 'Dam olish va sevimli mashg‘ulot', en: 'Weekends and hobbies' },
    ],
  },
  {
    level: 3,
    title_ko: '사회통합프로그램 한국어와 한국문화 중급 1',
    subtitle_uz: 'Ish va jamiyat: suhbat, rejalar, his-tuyg‘u',
    subtitle_en: 'Work and society: discussion, plans, feelings',
    hours_uz: '100 soat · ≈ ₩100 000',
    hours_en: '100 hours · ≈ ₩100,000',
    fee_uz: '≈ 100 000 ₩',
    fee_en: '≈ ₩100,000',
    search: '사회통합프로그램 한국어와 한국문화 중급1',
    themes: [
      { ko: '구직과 직장 생활', uz: 'Ish qidirish va ish joyi', en: 'Job seeking and workplace life' },
      { ko: '이웃과 지역사회', uz: 'Qo‘shnilar va mahalliy hamjamiyat', en: 'Neighbours and the local community' },
      { ko: '간접 화법과 전달', uz: 'Bilvosita nutq va xabar yetkazish', en: 'Indirect speech and relaying' },
      { ko: '의견 말하기와 비교', uz: 'Fikr aytish va taqqoslash', en: 'Giving opinions and comparing' },
      { ko: '한국의 명절과 풍습', uz: 'Koreya bayramlari va urf-odatlari', en: 'Korean holidays and customs' },
    ],
  },
  {
    level: 4,
    title_ko: '사회통합프로그램 한국어와 한국문화 중급 2',
    subtitle_uz: 'Jamiyat va huquq: axborot, muhokama, hujjat',
    subtitle_en: 'Society and rights: news, debate, documents',
    hours_uz: '100 soat · ≈ ₩100 000',
    hours_en: '100 hours · ≈ ₩100,000',
    fee_uz: '≈ 100 000 ₩',
    fee_en: '≈ ₩100,000',
    search: '사회통합프로그램 한국어와 한국문화 중급2',
    themes: [
      { ko: '뉴스와 사회 문제', uz: 'Yangiliklar va ijtimoiy masalalar', en: 'News and social issues' },
      { ko: '노동과 권리', uz: 'Mehnat va huquqlar', en: 'Labour and rights' },
      { ko: '경제와 소비', uz: 'Iqtisod va iste’mol', en: 'Economy and consumption' },
      { ko: '토론과 발표', uz: 'Munozara va taqdimot', en: 'Debate and presentation' },
      { ko: '공문서 읽기', uz: 'Rasmiy hujjatlarni o‘qish', en: 'Reading official documents' },
    ],
  },
  {
    level: 5,
    title_ko: '사회통합프로그램 한국사회이해 (기본 · 심화)',
    subtitle_uz: 'Koreya jamiyati: tarix, huquq, iqtisod, siyosat, madaniyat',
    subtitle_en: 'Korean society: history, law, economy, politics, culture',
    hours_uz: '70 soat asosiy + 30 soat chuqurlashtirilgan',
    hours_en: '70 hours basic + 30 hours advanced',
    fee_uz: '≈ 70 000 ₩ + 30 000 ₩',
    fee_en: '≈ ₩70,000 + ₩30,000',
    search: '사회통합프로그램 한국사회이해 기본',
    themes: [
      { ko: '한국의 역사와 근현대사', uz: 'Koreya tarixi va zamonaviy davr', en: 'Korean history and modern era' },
      { ko: '헌법과 기본권', uz: 'Konstitutsiya va asosiy huquqlar', en: 'Constitution and basic rights' },
      { ko: '법과 생활 법률', uz: 'Qonun va kundalik huquq', en: 'Law and everyday legal rules' },
      { ko: '경제와 복지 제도', uz: 'Iqtisod va ijtimoiy ta’minot', en: 'Economy and welfare system' },
      { ko: '한국 문화와 다문화 사회', uz: 'Koreya madaniyati va ko‘p madaniyatli jamiyat', en: 'Korean culture and a multicultural society' },
    ],
  },
]

export const textbookOf = (level: number): TextbookLevel =>
  KIIP_TEXTBOOKS.find((t) => t.level === level) ?? KIIP_TEXTBOOKS[0]
