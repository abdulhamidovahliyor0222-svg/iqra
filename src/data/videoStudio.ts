/**
 * The Video Studio — verified YouTube lessons, organised by track and by where they sit on the
 * 0–100% path.
 *
 * Every entry is a public video on its author's own channel and is embedded through
 * youtube-nocookie.com; nothing is downloaded or re-hosted. Each one carries the material the studio
 * needs after watching: key points, a flashcard deck to flip, and a short quiz with hints.
 *
 * Source channels
 *   0% Korean in Uzbek — Ibrat Farzandlari, Muqaddas Sem PhD (playlist PLkREkayoYCyK0Hxh6umMsxruSigKfOTC-)
 *   KIIP — Yun Korean TOPIK (levels 3 and 4)
 *   TOPIK — TOPIK I & II listening, reading and mock walk-throughs
 */
export type StudioTrack = 'starter' | 'general' | 'kiip' | 'topik'

export interface StudioCard {
  ko: string
  ro: string
  uz: string
  en: string
}

export interface StudioQuiz {
  q_uz: string
  q_en: string
  options: string[]
  answer: number
  hint_uz: string
  hint_en: string
}

export interface StudioVideo {
  id: string
  yt: string
  track: StudioTrack
  /** the language the lesson is taught in: `uz` (Ibrat Farzandlari, KIIP) or `en` (TTMIK, GO! Billy) */
  lang?: 'uz' | 'en'
  /** where the lesson sits on the 0–100% path */
  level: number
  title_uz: string
  title_en: string
  author: string
  minutes: number
  desc_uz: string
  desc_en: string
  points_uz: string[]
  points_en: string[]
  cards: StudioCard[]
  quiz: StudioQuiz[]
}

export const STUDIO_TRACKS: {
  key: StudioTrack
  uz: string
  en: string
  ko: string
  note_uz: string
  note_en: string
}[] = [
  {
    key: 'starter',
    uz: '0% · Hangul',
    en: '0% · Hangul',
    ko: '한글',
    note_uz: 'O‘zbek tilida tushuntirilgan boshlang‘ich darslar — Ibrat Farzandlari, Muqaddas Sem PhD.',
    note_en: 'Beginner lessons explained in Uzbek — Ibrat Farzandlari, Muqaddas Sem PhD.',
  },
  {
    key: 'general',
    uz: 'Umumiy koreys · English',
    en: 'General Korean · English',
    ko: '일반 한국어',
    note_uz: 'Ingliz tilida tushuntirilgan darslar — Talk To Me In Korean va GO! Billy Korean.',
    note_en: 'Lessons taught in English — Talk To Me In Korean and GO! Billy Korean.',
  },
  {
    key: 'kiip',
    uz: 'KIIP',
    en: 'KIIP',
    ko: '사회통합프로그램',
    note_uz: 'Yun Korean TOPIK kanalidagi 3- va 4-bosqich darslari.',
    note_en: 'Stage 3 and 4 lessons from the Yun Korean TOPIK channel.',
  },
  {
    key: 'topik',
    uz: 'TOPIK I & II',
    en: 'TOPIK I & II',
    ko: '한국어능력시험',
    note_uz: 'TOPIK tinglash, o‘qish va mock tahlillari.',
    note_en: 'TOPIK listening, reading and mock walk-throughs.',
  },
]

export const STUDIO_PLAYLIST = 'https://www.youtube.com/playlist?list=PLkREkayoYCyK0Hxh6umMsxruSigKfOTC-'

export const STUDIO: StudioVideo[] = [
  /* ── 0% · Hangul, in Uzbek ─────────────────────────────────────────────── */
  {
    id: 's1',
    yt: 'I9RlXhc90Gk',
    track: 'starter',
    level: 0,
    title_uz: '1-dars · Koreya bilan tanishuv',
    title_en: 'Lesson 1 · Meet Korea',
    author: 'Ibrat Farzandlari',
    minutes: 12,
    desc_uz: 'Koreys tili, alifbosi va talaffuzi haqida birinchi tanishuv.',
    desc_en: 'A first look at the Korean language, its alphabet and its sounds.',
    points_uz: [
      'Koreys tili agglyutinativ: so‘z o‘zagiga qo‘shimcha qo‘shiladi.',
      'Hangul — fonetik alifbo: har bir harf bitta tovushni bildiradi.',
      'Birinchi kun: 5 ta unli va 4 ta undosh yetarli.',
    ],
    points_en: [
      'Korean is agglutinative: endings are added to a word stem.',
      'Hangul is a phonetic alphabet: each letter stands for one sound.',
      'On day one, 5 vowels and 4 consonants are enough.',
    ],
    cards: [
      { ko: '한국', ro: 'hanguk', uz: 'Koreya', en: 'Korea' },
      { ko: '한국어', ro: 'hangugeo', uz: 'koreys tili', en: 'the Korean language' },
      { ko: '안녕', ro: 'annyeong', uz: 'salom', en: 'hi' },
    ],
    quiz: [
      { q_uz: '«한국어» nima degani?', q_en: 'What does «한국어» mean?', options: ['Koreya', 'koreys tili', 'salom', 'alifbo'], answer: 1, hint_uz: '어 — til.', hint_en: '어 means language.' },
      { q_uz: 'Hangul qanday alifbo?', q_en: 'What kind of alphabet is Hangul?', options: ['Fonetik', 'Iyeroglif', 'Bo‘g‘inli', 'Raqamli'], answer: 0, hint_uz: 'Harf = tovush.', hint_en: 'One letter, one sound.' },
    ],
  },
  {
    id: 's2',
    yt: 'Flc75bM6Iyo',
    track: 'starter',
    level: 4,
    title_uz: '2-dars · Unlilar',
    title_en: 'Lesson 2 · Vowels',
    author: 'Ibrat Farzandlari',
    minutes: 14,
    desc_uz: '10 ta unli: ㅏ ㅑ ㅓ ㅕ ㅗ ㅛ ㅜ ㅠ ㅡ ㅣ.',
    desc_en: 'Ten vowels: ㅏ ㅑ ㅓ ㅕ ㅗ ㅛ ㅜ ㅠ ㅡ ㅣ.',
    points_uz: ['ㅏ — «a», ㅓ — «o» (ochiq)', 'ㅗ — «o», ㅜ — «u»', 'ㅣ — «i», ㅡ — «i» (lab yumshoq)'],
    points_en: ['ㅏ is «a», ㅓ is an open «o»', 'ㅗ is «o», ㅜ is «u»', 'ㅣ is «i», ㅡ is a flat «i»'],
    cards: [
      { ko: 'ㅏ', ro: 'a', uz: 'a', en: 'a' },
      { ko: 'ㅓ', ro: 'eo', uz: 'o (ochiq)', en: 'eo' },
      { ko: 'ㅜ', ro: 'u', uz: 'u', en: 'u' },
    ],
    quiz: [
      { q_uz: '«ㅜ» qanday o‘qiladi?', q_en: 'How is «ㅜ» read?', options: ['o', 'u', 'eu', 'i'], answer: 1, hint_uz: 'Lab dumaloq.', hint_en: 'Rounded lips.' },
      { q_uz: '«ㅓ» ni tanlang.', q_en: 'Pick «ㅓ».', options: ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ'], answer: 1, hint_uz: 'Ochiq «o».', hint_en: 'The open «o».' },
    ],
  },
  {
    id: 's3',
    yt: '6sr6gCAA2Ww',
    track: 'starter',
    level: 8,
    title_uz: '3-dars · Undoshlar',
    title_en: 'Lesson 3 · Consonants',
    author: 'Ibrat Farzandlari',
    minutes: 16,
    desc_uz: 'Birinchi 14 undosh: ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅅ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ.',
    desc_en: 'The first 14 consonants: ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅅ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ.',
    points_uz: ['ㄱ ㄷ ㅂ ㅈ — yumshoq', 'ㅋ ㅌ ㅍ ㅊ — nafas bilan', 'ㅇ boshda tovushsiz, oxirda «ng»'],
    points_en: ['ㄱ ㄷ ㅂ ㅈ are plain', 'ㅋ ㅌ ㅍ ㅊ are aspirated', 'ㅇ is silent at the start and «ng» at the end'],
    cards: [
      { ko: '가', ro: 'ga', uz: 'ㄱ + ㅏ', en: 'ㄱ + ㅏ' },
      { ko: '카', ro: 'ka', uz: 'nafas bilan «k»', en: 'aspirated «k»' },
      { ko: '아', ro: 'a', uz: 'ㅇ tovushsiz', en: 'ㅇ silent' },
    ],
    quiz: [
      { q_uz: '«카» va «가» farqi?', q_en: 'The difference between «카» and «가»?', options: ['Keskinlik', 'Nafas', 'Uzunlik', 'Farqi yo‘q'], answer: 1, hint_uz: 'ㅋ — nafas bilan.', hint_en: 'ㅋ is aspirated.' },
      { q_uz: '«아» da ㅇ qanday o‘qiladi?', q_en: 'How is ㅇ read in «아»?', options: ['ng', 'h', 'tovushsiz', 'n'], answer: 2, hint_uz: 'Faqat «a» eshitiladi.', hint_en: 'Only «a» is heard.' },
    ],
  },
  {
    id: 's4',
    yt: 'JHNjoPfJ3ls',
    track: 'starter',
    level: 12,
    title_uz: '4-dars · Undoshlar 2-qism',
    title_en: 'Lesson 4 · Consonants, part 2',
    author: 'Ibrat Farzandlari',
    minutes: 15,
    desc_uz: 'Qolgan undoshlar va bo‘g‘in yasash: 나, 다, 라, 마.',
    desc_en: 'The remaining consonants and building syllables: 나, 다, 라, 마.',
    points_uz: ['Undosh + unli = bo‘g‘in', 'ㄹ — «r» va «l» orasida', 'ㅁ va ㄴ — burun tovushlari'],
    points_en: ['Consonant + vowel = a syllable', 'ㄹ sits between «r» and «l»', 'ㅁ and ㄴ are nasal'],
    cards: [
      { ko: '나', ro: 'na', uz: 'men; ㄴ+ㅏ', en: 'I; ㄴ+ㅏ' },
      { ko: '라', ro: 'ra', uz: 'ㄹ+ㅏ', en: 'ㄹ+ㅏ' },
      { ko: '마', ro: 'ma', uz: 'ㅁ+ㅏ', en: 'ㅁ+ㅏ' },
    ],
    quiz: [
      { q_uz: '«라» qaysi undosh bilan boshlanadi?', q_en: 'Which consonant starts «라»?', options: ['ㄴ', 'ㄹ', 'ㅁ', 'ㄷ'], answer: 1, hint_uz: '«r/l» tovushi.', hint_en: 'The «r/l» sound.' },
      { q_uz: 'Bo‘g‘in qanday yasaladi?', q_en: 'How is a syllable built?', options: ['Undosh + unli', 'Ikki unli', 'Ikki undosh', 'Faqat unli'], answer: 0, hint_uz: '나 = ㄴ + ㅏ.', hint_en: '나 = ㄴ + ㅏ.' },
    ],
  },
  {
    id: 's5',
    yt: 'ADYGA4nSn_o',
    track: 'starter',
    level: 16,
    title_uz: '5-dars · Qo‘sh undoshlar',
    title_en: 'Lesson 5 · Double consonants',
    author: 'Ibrat Farzandlari',
    minutes: 13,
    desc_uz: 'ㄲ ㄸ ㅃ ㅆ ㅉ — qattiq undoshlar va ularning ma’nosi.',
    desc_en: 'ㄲ ㄸ ㅃ ㅆ ㅉ — the tensed consonants and what they change.',
    points_uz: ['Qattiq undosh — tomoq tarang', '달 (oy) va 딸 (qiz) — ma’no o‘zgaradi', 'ㅆ — keskin «s»'],
    points_en: ['A tensed consonant tightens the throat', '달 (moon) and 딸 (daughter) differ by it', 'ㅆ is a sharp «s»'],
    cards: [
      { ko: '까', ro: 'kka', uz: 'qattiq «k»', en: 'tensed «k»' },
      { ko: '딸', ro: 'ttal', uz: 'qiz farzand', en: 'daughter' },
      { ko: '싸', ro: 'ssa', uz: 'keskin «s»', en: 'sharp «s»' },
    ],
    quiz: [
      { q_uz: '«딸» nima?', q_en: 'What is «딸»?', options: ['oy', 'qiz farzand', 'suv', 'kitob'], answer: 1, hint_uz: 'ㄸ qattiq.', hint_en: 'ㄸ is tensed.' },
      { q_uz: 'Qaysi biri qo‘sh undosh emas?', q_en: 'Which is not a double consonant?', options: ['ㄲ', 'ㄸ', 'ㅂ', 'ㅉ'], answer: 2, hint_uz: 'ㅂ — oddiy undosh.', hint_en: 'ㅂ is a plain consonant.' },
    ],
  },
  {
    id: 's6',
    yt: 'kyOygc7UDtY',
    track: 'starter',
    level: 20,
    title_uz: '6-dars · Diftonglar',
    title_en: 'Lesson 6 · Compound vowels',
    author: 'Ibrat Farzandlari',
    minutes: 14,
    desc_uz: 'ㅐ ㅔ ㅘ ㅙ ㅚ ㅝ ㅞ ㅟ ㅢ — qo‘shma unlilar.',
    desc_en: 'ㅐ ㅔ ㅘ ㅙ ㅚ ㅝ ㅞ ㅟ ㅢ — the compound vowels.',
    points_uz: ['ㅘ = ㅗ + ㅏ', 'ㅚ — «oe» deyiladi, «ve» eshitiladi', 'ㅢ — «ui», bo‘g‘in boshida «i»'],
    points_en: ['ㅘ = ㅗ + ㅏ', 'ㅚ is written «oe» but sounds like «ve»', 'ㅢ is «ui», «i» at the start of a syllable'],
    cards: [
      { ko: '과', ro: 'gwa', uz: 'ㅘ', en: 'ㅘ' },
      { ko: '괴', ro: 'goe', uz: 'ㅚ', en: 'ㅚ' },
      { ko: '귀', ro: 'gwi', uz: 'ㅟ', en: 'ㅟ' },
    ],
    quiz: [
      { q_uz: '«과» qaysi ikki unlidan?', q_en: 'Which two vowels build «과»?', options: ['ㅗ + ㅏ', 'ㅜ + ㅓ', 'ㅏ + ㅣ', 'ㅗ + ㅣ'], answer: 0, hint_uz: 'ㅗ chapda.', hint_en: 'ㅗ comes first.' },
      { q_uz: '«귀» qanday o‘qiladi?', q_en: 'How is «귀» read?', options: ['gwi', 'gwa', 'goe', 'ge'], answer: 0, hint_uz: 'ㅟ = wi.', hint_en: 'ㅟ = wi.' },
    ],
  },
  {
    id: 's7',
    yt: 'eO6dB-Q7MhU',
    track: 'starter',
    level: 24,
    title_uz: '7-dars · Bo‘g‘inlar',
    title_en: 'Lesson 7 · Syllables',
    author: 'Ibrat Farzandlari',
    minutes: 15,
    desc_uz: 'Bo‘g‘in tuzilishi va 받침: 집, 밥, 물, 강.',
    desc_en: 'Syllable structure and 받침: 집, 밥, 물, 강.',
    points_uz: ['Bo‘g‘in = undosh + unli + 받침', '받침 faqat oxirda', 'ㅇ 받침 = «ng»'],
    points_en: ['Syllable = consonant + vowel + batchim', 'The batchim is only final', 'ㅇ as batchim is «ng»'],
    cards: [
      { ko: '집', ro: 'jip', uz: 'uy', en: 'house' },
      { ko: '물', ro: 'mul', uz: 'suv', en: 'water' },
      { ko: '강', ro: 'gang', uz: 'daryo', en: 'river' },
    ],
    quiz: [
      { q_uz: '«물» da 받침 qaysi?', q_en: 'Which is the batchim in «물»?', options: ['ㅁ', 'ㅜ', 'ㄹ', 'yo‘q'], answer: 2, hint_uz: 'Oxirgi undosh.', hint_en: 'The final consonant.' },
      { q_uz: '«강» qanday o‘qiladi?', q_en: 'How is «강» read?', options: ['gan', 'gang', 'gam', 'gat'], answer: 1, hint_uz: 'ㅇ = ng.', hint_en: 'ㅇ = ng.' },
    ],
  },

  /* ── KIIP (Yun Korean TOPIK) ──────────────────────────────────────────── */
  {
    id: 'k1',
    yt: 'eKDb34BGdYY',
    track: 'kiip',
    level: 45,
    title_uz: 'KIIP 3-bosqich · 1-dars',
    title_en: 'KIIP stage 3 · lesson 1',
    author: 'Yun Korean TOPIK',
    minutes: 22,
    desc_uz: 'KIIP 3-bosqich grammatikasi va kundalik suhbat namunasi.',
    desc_en: 'Stage 3 grammar with everyday conversation practice.',
    points_uz: ['-는데 davom yoki zid ma’no', '-지만 faqat «lekin»', 'Suhbatda ohang muhim'],
    points_en: ['-는데 continues or contrasts', '-지만 is only «but»', 'Intonation matters in conversation'],
    cards: [
      { ko: '비가 오는데', ro: 'biga oneunde', uz: 'yomg‘ir yog‘ayapti-yu…', en: 'it is raining, and…' },
      { ko: '바쁘지만', ro: 'bappeujiman', uz: 'band bo‘lsam-da', en: 'although I am busy' },
      { ko: '같이', ro: 'gachi', uz: 'birga', en: 'together' },
    ],
    quiz: [
      { q_uz: '«-지만» qanday ma’no beradi?', q_en: 'What does «-지만» mean?', options: ['sabab', 'lekin', 'davom', 'vaqt'], answer: 1, hint_uz: 'Qarama-qarshilik.', hint_en: 'A contrast.' },
      { q_uz: '«같이» nima?', q_en: 'What is «같이»?', options: ['birga', 'tez', 'yaxshi', 'hozir'], answer: 0, hint_uz: 'Hamkorlik.', hint_en: 'Doing it together.' },
    ],
  },
  {
    id: 'k2',
    yt: 'ZfxBVtdmS5U',
    track: 'kiip',
    level: 49,
    title_uz: 'KIIP 3-bosqich · 2-dars',
    title_en: 'KIIP stage 3 · lesson 2',
    author: 'Yun Korean TOPIK',
    minutes: 21,
    desc_uz: 'Kundalik hayot: ish, vaqt va reja haqida gapirish.',
    desc_en: 'Everyday life: talking about work, time and plans.',
    points_uz: ['-(으)려고 — niyat', '-기 전에 — oldin', 'Vaqt: 시, 분'],
    points_en: ['-(으)려고 expresses intention', '-기 전에 means before', 'Telling time: 시, 분'],
    cards: [
      { ko: '하려고', ro: 'haryeogo', uz: 'qilmoqchi bo‘lib', en: 'intending to do' },
      { ko: '가기 전에', ro: 'gagi jeone', uz: 'borishdan oldin', en: 'before going' },
      { ko: '내일', ro: 'naeil', uz: 'ertaga', en: 'tomorrow' },
    ],
    quiz: [
      { q_uz: '«-기 전에» nima degani?', q_en: 'What does «-기 전에» mean?', options: ['keyin', 'oldin', 'davomida', 'uchun'], answer: 1, hint_uz: 'Vaqtdan oldin.', hint_en: 'Before a time.' },
      { q_uz: '«내일» nima?', q_en: 'What is «내일»?', options: ['bugun', 'kecha', 'ertaga', 'hozir'], answer: 2, hint_uz: 'keyingi kun.', hint_en: 'The next day.' },
    ],
  },
  {
    id: 'k3',
    yt: '9ZmyIDPBvOQ',
    track: 'kiip',
    level: 53,
    title_uz: 'KIIP 3-bosqich · 3-dars',
    title_en: 'KIIP stage 3 · lesson 3',
    author: 'Yun Korean TOPIK',
    minutes: 23,
    desc_uz: 'Sog‘liq va shifokor bilan suhbat.',
    desc_en: 'Health and a conversation at the doctor’s.',
    points_uz: ['-아서/어서 — sabab', '증상 — belgi', '약을 먹다 — dori ichmoq'],
    points_en: ['-아서/어서 gives a reason', '증상 means symptom', '약을 먹다 is to take medicine'],
    cards: [
      { ko: '머리가 아파서', ro: 'meoriga apaseo', uz: 'boshim og‘rigani uchun', en: 'because my head hurts' },
      { ko: '약', ro: 'yak', uz: 'dori', en: 'medicine' },
      { ko: '병원', ro: 'byeongwon', uz: 'kasalxona', en: 'hospital' },
    ],
    quiz: [
      { q_uz: '«-아서/어서» nimani bildiradi?', q_en: 'What does «-아서/어서» express?', options: ['sabab', 'zid', 'taklif', 'o‘tgan zamon'], answer: 0, hint_uz: 'Nega? — shu sabab.', hint_en: 'It answers why.' },
      { q_uz: '«약» nima?', q_en: 'What is «약»?', options: ['dori', 'shifokor', 'kasalxona', 'og‘riq'], answer: 0, hint_uz: 'Ichiladi.', hint_en: 'You take it.' },
    ],
  },
  {
    id: 'k4',
    yt: 'YuPYfVkrvkk',
    track: 'kiip',
    level: 57,
    title_uz: 'KIIP 3-bosqich · 4-dars',
    title_en: 'KIIP stage 3 · lesson 4',
    author: 'Yun Korean TOPIK',
    minutes: 20,
    desc_uz: 'Bank, pochta va rasmiy joylarda muloqot.',
    desc_en: 'Banks, post offices and talking in official places.',
    points_uz: ['-(으)로 — vosita, yo‘nalish', '서류 — hujjat', '신청하다 — ariza bermoq'],
    points_en: ['-(으)로 marks means or direction', '서류 means documents', '신청하다 is to apply'],
    cards: [
      { ko: '버스로', ro: 'beoseuro', uz: 'avtobus bilan', en: 'by bus' },
      { ko: '서류', ro: 'seoryu', uz: 'hujjatlar', en: 'documents' },
      { ko: '신청', ro: 'sincheong', uz: 'ariza', en: 'application' },
    ],
    quiz: [
      { q_uz: '«-(으)로» nimani bildiradi?', q_en: 'What does «-(으)로» mark?', options: ['vosita/yo‘nalish', 'sabab', 'vaqt', 'ega'], answer: 0, hint_uz: '버스로 — avtobus bilan.', hint_en: '버스로 means by bus.' },
      { q_uz: '«서류» nima?', q_en: 'What is «서류»?', options: ['hujjat', 'pul', 'manzil', 'imzo'], answer: 0, hint_uz: 'Hujjatlar.', hint_en: 'Papers.' },
    ],
  },
  {
    id: 'k5',
    yt: 'iulrSazSyfA',
    track: 'kiip',
    level: 68,
    title_uz: 'KIIP 4-bosqich · 1-dars',
    title_en: 'KIIP stage 4 · lesson 1',
    author: 'Yun Korean TOPIK',
    minutes: 24,
    desc_uz: '4-bosqich: jamiyat, ish va rasmiy muloqot.',
    desc_en: 'Stage 4: society, work and formal speech.',
    points_uz: ['-(으)ㄴ/는데 — holat bog‘lanishi', '존댓말 — hurmat tili', '보고서 — hisobot'],
    points_en: ['-(으)ㄴ/는데 links states', '존댓말 is honorific speech', '보고서 means report'],
    cards: [
      { ko: '회사', ro: 'hoesa', uz: 'kompaniya', en: 'company' },
      { ko: '보고서', ro: 'bogoseo', uz: 'hisobot', en: 'report' },
      { ko: '면접', ro: 'myeonjeop', uz: 'suhbat (ishga)', en: 'job interview' },
    ],
    quiz: [
      { q_uz: '«면접» nima?', q_en: 'What is «면접»?', options: ['ish suhbati', 'hisobot', 'yig‘ilish', 'ta’til'], answer: 0, hint_uz: 'Ishga kirishda.', hint_en: 'When getting a job.' },
      { q_uz: '«존댓말» nima?', q_en: 'What is «존댓말»?', options: ['hurmat tili', 'sheva', 'yozuv', 'ohang'], answer: 0, hint_uz: 'Kattalarga.', hint_en: 'Used with elders.' },
    ],
  },
  {
    id: 'k6',
    yt: '2280MoJz-B8',
    track: 'kiip',
    level: 72,
    title_uz: 'KIIP 4-bosqich · 2-dars',
    title_en: 'KIIP stage 4 · lesson 2',
    author: 'Yun Korean TOPIK',
    minutes: 25,
    desc_uz: 'Koreya jamiyati: madaniyat, urf-odat va qoidalar.',
    desc_en: 'Korean society: culture, customs and rules.',
    points_uz: ['문화 — madaniyat', '예절 — odob', '지키다 — rioya qilmoq'],
    points_en: ['문화 means culture', '예절 means etiquette', '지키다 is to keep or follow'],
    cards: [
      { ko: '문화', ro: 'munhwa', uz: 'madaniyat', en: 'culture' },
      { ko: '예절', ro: 'yejeol', uz: 'odob', en: 'etiquette' },
      { ko: '규칙', ro: 'gyuchik', uz: 'qoida', en: 'rule' },
    ],
    quiz: [
      { q_uz: '«예절» nima?', q_en: 'What is «예절»?', options: ['odob', 'qoida', 'madaniyat', 'til'], answer: 0, hint_uz: 'Xulq-atvor.', hint_en: 'Behaviour.' },
      { q_uz: '«규칙» nima?', q_en: 'What is «규칙»?', options: ['qoida', 'odob', 'bayram', 'ovqat'], answer: 0, hint_uz: 'Amal qilinadi.', hint_en: 'You follow it.' },
    ],
  },
  {
    id: 'k7',
    yt: '09SMlL3o7Ns',
    track: 'kiip',
    level: 76,
    title_uz: 'KIIP 4-bosqich · 3-dars',
    title_en: 'KIIP stage 4 · lesson 3',
    author: 'Yun Korean TOPIK',
    minutes: 23,
    desc_uz: 'Yozma topshiriq va imtihon javobi qanday yoziladi.',
    desc_en: 'Writing tasks and how an exam answer is written.',
    points_uz: ['문단 — paragraf', '결론 — xulosa', '왜냐하면 — chunki'],
    points_en: ['문단 means paragraph', '결론 means conclusion', '왜냐하면 means because'],
    cards: [
      { ko: '문단', ro: 'mundan', uz: 'paragraf', en: 'paragraph' },
      { ko: '결론', ro: 'gyeollon', uz: 'xulosa', en: 'conclusion' },
      { ko: '왜냐하면', ro: 'waenyahamyeon', uz: 'chunki', en: 'because' },
    ],
    quiz: [
      { q_uz: '«결론» nima?', q_en: 'What is «결론»?', options: ['xulosa', 'kirish', 'sarlavha', 'misol'], answer: 0, hint_uz: 'Oxirida.', hint_en: 'At the end.' },
      { q_uz: '«왜냐하면» qayerda ishlatiladi?', q_en: 'Where is «왜냐하면» used?', options: ['sabab', 'natija', 'vaqt', 'joy'], answer: 0, hint_uz: 'Chunki.', hint_en: 'Because.' },
    ],
  },

  /* ── TOPIK I & II ─────────────────────────────────────────────────────── */
  {
    id: 't1',
    yt: '9tHn-nPJsH8',
    track: 'topik',
    level: 35,
    title_uz: '96-TOPIK I · tinglash va o‘qish',
    title_en: '96th TOPIK I · listening and reading',
    author: 'TOPIK walk-through',
    minutes: 38,
    desc_uz: 'TOPIK I ning to‘liq tahlili: vaqt taqsimoti va tuzoq savollar.',
    desc_en: 'A full TOPIK I walk-through: time budget and trap questions.',
    points_uz: ['Tinglashda birinchi savollar engil', 'O‘qishda vaqtni bo‘lish muhim', 'Notanish so‘zni kontekstdan toping'],
    points_en: ['The first listening questions are easy', 'Budget your reading time', 'Infer unknown words from context'],
    cards: [
      { ko: '듣기', ro: 'deutgi', uz: 'tinglash', en: 'listening' },
      { ko: '읽기', ro: 'ilkgi', uz: 'o‘qish', en: 'reading' },
      { ko: '시험', ro: 'siheom', uz: 'imtihon', en: 'exam' },
    ],
    quiz: [
      { q_uz: 'TOPIK I qaysi bo‘limlardan iborat?', q_en: 'Which sections does TOPIK I have?', options: ['Tinglash + o‘qish', 'Yozish', 'Gapirish', 'Tinglash + yozish'], answer: 0, hint_uz: 'Yozish TOPIK II da.', hint_en: 'Writing is in TOPIK II.' },
      { q_uz: '«읽기» nima?', q_en: 'What is «읽기»?', options: ['o‘qish', 'tinglash', 'yozish', 'gapirish'], answer: 0, hint_uz: 'O‘qish.', hint_en: 'Reading.' },
    ],
  },
  {
    id: 't2',
    yt: 'uAozQICKp-8',
    track: 'topik',
    level: 62,
    title_uz: 'TOPIK II · tinglash',
    title_en: 'TOPIK II · listening',
    author: 'TOPIK walk-through',
    minutes: 34,
    desc_uz: 'TOPIK II tinglash: uzoq matnlar va tez ohang.',
    desc_en: 'TOPIK II listening: long passages and fast delivery.',
    points_uz: ['Kalit so‘zni oldindan belgilang', 'Raqamlar va vaqtga e’tibor', 'Oxirgi savollar eng qiyin'],
    points_en: ['Mark key words in advance', 'Watch numbers and times', 'The last questions are the hardest'],
    cards: [
      { ko: '대화', ro: 'daehwa', uz: 'suhbat', en: 'conversation' },
      { ko: '질문', ro: 'jilmun', uz: 'savol', en: 'question' },
      { ko: '정답', ro: 'jeongdap', uz: 'to‘g‘ri javob', en: 'correct answer' },
    ],
    quiz: [
      { q_uz: 'TOPIK II tinglashda nimaga e’tibor berish kerak?', q_en: 'What should you watch in TOPIK II listening?', options: ['Raqam va vaqtga', 'Faqat oxiriga', 'Faqat birinchi so‘zga', 'Hech narsaga'], answer: 0, hint_uz: 'Aniq ma’lumot.', hint_en: 'Concrete details.' },
      { q_uz: '«정답» nima?', q_en: 'What is «정답»?', options: ['to‘g‘ri javob', 'savol', 'suhbat', 'imtihon'], answer: 0, hint_uz: 'To‘g‘ri javob.', hint_en: 'The right answer.' },
    ],
  },
  {
    id: 't3',
    yt: 'fyUtgbbphoE',
    track: 'topik',
    level: 70,
    title_uz: 'TOPIK II · o‘qish',
    title_en: 'TOPIK II · reading',
    author: 'TOPIK walk-through',
    minutes: 32,
    desc_uz: 'TOPIK II o‘qish: uzun matn va mantiqiy bog‘lanish.',
    desc_en: 'TOPIK II reading: long texts and logical links.',
    points_uz: ['Avval savolni o‘qing', 'Bog‘lovchilar ma’noni ko‘rsatadi', 'Vaqt: har savolga ~1 daqiqa'],
    points_en: ['Read the question first', 'Conjunctions show the meaning', 'Time: about one minute per question'],
    cards: [
      { ko: '그러나', ro: 'geureona', uz: 'lekin', en: 'however' },
      { ko: '따라서', ro: 'ttaraseo', uz: 'shuning uchun', en: 'therefore' },
      { ko: '문장', ro: 'munjang', uz: 'gap', en: 'sentence' },
    ],
    quiz: [
      { q_uz: '«그러나» qanday bog‘lovchi?', q_en: 'What kind of connector is «그러나»?', options: ['Qarama-qarshi', 'Sabab', 'Vaqt', 'Shart'], answer: 0, hint_uz: '«Lekin».', hint_en: '«But».' },
      { q_uz: '«따라서» nima?', q_en: 'What is «따라서»?', options: ['shuning uchun', 'lekin', 'balki', 'avval'], answer: 0, hint_uz: 'Natija.', hint_en: 'A result.' },
    ],
  },
  {
    id: 't4',
    yt: 'GpFQoq5s7CA',
    track: 'topik',
    level: 82,
    title_uz: 'TOPIK II · 2-mock o‘qish tahlili',
    title_en: 'TOPIK II · mock 2 reading analysis',
    author: 'TOPIK walk-through',
    minutes: 41,
    desc_uz: 'Mock 2 o‘qish qismi: qiyin savollar tahlili.',
    desc_en: 'Mock 2 reading: analysis of the hardest questions.',
    points_uz: ['Xato sababini yozib boring', 'Har mockda bir xil tuzoqlar', 'Vaqtni oxirgi 5 savolga qoldiring'],
    points_en: ['Write down why each mistake happened', 'The same traps repeat in every mock', 'Keep time for the last five questions'],
    cards: [
      { ko: '실수', ro: 'silssu', uz: 'xato', en: 'mistake' },
      { ko: '문제', ro: 'munje', uz: 'masala, savol', en: 'question' },
      { ko: '시간', ro: 'sigan', uz: 'vaqt', en: 'time' },
    ],
    quiz: [
      { q_uz: 'Mockdan keyin nima qilish foydali?', q_en: 'What helps after a mock?', options: ['Xato sababini yozish', 'Ballni unutish', 'Yangi mock', 'Hech narsa'], answer: 0, hint_uz: 'Tahlil.', hint_en: 'Analysis.' },
      { q_uz: '«시간» nima?', q_en: 'What is «시간»?', answer: 0, options: ['vaqt', 'xato', 'savol', 'ball'], hint_uz: 'Soat.', hint_en: 'Clock.' },
    ],
  },

  /* ── English-taught Korean, every level (Talk To Me In Korean, GO! Billy Korean) ────────── */
  {
    id: 'e1',
    yt: 'uNDf0V06m0w',
    track: 'general',
    lang: 'en',
    level: 1,
    title_uz: 'Learn to Read Korean | Full Hangeul Course',
    title_en: 'Learn to Read Korean | Full Hangeul Course',
    author: 'Talk To Me In Korean',
    minutes: 34,
    desc_uz: 'Ingliz tilida to‘liq Hangul kursi: harflar, bo‘g‘inlar va o‘qish.',
    desc_en: 'A complete Hangul course in English: the letters, the syllable blocks and how to read.',
    points_uz: [
      'Hangul — fonetik alifbo: har bir harf bitta tovush.',
      'Unli shakli: ㅏ ㅓ ㅗ ㅜ + ㅣ yoki ㅡ = qo‘shma unli.',
      'Bo‘g‘in: undosh + unli (+ 받침).',
    ],
    points_en: [
      'Hangul is a phonetic alphabet: one letter, one sound.',
      'Vowel shapes: ㅏ ㅓ ㅗ ㅜ + ㅣ or ㅡ make the compound vowels.',
      'A syllable is consonant + vowel (+ batchim).',
    ],
    cards: [
      { ko: '한글', ro: 'hangeul', uz: 'Koreys yozuvi', en: 'the Korean writing system' },
      { ko: '모음', ro: 'moeum', uz: 'unli', en: 'vowel' },
      { ko: '받침', ro: 'batchim', uz: 'bo‘g‘in oxiridagi undosh', en: 'final consonant of a syllable' },
    ],
    quiz: [
      { q_uz: 'Hangul qanday alifbo?', q_en: 'What kind of writing system is Hangul?', options: ['Fonetik', 'Iyeroglif', 'Sillabik', 'Alifbo emas'], answer: 0, hint_uz: 'Harf = tovush.', hint_en: 'One letter, one sound.' },
      { q_uz: '«받침» nima?', q_en: 'What is «받침»?', options: ['Birinchi undosh', 'Oxirgi undosh', 'Unli', 'Bo‘g‘in soni'], answer: 1, hint_uz: 'Bo‘g‘in oxirida.', hint_en: 'It sits at the end of a syllable.' },
    ],
  },
  {
    id: 'e2',
    yt: 'VZLo2lSjCsM',
    track: 'general',
    lang: 'en',
    level: 6,
    title_uz: 'Beginner Korean #4: Learning 한글 Syllable Blocks',
    title_en: 'Beginner Korean #4: Learning 한글 Syllable Blocks',
    author: 'GO! Billy Korean',
    minutes: 18,
    desc_uz: 'Bo‘g‘in bloklari qanday yasaladi: 가, 한, 국.',
    desc_en: 'How syllable blocks are built: 가, 한, 국.',
    points_uz: ['Blok chapdan o‘ngga, yuqoridan pastga o‘qiladi.', '받침 pastda turadi.', 'Ikki bo‘g‘inli so‘z: 한 + 국.'],
    points_en: ['A block is read left to right, top to bottom.', 'The batchim sits at the bottom.', 'Two-block words: 한 + 국.'],
    cards: [
      { ko: '가', ro: 'ga', uz: 'ㄱ + ㅏ', en: 'ㄱ + ㅏ' },
      { ko: '한', ro: 'han', uz: 'ㅎ + ㅏ + ㄴ', en: 'ㅎ + ㅏ + ㄴ' },
      { ko: '국', ro: 'guk', uz: 'ㄱ + ㅜ + ㄱ', en: 'ㄱ + ㅜ + ㄱ' },
    ],
    quiz: [
      { q_uz: '«한» bo‘g‘inida 받침 qaysi?', q_en: 'Which letter is the batchim in «한»?', options: ['ㅎ', 'ㅏ', 'ㄴ', 'yo‘q'], answer: 2, hint_uz: 'Pastdagi undosh.', hint_en: 'The consonant at the bottom.' },
      { q_uz: '«국» qanday o‘qiladi?', q_en: 'How is «국» read?', options: ['gu', 'guk', 'gun', 'gung'], answer: 1, hint_uz: 'ㄱ bilan tugaydi.', hint_en: 'It ends in ㄱ.' },
    ],
  },
  {
    id: 'e3',
    yt: 'v8HgG1BAdzI',
    track: 'general',
    lang: 'en',
    level: 24,
    title_uz: 'Korean Sentence Building Workshop',
    title_en: 'Korean Sentence Building Workshop',
    author: 'Talk To Me In Korean',
    minutes: 22,
    desc_uz: 'Gap qurish: so‘z tartibi va qo‘shimchalar bilan o‘ynash.',
    desc_en: 'Building sentences: word order and moving the particles around.',
    points_uz: ['Tartib: ega + to‘ldiruvchi + fe’l.', 'Qo‘shimcha ma’noni belgilaydi, tartib emas.', 'Fe’l oxiri ohangni belgilaydi.'],
    points_en: ['Order: subject + object + verb.', 'The particle marks the role, not the position.', 'The verb ending sets the tone.'],
    cards: [
      { ko: '저는 물을 마셔요', ro: 'jeoneun mureul masyeoyo', uz: 'Men suv ichaman', en: 'I drink water' },
      { ko: '밥을 먹어요', ro: 'babeul meogeoyo', uz: 'Ovqat yeyapman', en: 'I am eating' },
      { ko: '친구를 만나요', ro: 'chingureul mannayo', uz: 'Do‘stim bilan uchrashaman', en: 'I meet a friend' },
    ],
    quiz: [
      { q_uz: 'Koreys gapida fe’l qayerda turadi?', q_en: 'Where does the verb sit in a Korean sentence?', options: ['Boshida', 'O‘rtasida', 'Oxirida', 'Yo‘q'], answer: 2, hint_uz: 'SOV.', hint_en: 'Subject–object–verb.' },
      { q_uz: '«-을/를» nimani belgilaydi?', q_en: 'What does «-을/를» mark?', options: ['To‘ldiruvchi', 'Ega', 'Joy', 'Vaqt'], answer: 0, hint_uz: 'Nimani?', hint_en: 'The thing acted on.' },
    ],
  },
  {
    id: 'e4',
    yt: 'OgWfQJx0tEA',
    track: 'general',
    lang: 'en',
    level: 58,
    title_uz: 'Intermediate Grammar: -(으)려면 «If you want to»',
    title_en: 'Intermediate Grammar: -(으)려면 «If you want to»',
    author: 'GO! Billy Korean',
    minutes: 16,
    desc_uz: '«-(으)려면» — agar biror narsa qilmoqchi bo‘lsangiz.',
    desc_en: '«-(으)려면» — if you intend to do something.',
    points_uz: ['려면 fe’l o‘zagiga qo‘shiladi.', 'Keyingi gap ko‘pincha «-아/어야 하다» bilan keladi.', 'Reja va shartni bir gapda beradi.'],
    points_en: ['려면 attaches to the verb stem.', 'The next clause usually takes «-아/어야 하다».', 'It states an intention and its condition in one sentence.'],
    cards: [
      { ko: '가려면', ro: 'garyeomyeon', uz: 'bormoqchi bo‘lsangiz', en: 'if you intend to go' },
      { ko: '배우려면', ro: 'baeuryeomyeon', uz: 'o‘rganmoqchi bo‘lsangiz', en: 'if you want to learn' },
      { ko: '일찍 일어나야 해요', ro: 'iljjik ireonaya haeyo', uz: 'erta turish kerak', en: 'you have to get up early' },
    ],
    quiz: [
      { q_uz: '«-(으)려면» nimani bildiradi?', q_en: 'What does «-(으)려면» express?', options: ['Maqsad + shart', 'O‘tgan zamon', 'Hurmat', 'Inkor'], answer: 0, hint_uz: '«Agar … qilmoqchi bo‘lsangiz».', hint_en: '«If you intend to…».' },
      { q_uz: 'Keyingi gap odatda qaysi shaklda bo‘ladi?', q_en: 'Which form usually follows?', options: ['-고', '-아/어야 하다', '-지만', '-는데'], answer: 1, hint_uz: 'Majburiyat.', hint_en: 'An obligation.' },
    ],
  },
  {
    id: 'e5',
    yt: 'pOZjQu4yDac',
    track: 'general',
    lang: 'en',
    level: 64,
    title_uz: 'Intermediate: «Compared to» — 에 비하다 / 보다',
    title_en: 'Intermediate: «Compared to» — 에 비하다 / 보다',
    author: 'GO! Billy Korean',
    minutes: 15,
    desc_uz: 'Taqqoslash: «-에 비해서» va «-보다».',
    desc_en: 'Comparison: «-에 비해서» and «-보다».',
    points_uz: ['«-보다» — oddiy taqqoslash.', '«-에 비해서» — rasmiyroq, «nisbatan».', 'Ikkisi ham «더» bilan ishlaydi.'],
    points_en: ['«-보다» is the everyday comparison.', '«-에 비해서» is more formal, «compared with».', 'Both pair with «더».'],
    cards: [
      { ko: '이것보다', ro: 'igeotboda', uz: 'bundan ko‘ra', en: 'than this' },
      { ko: '작년에 비해서', ro: 'jangnyeone bihaeseo', uz: 'o‘tgan yilga nisbatan', en: 'compared to last year' },
      { ko: '더 비싸요', ro: 'deo bissayo', uz: 'qimmatroq', en: 'more expensive' },
    ],
    quiz: [
      { q_uz: 'Qaysi biri rasmiyroq?', q_en: 'Which is more formal?', options: ['-보다', '-에 비해서', 'ikkisi bir xil', 'hech biri'], answer: 1, hint_uz: '«에 비해서».', hint_en: '«에 비해서».' },
      { q_uz: 'Taqqoslashda qaysi so‘z ko‘p ishlatiladi?', q_en: 'Which word usually accompanies a comparison?', options: ['더', '아주', '너무', '조금'], answer: 0, hint_uz: '«Ko‘proq».', hint_en: '«More».' },
    ],
  },
  {
    id: 'e6',
    yt: '-xGr7z6OKdc',
    track: 'general',
    lang: 'en',
    level: 82,
    title_uz: 'Advanced Grammar: ~답시고',
    title_en: 'Advanced Grammar: ~답시고',
    author: 'GO! Billy Korean',
    minutes: 14,
    desc_uz: '«~답시고» — «…deb» istehzo yoki tanqid bilan.',
    desc_en: '«~답시고» — «saying that…» with irony or criticism.',
    points_uz: ['Ko‘pincha salbiy ohangda ishlatiladi.', 'Fe’l o‘zagiga «-답시고» qo‘shiladi.', 'Yozma va nutqda uchrashadi.'],
    points_en: ['It usually carries a negative tone.', 'It attaches to a verb stem as «-답시고».', 'It appears in writing and speech.'],
    cards: [
      { ko: '공부한답시고', ro: 'gongbuhandapsigo', uz: 'o‘qidim deb', en: 'claiming to study' },
      { ko: '도와준답시고', ro: 'dowajundapsigo', uz: 'yordam berdim deb', en: 'claiming to help' },
      { ko: '결국 망쳤어요', ro: 'gyeolguk mangchyeosseoyo', uz: 'oxiri buzdi', en: 'and it went wrong in the end' },
    ],
    quiz: [
      { q_uz: '«~답시고» qanday ohang beradi?', q_en: 'What tone does «~답시고» carry?', options: ['Istehzo/tanqid', 'Hurmat', 'Sevgi', 'Rasmiy'], answer: 0, hint_uz: 'Salbiy.', hint_en: 'Negative.' },
      { q_uz: 'Qaysi darajaga mos?', q_en: 'Which level is it?', options: ['Boshlang‘ich', 'O‘rta', 'Yuqori', '0%'], answer: 2, hint_uz: 'Advanced.', hint_en: 'Advanced.' },
    ],
  },
  {
    id: 'e7',
    yt: 'va7yo8-XVHg',
    track: 'topik',
    lang: 'en',
    level: 88,
    title_uz: 'TOPIK II Strategy & Final Step',
    title_en: 'TOPIK II Strategy & Final Step',
    author: 'Talk To Me In Korean',
    minutes: 26,
    desc_uz: 'TOPIK II strategiyasi: vaqt, bo‘limlar va oxirgi qadam.',
    desc_en: 'TOPIK II strategy: time, sections and the final step.',
    points_uz: ['Vaqtni bo‘limlarga bo‘ling.', '쓰기 da shablon ishlating.', 'Oxirgi haftada faqat takrorlash.'],
    points_en: ['Split the time across the sections.', 'Use a template in 쓰기.', 'In the last week, review only.'],
    cards: [
      { ko: '전략', ro: 'jeollyak', uz: 'strategiya', en: 'strategy' },
      { ko: '시간 배분', ro: 'sigan baebun', uz: 'vaqtni bo‘lish', en: 'time allocation' },
      { ko: '마지막 단계', ro: 'majimak dangye', uz: 'oxirgi qadam', en: 'the final step' },
    ],
    quiz: [
      { q_uz: 'TOPIK II da eng qimmat qism qaysi?', q_en: 'Which part carries the most weight in TOPIK II?', options: ['쓰기', '듣기', '읽기', 'gapirish'], answer: 0, hint_uz: 'Yozish.', hint_en: 'Writing.' },
      { q_uz: 'Oxirgi haftada nima qilish kerak?', q_en: 'What should you do in the final week?', options: ['Yangi mavzu', 'Faqat takrorlash', 'Dam olish', 'Boshqa imtihon'], answer: 1, hint_uz: 'Takrorlash.', hint_en: 'Review.' },
    ],
  },
]

/** The language a lesson is taught in; the curated Uzbek set is the default. */
export const studioLang = (v: StudioVideo): 'uz' | 'en' => v.lang ?? 'uz'

/**
 * The list a learner sees: the lessons taught in their interface language first, then the rest, each
 * group still in 0% → 100% order. `filter` narrows it when they ask for one language only.
 */
export const studioFor = (track: StudioTrack, opts: { lang?: 'uz' | 'en'; filter?: 'auto' | 'uz' | 'en' } = {}): StudioVideo[] => {
  const filter = opts.filter ?? 'auto'
  const list = STUDIO.filter((v) => v.track === track).sort((a, b) => a.level - b.level)
  if (filter !== 'auto') return list.filter((v) => studioLang(v) === filter)
  const want = opts.lang ?? 'uz'
  return [...list.filter((v) => studioLang(v) === want), ...list.filter((v) => studioLang(v) !== want)]
}
