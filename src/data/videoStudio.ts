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
  /** optional English choices for the English interface (same order as `options`, same `answer`) */
  options_en?: string[]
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
/** The English-taught side links to the Talk To Me In Korean channel on YouTube. */
export const STUDIO_PLAYLIST_EN = 'https://www.youtube.com/@talktomeinkorean'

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
      { q_uz: 'Hangul qanday alifbo?', q_en: 'What kind of writing system is Hangul?', options: ['Fonetik', 'Iyeroglif', 'Sillabik', 'Alifbo emas'], options_en: ['Phonetic', 'Logographic', 'Syllabic', 'Not an alphabet'], answer: 0, hint_uz: 'Harf = tovush.', hint_en: 'One letter, one sound.' },
      { q_uz: '«받침» nima?', q_en: 'What is «받침»?', options: ['Birinchi undosh', 'Oxirgi undosh', 'Unli', 'Bo‘g‘in soni'], options_en: ['First consonant', 'Final consonant', 'Vowel', 'Number of syllables'], answer: 1, hint_uz: 'Bo‘g‘in oxirida.', hint_en: 'It sits at the end of a syllable.' },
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
      { q_uz: '«한» bo‘g‘inida 받침 qaysi?', q_en: 'Which letter is the batchim in «한»?', options: ['ㅎ', 'ㅏ', 'ㄴ', 'yo‘q'], options_en: ['ㅎ', 'ㅏ', 'ㄴ', 'none'], answer: 2, hint_uz: 'Pastdagi undosh.', hint_en: 'The consonant at the bottom.' },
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
      { q_uz: 'Koreys gapida fe’l qayerda turadi?', q_en: 'Where does the verb sit in a Korean sentence?', options: ['Boshida', 'O‘rtasida', 'Oxirida', 'Yo‘q'], options_en: ['At the beginning', 'In the middle', 'At the end', 'Nowhere'], answer: 2, hint_uz: 'SOV.', hint_en: 'Subject–object–verb.' },
      { q_uz: '«-을/를» nimani belgilaydi?', q_en: 'What does «-을/를» mark?', options: ['To‘ldiruvchi', 'Ega', 'Joy', 'Vaqt'], options_en: ['Object', 'Subject', 'Place', 'Time'], answer: 0, hint_uz: 'Nimani?', hint_en: 'The thing acted on.' },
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
      { q_uz: '«-(으)려면» nimani bildiradi?', q_en: 'What does «-(으)려면» express?', options: ['Maqsad + shart', 'O‘tgan zamon', 'Hurmat', 'Inkor'], options_en: ['Purpose + condition', 'Past tense', 'Honorific', 'Negative'], answer: 0, hint_uz: '«Agar … qilmoqchi bo‘lsangiz».', hint_en: '«If you intend to…».' },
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
      { q_uz: 'Qaysi biri rasmiyroq?', q_en: 'Which is more formal?', options: ['-보다', '-에 비해서', 'ikkisi bir xil', 'hech biri'], options_en: ['-보다', '-에 비해서', 'both the same', 'neither'], answer: 1, hint_uz: '«에 비해서».', hint_en: '«에 비해서».' },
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
      { q_uz: '«~답시고» qanday ohang beradi?', q_en: 'What tone does «~답시고» carry?', options: ['Istehzo/tanqid', 'Hurmat', 'Sevgi', 'Rasmiy'], options_en: ['Irony / criticism', 'Honorific', 'Affection', 'Formal'], answer: 0, hint_uz: 'Salbiy.', hint_en: 'Negative.' },
      { q_uz: 'Qaysi darajaga mos?', q_en: 'Which level is it?', options: ['Boshlang‘ich', 'O‘rta', 'Yuqori', '0%'], options_en: ['Beginner', 'Intermediate', 'Advanced', '0%'], answer: 2, hint_uz: 'Advanced.', hint_en: 'Advanced.' },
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
      { q_uz: 'TOPIK II da eng qimmat qism qaysi?', q_en: 'Which part carries the most weight in TOPIK II?', options: ['쓰기', '듣기', '읽기', 'gapirish'], options_en: ['쓰기', '듣기', '읽기', 'speaking'], answer: 0, hint_uz: 'Yozish.', hint_en: 'Writing.' },
      { q_uz: 'Oxirgi haftada nima qilish kerak?', q_en: 'What should you do in the final week?', options: ['Yangi mavzu', 'Faqat takrorlash', 'Dam olish', 'Boshqa imtihon'], options_en: ['A new topic', 'Review only', 'Rest', 'Another exam'], answer: 1, hint_uz: 'Takrorlash.', hint_en: 'Review.' },
    ],
  },

  /* ── English-taught KIIP (K-Catalogue, EASY KOREAN ACADEMY, HanSups, Say Speaking) ────────── */
  {
    id: 'ke1',
    yt: 'P1OowOLWf8A',
    track: 'kiip',
    lang: 'en',
    level: 34,
    title_uz: 'KIIP 1-bosqich · 이에요/예요 (1-qism)',
    title_en: 'KIIP Level 1 · 이에요/예요, Part 1',
    author: 'K-Catalogue',
    minutes: 8,
    desc_uz: 'KIIP 1-bosqichning birinchi grammatikasi ingliz tilida tushuntirilgan: ot bilan «— dir» ma’nosini berish.',
    desc_en: 'A KIIP Level 1 lesson taught in English: the course-opening pattern 이에요/예요 used with nouns.',
    points_uz: [
      '이에요 undosh bilan tugagan otdan keyin keladi: 물이에요 («bu suv»).',
      '예요 unli bilan tugagan otdan keyin keladi: 사과예요 («bu olma»).',
      'Savol shakli — 이에요? / 예요?; oxirgi ohang ko‘tariladi.',
    ],
    points_en: [
      '이에요 follows a noun that ends in a consonant: 물이에요 («it is water»).',
      '예요 follows a noun that ends in a vowel: 사과예요 («it is an apple»).',
      'For a question use 이에요? / 예요? with a rising intonation.',
    ],
    cards: [
      { ko: '이에요', ro: 'ieyo', uz: '— dir (undoshdan keyin)', en: 'is / am / are (after a consonant)' },
      { ko: '예요', ro: 'yeyo', uz: '— dir (unlidan keyin)', en: 'is / am / are (after a vowel)' },
      { ko: '학생이에요', ro: 'haksaeng-ieyo', uz: 'Men talabaman', en: 'I am a student' },
    ],
    quiz: [
      { q_uz: 'Qaysi qo‘shimcha unlidan keyin keladi?', q_en: 'Which ending is used after a vowel?', options: ['이에요', '예요', '을', '가'], answer: 1, hint_uz: '«사과…» deb aytib ko‘ring.', hint_en: 'Say it after 사과.' },
      { q_uz: '«물이에요» nimani bildiradi?', q_en: 'What does «물이에요» mean?', options: ['Bu olma', 'Bu suv', 'Bu kitob', 'Bu uy'], options_en: ['This is an apple', 'This is water', 'This is a book', 'This is a house'], answer: 1, hint_uz: '물 — suv.', hint_en: '물 means water.' },
    ],
  },
  {
    id: 'ke2',
    yt: 'd3sb_A7BWgY',
    track: 'kiip',
    lang: 'en',
    level: 30,
    title_uz: 'KIIP 1-bosqich · 1-dars: Salomlashish (inglizcha izoh)',
    title_en: 'KIIP Level 1 · Unit 1: Hello (English explanation)',
    author: 'EASY KOREAN ACADEMY',
    minutes: 5,
    desc_uz: 'KIIP 1-bosqichning 1-darsi ingliz tilida: birinchi salomlashish, ismni so‘rash va o‘zini tanishtirish.',
    desc_en: 'KIIP Level 1 Unit 1 explained in English: your first greetings, asking a name and a polite self-introduction.',
    points_uz: [
      '안녕하세요 — kundalik xushmuomala salom; 안녕하십니까 rasmiyroq.',
      'Ismni 이름이 뭐예요? bilan so‘raladi, javob 저는 …이에요/예요.',
      'Birinchi ismga 씨 qo‘shish kattalar orasida xushmuomala muomala: 민수 씨.',
    ],
    points_en: [
      '안녕하세요 is the everyday polite greeting; 안녕하십니까 is more formal.',
      'Ask a name with 이름이 뭐예요? and answer with 저는 …이에요/예요.',
      'Adding 씨 after a first name (민수 씨) is a friendly, polite way to address an adult.',
    ],
    cards: [
      { ko: '안녕하세요', ro: 'annyeonghaseyo', uz: 'Assalomu alaykum', en: 'Hello (polite)' },
      { ko: '이름', ro: 'ireum', uz: 'ism', en: 'name' },
      { ko: '반갑습니다', ro: 'bangapseumnida', uz: 'Tanishganimdan xursandman', en: 'Nice to meet you (formal)' },
      { ko: '저', ro: 'jeo', uz: 'men (kamtarona)', en: 'I (humble)' },
    ],
    quiz: [
      { q_uz: '«이름이 뭐예요?» nima deb so‘raydi?', q_en: 'What does «이름이 뭐예요?» ask?', options: ['Ismingiz nima?', 'Qayerdansiz?', 'Yoshingiz nechida?', 'Qandaysiz?'], options_en: ['What is your name?', 'Where are you from?', 'How old are you?', 'How are you?'], answer: 0, hint_uz: '이름 — ism.', hint_en: '이름 means name.' },
      { q_uz: 'Qaysi salomlashish eng rasmiy?', q_en: 'Which greeting is the most formal?', options: ['안녕', '안녕하세요', '안녕하십니까', '반가워'], answer: 2, hint_uz: '— 십니까 oxiri.', hint_en: 'It ends in -십니까.' },
    ],
  },
  {
    id: 'ke3',
    yt: 'YdlPcX6EgEk',
    track: 'kiip',
    lang: 'en',
    level: 40,
    title_uz: 'KIIP 1-bosqich · 7-dars: Restoranda buyurtma (inglizcha izoh)',
    title_en: 'KIIP Level 1 · Unit 7: Ordering food (English explanation)',
    author: 'EASY KOREAN ACADEMY',
    minutes: 9,
    desc_uz: 'KIIP 1-bosqichning 7-darsi ingliz tilida: restoranda taom buyurtma qilish va sanash so‘zlari.',
    desc_en: 'KIIP Level 1 Unit 7 explained in English: ordering food in a restaurant and the counters that go with numbers.',
    points_uz: [
      '주세요 — «iltimos bering»: buyurtma berishda ishlatiladi (김치찌개 하나 주세요).',
      'Sanash so‘zlari: 개 (narsalar), 잔 (piyolalar), 병 (shishalar), 명 (odamlar).',
      'Narxni 얼마예요? («qancha?») bilan so‘rang.',
    ],
    points_en: [
      '주세요 means «please give me» and is the basic restaurant order (김치찌개 하나 주세요).',
      'Counters: 개 for things, 잔 for cups or glasses, 병 for bottles, 명 for people.',
      'Ask the price with 얼마예요? («how much is it?»).',
    ],
    cards: [
      { ko: '주세요', ro: 'juseyo', uz: 'iltimos bering', en: 'please give me' },
      { ko: '한 잔', ro: 'han jan', uz: 'bir piyola', en: 'one cup / glass' },
      { ko: '두 개', ro: 'du gae', uz: 'ikkita', en: 'two items' },
      { ko: '얼마예요?', ro: 'eolmayeyo?', uz: 'Qancha turadi?', en: 'How much is it?' },
    ],
    quiz: [
      { q_uz: '«커피 두 잔 주세요» nima degani?', q_en: 'What does «커피 두 잔 주세요» mean?', options: ['Ikki stakan kofe bering', 'Bir stakan kofe bering', 'Kofe yo‘q', 'Hisobni bering'], options_en: ['Give me two cups of coffee', 'Give me one cup of coffee', 'No coffee', 'The bill, please'], answer: 0, hint_uz: '두 — ikki, 잔 — stakan.', hint_en: '두 = two, 잔 = cup.' },
      { q_uz: 'Shishalar uchun qaysi sanash so‘zi ishlatiladi?', q_en: 'Which counter is used for bottles?', options: ['개', '잔', '병', '명'], answer: 2, hint_uz: '«Shisha» ma’nosidagi so‘z.', hint_en: 'The word also means «bottle».' },
    ],
  },
  {
    id: 'ke4',
    yt: 'kj8v8y_YQPg',
    track: 'kiip',
    lang: 'en',
    level: 26,
    title_uz: 'KIIP 사전평가 nima? — bir sahifada to‘liq xarita',
    title_en: 'What Is the KIIP 사전평가? The Whole Thing on One Map',
    author: 'HanSups · KIIP 사전평가 Prep',
    minutes: 5,
    desc_uz: 'KIIP joylashtirish imtihoni ingliz tilida: yozma va og‘zaki qismlar, ballar va darajalar.',
    desc_en: 'The KIIP placement test explained in English: the written and oral parts, the points, and the levels they decide.',
    points_uz: [
      '사전평가 — joylashtirish imtihoni: yozma 75 ball + og‘zaki 25 ball.',
      'Yozma: 48 test savoli + 2 qisqa javob; og‘zaki: o‘qish, savol-javob va suhbat.',
      'Jami ball 0–5-bosqichni belgilaydi; og‘zaki 3 balldan past bo‘lsa, yozma balldan qat’i nazar 0-bosqich.',
    ],
    points_en: [
      'The KIIP 사전평가 is a placement test: 75 points written + 25 points oral.',
      'Written: 48 multiple-choice questions + 2 short answers; oral: reading aloud, Q&A and conversation.',
      'The total places you in Level 0–5; an oral score under 3 sends you to Level 0 whatever the written score.',
    ],
    cards: [
      { ko: '사전평가', ro: 'sajeon pyeongga', uz: 'joylashtirish imtihoni', en: 'KIIP placement test' },
      { ko: '구술시험', ro: 'gusul siheom', uz: 'og‘zaki imtihon', en: 'oral exam' },
      { ko: '단계', ro: 'dangye', uz: 'bosqich', en: 'level / stage' },
      { ko: '사회통합프로그램', ro: 'sahoe tonghap peurogeuraem', uz: 'KIIP dasturi', en: 'Korea Immigration and Integration Program' },
    ],
    quiz: [
      { q_uz: 'Yozma qism necha ball?', q_en: 'How many points is the written part worth?', options: ['25', '50', '75', '100'], answer: 2, hint_uz: 'Og‘zaki 25 ball; jami 100.', hint_en: 'The oral part is 25; the total is 100.' },
      { q_uz: 'Og‘zaki ball 3 dan past bo‘lsa nima bo‘ladi?', q_en: 'What happens if the oral score is below 3?', options: ['1-bosqich', '0-bosqich', 'Imtihon bekor', '3-bosqich'], options_en: ['Level 1', 'Level 0', 'Exam cancelled', 'Level 3'], answer: 1, hint_uz: 'Eng past bosqich.', hint_en: 'The lowest level.' },
    ],
  },
  {
    id: 'ke5',
    yt: '2tA9dSSDCgk',
    track: 'kiip',
    lang: 'en',
    level: 28,
    title_uz: 'KIIP 사전평가 haqida hamma narsa — to‘liq qo‘llanma',
    title_en: 'Everything about the KIIP Placement Test — The Complete Guide',
    author: 'Say Speaking 1:1 Online Korean Tutoring',
    minutes: 11,
    desc_uz: 'Imtihon kuni nimalar kerak bo‘ladi va KIIP joylashtirish imtihoni qanday o‘tadi — ingliz tilida.',
    desc_en: 'What test day looks like and how the KIIP placement test is scored and graded, explained in English.',
    points_uz: [
      'Imtihonga ARC va chop etilgan 응시표 (kirish taloni) olib boriladi.',
      'Yozma: 50 savol, 50 daqiqa (48 test + 2 bo‘sh joy), har biri 1,5 ball — jami 75.',
      'Og‘zaki: 5 savol × 5 ball = 25; javobni bilmasangiz ham «죄송합니다, 잘 모르겠습니다» deb ayting.',
    ],
    points_en: [
      'Bring your ARC and the printed 응시표 (test ticket) on test day.',
      'Written: 50 questions in 50 minutes (48 multiple-choice + 2 fill-in-the-blank), 1.5 points each — 75 in total.',
      'Oral: 5 questions × 5 points = 25; if you do not know, still answer «죄송합니다, 잘 모르겠습니다».',
    ],
    cards: [
      { ko: '응시표', ro: 'eungsipyo', uz: 'imtihon taloni', en: 'test ticket / admission slip' },
      { ko: '외국인등록증', ro: 'oegugin deungnokjeung', uz: 'ARC (chet ellik guvohnomasi)', en: 'Alien Registration Card (ARC)' },
      { ko: '잘 모르겠습니다', ro: 'jal moreugesseumnida', uz: 'Bilmayman / ishonchim komil emas', en: 'I am not sure / I do not know' },
      { ko: '시험장', ro: 'siheomjang', uz: 'imtihon joyi', en: 'test site' },
    ],
    quiz: [
      { q_uz: 'Yozma qismda nechta savol bor?', q_en: 'How many questions are on the written test?', options: ['40', '48', '50', '60'], answer: 2, hint_uz: '48 test + 2 yozma.', hint_en: '48 multiple-choice + 2 written.' },
      { q_uz: 'Imtihon kunida majburiy nima olib boriladi?', q_en: 'What must you bring on test day?', options: ['ARC va chop etilgan talon', 'Faqat pasport', 'Socinet ID', 'Telefon'], options_en: ['ARC and the printed ticket', 'Passport only', 'Socinet ID', 'Phone'], answer: 0, hint_uz: 'Chet ellik guvohnomasi.', hint_en: 'Your Alien Registration Card.' },
    ],
  },
  {
    id: 'ke6',
    yt: '6RufUP4R2-Y',
    track: 'kiip',
    lang: 'en',
    level: 24,
    title_uz: 'KIIP ga qanday ariza beriladi va imtihonga tayyorlanish',
    title_en: 'How to apply for KIIP and prepare for the placement test',
    author: 'Say Speaking 1:1 Online Korean Tutoring',
    minutes: 3,
    desc_uz: 'KIIP ga ro‘yxatdan o‘tish va joylashtirish imtihoniga qisqa inglizcha yo‘l xaritasi.',
    desc_en: 'A short English guide to signing up for KIIP and getting ready for the placement test.',
    points_uz: [
      'KIIP ga socinet.go.kr saytida ariza beriladi va 사전평가 topshiriladi.',
      'Test natijasi qaysi bosqichdan (0–5) boshlashingizni belgilaydi.',
      'Kundalik so‘zlashuv va asosiy grammatikani oldindan takrorlash darajani oshiradi.',
    ],
    points_en: [
      'Apply for KIIP on socinet.go.kr and take the 사전평가 placement test.',
      'Your test result decides which level (0–5) you start from.',
      'Revising everyday conversation and basic grammar beforehand lifts your placement level.',
    ],
    cards: [
      { ko: '신청하다', ro: 'sincheonghada', uz: 'ariza bermoq', en: 'to apply' },
      { ko: '준비하다', ro: 'junbihada', uz: 'tayyorlanmoq', en: 'to prepare' },
      { ko: '사회통합', ro: 'sahoe tonghap', uz: 'ijtimoiy integratsiya', en: 'social integration' },
      { ko: '수업', ro: 'sueop', uz: 'dars', en: 'class / lesson' },
    ],
    quiz: [
      { q_uz: 'KIIP ga qayerda ariza beriladi?', q_en: 'Where do you apply for KIIP?', options: ['socinet.go.kr', 'topik.go.kr', 'hikorea.go.kr', 'studyinkorea.go.kr'], answer: 0, hint_uz: 'KIIP rasmiy sayti.', hint_en: 'The official KIIP website.' },
      { q_uz: 'Qaysi imtihon boshlang‘ich bosqichni belgilaydi?', q_en: 'Which test decides your starting level?', options: ['TOPIK II', '사전평가', '수능', 'TOEIC'], answer: 1, hint_uz: 'Joylashtirish testi.', hint_en: 'The placement test.' },
    ],
  },

  /* ── English-taught TOPIK (TOPIK GUIDE, Ask Me Korean, TTMIK, Korean Gem, Ewan Smith) ───── */
  {
    id: 'te1',
    yt: 'sG4pYMsouoA',
    track: 'topik',
    lang: 'en',
    level: 30,
    title_uz: 'TOPIK imtihoni — to‘liq tanishtiruv',
    title_en: 'TOPIK Test — A Complete Introduction',
    author: 'Learn Korean with TOPIK GUIDE',
    minutes: 12,
    desc_uz: 'TOPIK I va II ning tuzilishi ingliz tilida: bo‘limlar, ballar va darajalar.',
    desc_en: 'TOPIK I and TOPIK II explained in English: the sections, the scoring and the levels.',
    points_uz: [
      'TOPIK I — 1–2-darajalar: faqat 듣기 (tinglash) va 읽기 (o‘qish).',
      'TOPIK II — 3–6-darajalar: 듣기, 읽기 va 쓰기 (yozish) qo‘shiladi.',
      'Har bo‘lim o‘z maksimum baliga ega; jami ball darajani belgilaydi.',
    ],
    points_en: [
      'TOPIK I is for Levels 1–2 and has only 듣기 (listening) and 읽기 (reading).',
      'TOPIK II is for Levels 3–6 and adds 쓰기 (writing).',
      'Each section has its own maximum score, and the total decides your level.',
    ],
    cards: [
      { ko: '한국어능력시험', ro: 'hangugeo neungnyeok siheom', uz: 'TOPIK imtihoni', en: 'Test of Proficiency in Korean (TOPIK)' },
      { ko: '듣기', ro: 'deutgi', uz: 'tinglash', en: 'listening' },
      { ko: '읽기', ro: 'ilkgi', uz: 'o‘qish', en: 'reading' },
      { ko: '쓰기', ro: 'sseugi', uz: 'yozish', en: 'writing' },
    ],
    quiz: [
      { q_uz: 'TOPIK I da qaysi bo‘lim yo‘q?', q_en: 'Which section does TOPIK I NOT have?', options: ['듣기', '읽기', '쓰기', 'ikkisi ham bor'], answer: 2, hint_uz: 'Yozish TOPIK II da.', hint_en: 'Writing is only in TOPIK II.' },
      { q_uz: 'TOPIK II qaysi darajalarni qamrab oladi?', q_en: 'Which levels does TOPIK II cover?', options: ['1–2', '3–6', '1–3', '4–6'], answer: 1, hint_uz: 'O‘rta va yuqori darajalar.', hint_en: 'Intermediate to advanced.' },
    ],
  },
  {
    id: 'te2',
    yt: 'eX7qso8bOrk',
    track: 'topik',
    lang: 'en',
    level: 36,
    title_uz: 'TOPIK I imtihoniga qanday tayyorlanish kerak',
    title_en: 'How to prepare for the TOPIK I exam',
    author: 'Ask Me Korean',
    minutes: 16,
    desc_uz: 'TOPIK I ga tayyorlanish rejasi ingliz tilida: format, lug‘at, grammatika va mashqlar.',
    desc_en: 'An English study plan for TOPIK I: the format, vocabulary, grammar and timed practice.',
    points_uz: [
      'TOPIK I formati: 듣기 va 읽기, hammasi test savollari.',
      'Har kuni lug‘at va asosiy grammatikani takrorlang — mavzular kundalik hayotdan.',
      'Eski imtihon savollarini vaqt bilan ishlab, har bir xatoni tahlil qiling.',
    ],
    points_en: [
      'The TOPIK I format is 듣기 and 읽기, all multiple-choice.',
      'Build vocabulary and basic grammar every day; the topics come from everyday life.',
      'Work through past papers with a timer and review every mistake.',
    ],
    cards: [
      { ko: '기출문제', ro: 'gichul munje', uz: 'oldingi imtihon savollari', en: 'past exam questions' },
      { ko: '어휘', ro: 'eohwi', uz: 'lug‘at', en: 'vocabulary' },
      { ko: '문법', ro: 'munbeop', uz: 'grammatika', en: 'grammar' },
      { ko: '시간', ro: 'sigan', uz: 'vaqt', en: 'time' },
    ],
    quiz: [
      { q_uz: 'TOPIK I savollari qanday turda?', q_en: 'What question type does TOPIK I use?', options: ['Faqat test', 'Faqat yozma', 'Test + insho', 'Og‘zaki'], options_en: ['Multiple choice only', 'Written only', 'Test + essay', 'Speaking'], answer: 0, hint_uz: 'Hammasi ko‘p javobli.', hint_en: 'All are multiple-choice.' },
      { q_uz: '«어휘» nima?', q_en: 'What is «어휘»?', options: ['Grammatika', 'Lug‘at', 'Tinglash', 'Vaqt'], options_en: ['Grammar', 'Vocabulary', 'Listening', 'Time'], answer: 1, hint_uz: 'So‘zlar.', hint_en: 'Words.' },
    ],
  },
  {
    id: 'te3',
    yt: 'QKeIfnp-_3A',
    track: 'topik',
    lang: 'en',
    level: 42,
    title_uz: 'Nega koreys o‘rganuvchilarga TOPIK topshirish kerak?',
    title_en: 'Why Korean Learners Need to Take the TOPIK Test',
    author: 'Talk To Me In Korean',
    minutes: 8,
    desc_uz: 'TOPIK nima uchun foydali: universitet, ish va o‘z oldiga maqsad qo‘yish — ingliz tilida.',
    desc_en: 'Why TOPIK matters: university, work and a steady goal — explained in English by Talk To Me In Korean.',
    points_uz: [
      'TOPIK rasmiy ball beradi — universitet va ish beruvchilar tekshira oladi.',
      'Ba’zi joylarda TOPIK darajasi qo‘shimcha til talabini qisqartiradi.',
      'Imtihonni maqsad qilib qo‘yish o‘qishni izchil ushlab turadi.',
    ],
    points_en: [
      'TOPIK gives an official score that universities and employers can check.',
      'Some programmes accept a TOPIK level in place of, or to shorten, a language requirement.',
      'Treating the exam as a goal keeps your study steady.',
    ],
    cards: [
      { ko: '자격증', ro: 'jagyeokjeung', uz: 'guvohnoma', en: 'certificate / qualification' },
      { ko: '점수', ro: 'jeomsu', uz: 'ball', en: 'score' },
      { ko: '목표', ro: 'mokpyo', uz: 'maqsad', en: 'goal' },
      { ko: '준비', ro: 'junbi', uz: 'tayyorgarlik', en: 'preparation' },
    ],
    quiz: [
      { q_uz: 'TOPIK natijasi kimga kerak bo‘lishi mumkin?', q_en: 'Who may ask for a TOPIK score?', options: ['Universitet va ish beruvchilar', 'Faqat do‘stlar', 'Hech kim', 'Faqat maktab'], options_en: ['Universities and employers', 'Only friends', 'Nobody', 'Only schools'], answer: 0, hint_uz: 'Rasmiy guvohnoma.', hint_en: 'An official certificate.' },
      { q_uz: '«목표» nima degani?', q_en: 'What does «목표» mean?', options: ['Ball', 'Maqsad', 'Imtihon', 'Kitob'], options_en: ['Score', 'Goal', 'Exam', 'Book'], answer: 1, hint_uz: 'Erishmoqchi bo‘lgan narsa.', hint_en: 'What you aim for.' },
    ],
  },
  {
    id: 'te4',
    yt: '76jjLWMEs34',
    track: 'topik',
    lang: 'en',
    level: 70,
    title_uz: 'TOPIK II ballini 5 daqiqada oshirish: rasmiy yozuv maslahatlari',
    title_en: 'Improve Your TOPIK II Score in Just 5 Minutes! (Formal Writing Tips)',
    author: 'Korean Gem',
    minutes: 5,
    desc_uz: 'TOPIK II yozma qismi uchun qisqa inglizcha maslahatlar: rasmiy uslub va aniqlik.',
    desc_en: 'Quick English tips for TOPIK II writing: the formal written style, clean sentences and accuracy.',
    points_uz: [
      'TOPIK II yozuvida rasmiy uslub kerak: -습니다/합니다 bilan tugating.',
      'Uzun, chalkash gapdan ko‘ra qisqa va to‘g‘ri gap yozing.',
      'Har bir javobni imlo va 띄어쓰기 (so‘z orasidagi bo‘shliq) uchun tekshiring.',
    ],
    points_en: [
      'TOPIK II writing needs the formal written style: end sentences with -습니다/합니다.',
      'Write short, grammatically clean sentences instead of long, complicated ones.',
      'Check every answer for correct spelling and 띄어쓰기 (word spacing).',
    ],
    cards: [
      { ko: '쓰기', ro: 'sseugi', uz: 'yozish', en: 'writing' },
      { ko: '문장', ro: 'munjang', uz: 'gap', en: 'sentence' },
      { ko: '띄어쓰기', ro: 'ttieosseugi', uz: 'so‘z orasidagi bo‘shliq', en: 'word spacing' },
      { ko: '맞춤법', ro: 'matchumbeop', uz: 'imlo qoidalari', en: 'spelling rules' },
    ],
    quiz: [
      { q_uz: 'TOPIK II rasmiy yozuvida qaysi oxiri ishlatiladi?', q_en: 'Which ending belongs in formal TOPIK II writing?', options: ['-아/어요', '-습니다/합니다', '-다', '-냐?'], answer: 1, hint_uz: 'Rasmiy uslub.', hint_en: 'The formal written style.' },
      { q_uz: '«띄어쓰기» nima?', q_en: 'What is «띄어쓰기»?', options: ['Imlo', 'So‘z orasidagi bo‘shliq', 'Tinish belgisi', 'Harf'], options_en: ['Spelling', 'Word spacing', 'Punctuation', 'Letter'], answer: 1, hint_uz: 'So‘zlar orasida bo‘sh joy.', hint_en: 'A space between words.' },
    ],
  },
  {
    id: 'te5',
    yt: 'daqwi7kgr2U',
    track: 'topik',
    lang: 'en',
    level: 74,
    title_uz: 'TOPIK II maslahatlari (1/3) — tinglash bo‘limi',
    title_en: 'TOPIK II tips (1/3) — Listening Section',
    author: 'Ewan Smith',
    minutes: 18,
    desc_uz: 'TOPIK II tinglash bo‘limi strategiyasi ingliz tilida: javoblarni oldindan o‘qish va kalit so‘zlar.',
    desc_en: 'An English strategy walk-through for the TOPIK II listening section: pre-reading options and catching key words.',
    points_uz: [
      'Audio boshlanishidan oldin javob variantlarini o‘qib, nima eshitishingizni taxmin qiling.',
      'Har bir gapni tarjima qilmasdan, kalit so‘zlarni ilg‘ab olishga o‘rganing.',
      'Oxirgi savollar uzun suhbat va ma’ruzalardan — diqqatni ularga saqlab qo‘ying.'],
    points_en: [
      'Read the answer choices before the audio starts and predict what you will hear.',
      'Listen for key words and the overall meaning instead of translating every sentence.',
      'The later listening questions use longer dialogues and talks — save your focus for them.'],
    cards: [
      { ko: '듣기', ro: 'deutgi', uz: 'tinglash', en: 'listening' },
      { ko: '대화', ro: 'daehwa', uz: 'suhbat', en: 'dialogue' },
      { ko: '남자', ro: 'namja', uz: 'erkak (suhbatda)', en: 'the man (in a dialogue)' },
      { ko: '여자', ro: 'yeoja', uz: 'ayol (suhbatda)', en: 'the woman (in a dialogue)' },
    ],
    quiz: [
      { q_uz: 'Audio boshlanishidan oldin nima qilish kerak?', q_en: 'What should you do before the audio starts?', options: ['Javob variantlarini o‘qish', 'Ko‘zingizni yumish', 'Matnni to‘liq tarjima qilish', 'Hech narsa'], options_en: ['Read the answer choices', 'Close your eyes', 'Translate every sentence', 'Nothing'], answer: 0, hint_uz: 'Variantlar ekranda.', hint_en: 'The choices are on the page.' },
      { q_uz: '«대화» nima degani?', q_en: 'What does «대화» mean?', options: ['Suhbat', 'Ma’ruza', 'Savol', 'Javob'], options_en: ['Dialogue', 'Lecture', 'Question', 'Answer'], answer: 0, hint_uz: 'Ikki kishi gaplashadi.', hint_en: 'Two people talking.' },
    ],
  },
  {
    id: 'te6',
    yt: 'G1UsQHDUtFE',
    track: 'topik',
    lang: 'en',
    level: 76,
    title_uz: 'TOPIK II maslahatlari (2/3) — o‘qish bo‘limi',
    title_en: 'TOPIK II tips (2/3) — Reading Section',
    author: 'Ewan Smith',
    minutes: 20,
    desc_uz: 'TOPIK II o‘qish bo‘limi strategiyasi ingliz tilida: vaqt, mavzu gapi va bog‘lovchilar.',
    desc_en: 'An English strategy walk-through for the TOPIK II reading section: timing, topic sentences and connectors.',
    points_uz: [
      'Boshidagi oson savollarni tez ishlang, keyingi matnlar uchun vaqtni tejang.',
      'Avval mavzu gapini toping; 그러나 va 따라서 kabi bog‘lovchilar mantiqni ko‘rsatadi.',
      'Bo‘sh joy savollarida har bir variantni gapga qo‘yib oqimini tekshiring.'],
    points_en: [
      'Finish the easier early questions quickly and keep time for the longer passages later.',
      'Find the topic sentence first; connectors like 그러나 and 따라서 show the logic.',
      'For fill-in-the-blank items, try each option in the sentence and check the flow.'],
    cards: [
      { ko: '읽기', ro: 'ilkgi', uz: 'o‘qish', en: 'reading' },
      { ko: '그러나', ro: 'geureona', uz: 'lekin', en: 'however' },
      { ko: '따라서', ro: 'ttaraseo', uz: 'shuning uchun', en: 'therefore' },
      { ko: '지문', ro: 'jimun', uz: 'matn', en: 'passage' },
    ],
    quiz: [
      { q_uz: '«그러나» qanday bog‘lovchi?', q_en: 'What kind of connector is «그러나»?', options: ['Qarama-qarshi', 'Sabab', 'Natija', 'Vaqt'], options_en: ['Contrast', 'Reason', 'Result', 'Time'], answer: 0, hint_uz: '«Lekin».', hint_en: 'It means «but / however».' },
      { q_uz: 'Bo‘sh joy savolida nima qilish foydali?', q_en: 'What helps with a fill-in-the-blank question?', options: ['Har bir variantni gapga qo‘yib ko‘rish', 'Birinchi variantni tanlash', 'Savolni tashlab ketish', 'Faqat kalit so‘zni o‘qish'], options_en: ['Try every option in the sentence', 'Pick the first option', 'Skip the question', 'Read only the key word'], answer: 0, hint_uz: 'Gap oqimini tekshiring.', hint_en: 'Check how the sentence flows.' },
    ],
  },
  {
    id: 'te7',
    yt: 'mG3eFqsO8Vo',
    track: 'topik',
    lang: 'en',
    level: 80,
    title_uz: 'TOPIK II maslahatlari (3/3) — yozish bo‘limi',
    title_en: 'TOPIK II tips (3/3) — Writing Section',
    author: 'Ewan Smith',
    minutes: 24,
    desc_uz: 'TOPIK II yozish bo‘limi (51–54-savollar) strategiyasi ingliz tilida.',
    desc_en: 'An English strategy walk-through for the TOPIK II writing section: questions 51–54 and how to plan them.',
    points_uz: [
      '51–52-savollar (qisqa bo‘sh joy) rasmiy -습니다/합니다 oxiri bilan yoziladi.',
      '53-savol grafik yoki jadvalni 원고지 da 200–300 harf bilan tasvirlaydi.',
      '54-savol uzoq insho (600–700 harf) — yozishdan oldin reja tuzing.'],
    points_en: [
      'Questions 51–52 (short fill-in-the-blanks) must use the formal -습니다/합니다 ending.',
      'Question 53 describes a graph or table in 200–300 characters on 원고지 manuscript paper.',
      'Question 54 is a longer essay (600–700 characters) — plan it before you write.'],
    cards: [
      { ko: '쓰기', ro: 'sseugi', uz: 'yozish', en: 'writing' },
      { ko: '원고지', ro: 'wongojji', uz: 'qo‘lyozma varag‘i', en: 'manuscript paper (wongoji)' },
      { ko: '서론', ro: 'seoron', uz: 'kirish', en: 'introduction' },
      { ko: '결론', ro: 'gyeollon', uz: 'xulosa', en: 'conclusion' },
    ],
    quiz: [
      { q_uz: '53-savolda necha harf yozish kerak?', q_en: 'How many characters should question 53 have?', options: ['50–100', '200–300', '600–700', '1000+'], answer: 1, hint_uz: 'Ikki-uch yuz harf.', hint_en: 'Two to three hundred characters.' },
      { q_uz: '«결론» nima degani?', q_en: 'What does «결론» mean?', options: ['Kirish', 'Xulosa', 'Mavzu', 'Misol'], options_en: ['Introduction', 'Conclusion', 'Topic', 'Example'], answer: 1, hint_uz: 'Inshoning oxiri.', hint_en: 'The end of an essay.' },
    ],
  },
]

/** The language a lesson is taught in; the curated Uzbek set is the default. */
export const studioLang = (v: StudioVideo): 'uz' | 'en' => v.lang ?? 'uz'

export type StudioTrackPick = StudioTrack | 'all'

/**
 * Strict language matching: `auto` keeps only the lessons taught in the learner's interface
 * language (English interface → English-taught lessons, O‘zbekcha interface → Uzbek-taught ones),
 * in 0% → 100% order. A learner who explicitly presses the other language chip still sees that set.
 */
export const studioFor = (
  track: StudioTrack,
  opts: { lang?: 'uz' | 'en'; filter?: 'auto' | 'uz' | 'en' } = {},
): StudioVideo[] => {
  const filter = opts.filter ?? 'auto'
  const want = filter === 'auto' ? (opts.lang ?? 'uz') : filter
  return STUDIO.filter((v) => v.track === track && studioLang(v) === want).sort((a, b) => a.level - b.level)
}

/**
 * What each Video Studio pick contains, in one language: General = 0% starter + general lessons,
 * All = every verified lesson. Uzbek interface → Uzbek-taught set; English interface → English-taught set.
 */
export const studioPoolFor = (
  pickKey: StudioTrackPick,
  opts: { lang?: 'uz' | 'en'; filter?: 'auto' | 'uz' | 'en' } = {},
): StudioVideo[] => {
  const filter = opts.filter ?? 'auto'
  const want = filter === 'auto' ? (opts.lang ?? 'uz') : filter
  const pool =
    pickKey === 'all'
      ? STUDIO
      : pickKey === 'general'
        ? STUDIO.filter((v) => v.track === 'starter' || v.track === 'general')
        : STUDIO.filter((v) => v.track === pickKey)
  return pool.filter((v) => studioLang(v) === want).sort((a, b) => a.level - b.level)
}
