/**
 * Stage 0 — the Hangul lessons every track starts with.
 *
 * A learner who cannot read 한글 yet should not meet a TOPIK paper or a KIIP dialogue on day one, so
 * all three tracks open at 0% with these seven lessons: the letters, the vowels, the consonants, the
 * double consonants, the compound vowels, syllables with 받침, and the first greetings and numbers.
 * Each lesson has cards to hear and three questions to check, and finishing one moves the track bar.
 */
export interface HangulItem {
  ko: string
  ro: string
  uz: string
  en: string
  note_uz?: string
  note_en?: string
}

export interface HangulQuiz {
  q_uz: string
  q_en: string
  /** the options are Korean letters, syllables or numbers — they stay as they are */
  options: string[]
  answer: number
  hint_uz: string
  hint_en: string
}

export interface HangulLesson {
  id: string
  n: number
  ko: string
  title_uz: string
  title_en: string
  desc_uz: string
  desc_en: string
  items: HangulItem[]
  quiz: HangulQuiz[]
}

export const HANGUL: HangulLesson[] = [
  {
    id: 'h1',
    n: 1,
    ko: '한글 소개',
    title_uz: 'Hangul bilan tanishuv',
    title_en: 'Meet Hangul',
    desc_uz: 'Koreys alifbosi 1443-yilda yaratilgan. 14 undosh va 10 unlidan iborat — 24 harf.',
    desc_en: 'The Korean alphabet was created in 1443. It has 14 consonants and 10 vowels — 24 letters.',
    items: [
      { ko: '한글', ro: 'hangeul', uz: 'Koreys yozuvi nomi', en: 'the name of the Korean script' },
      { ko: '자음', ro: 'jaeum', uz: 'undosh harflar', en: 'consonants' },
      { ko: '모음', ro: 'moeum', uz: 'unli harflar', en: 'vowels' },
      { ko: '받침', ro: 'batchim', uz: 'bo‘g‘in oxiridagi undosh', en: 'the final consonant of a syllable' },
      { ko: '음절', ro: 'eumjeol', uz: 'bo‘g‘in', en: 'syllable' },
      { ko: '가', ro: 'ga', uz: 'ㄱ + ㅏ = ga', en: 'ㄱ + ㅏ = ga', note_uz: 'Harflar chapdan o‘ngga, yuqoridan pastga yoziladi.', note_en: 'Letters are written left to right and top to bottom.' },
    ],
    quiz: [
      { q_uz: 'Koreys alifbosida nechta asosiy harf bor?', q_en: 'How many basic letters does Hangul have?', options: ['24', '26', '21', '30'], answer: 0, hint_uz: '14 undosh + 10 unli.', hint_en: '14 consonants + 10 vowels.' },
      { q_uz: '«자음» nima?', q_en: 'What is «자음»?', options: ['모음', '자음', '받침', '한글'], answer: 1, hint_uz: 'Unli emas — undosh.', hint_en: 'Not a vowel — a consonant.' },
      { q_uz: '«한글» so‘zi nimani bildiradi?', q_en: 'What does «한글» mean?', options: ['Koreys tili', 'Koreys yozuvi', 'Koreys raqami', 'Koreys ismi'], answer: 1, hint_uz: 'Yozuv nomi.', hint_en: 'The name of the script.' },
    ],
  },
  {
    id: 'h2',
    n: 2,
    ko: '기본 모음',
    title_uz: 'Unlilar',
    title_en: 'Vowels',
    desc_uz: '10 ta asosiy unli: ㅏ ㅑ ㅓ ㅕ ㅗ ㅛ ㅜ ㅠ ㅡ ㅣ. Ikkita nuqta — y tovushi qo‘shiladi.',
    desc_en: 'Ten basic vowels: ㅏ ㅑ ㅓ ㅕ ㅗ ㅛ ㅜ ㅠ ㅡ ㅣ. The extra stroke adds a y sound.',
    items: [
      { ko: 'ㅏ', ro: 'a', uz: 'a — 아', en: 'a — 아' },
      { ko: 'ㅑ', ro: 'ya', uz: 'ya — 야', en: 'ya — 야' },
      { ko: 'ㅓ', ro: 'eo', uz: 'o (ochiq) — 어', en: 'eo (open o) — 어' },
      { ko: 'ㅕ', ro: 'yeo', uz: 'yo (ochiq) — 여', en: 'yeo — 여' },
      { ko: 'ㅗ', ro: 'o', uz: 'o — 오', en: 'o — 오' },
      { ko: 'ㅛ', ro: 'yo', uz: 'yo — 요', en: 'yo — 요' },
      { ko: 'ㅜ', ro: 'u', uz: 'u — 우', en: 'u — 우' },
      { ko: 'ㅠ', ro: 'yu', uz: 'yu — 유', en: 'yu — 유' },
      { ko: 'ㅡ', ro: 'eu', uz: 'i (lab yumshoq) — 으', en: 'eu — 으' },
      { ko: 'ㅣ', ro: 'i', uz: 'i — 이', en: 'i — 이' },
    ],
    quiz: [
      { q_uz: '«ㅏ» qanday o‘qiladi?', q_en: 'How is «ㅏ» read?', options: ['a', 'o', 'u', 'i'], answer: 0, hint_uz: 'Ochiq «a».', hint_en: 'An open «a».' },
      { q_uz: 'Qaysi unli «u» bo‘ladi?', q_en: 'Which vowel is «u»?', options: ['ㅗ', 'ㅜ', 'ㅡ', 'ㅣ'], answer: 1, hint_uz: 'Pastga tushadigan chiziq.', hint_en: 'The one with the stroke going down.' },
      { q_uz: '«야» qaysi undosh bilan yoziladi?', q_en: 'Which consonant is written in «야»?', options: ['ㄱ', 'ㄴ', 'ㅇ', 'ㅁ'], answer: 2, hint_uz: 'Bo‘g‘in boshida ㅇ tovushsiz.', hint_en: 'At the start of a syllable ㅇ is silent.' },
    ],
  },
  {
    id: 'h3',
    n: 3,
    ko: '기본 자음',
    title_uz: 'Undoshlar',
    title_en: 'Consonants',
    desc_uz: '14 ta asosiy undosh. Har biri o‘z shakli bilan eslab qolinadi — ㄱ tom, ㄴ burchak.',
    desc_en: 'Fourteen basic consonants. Each is remembered by its shape — ㄱ a corner, ㄴ an angle.',
    items: [
      { ko: 'ㄱ', ro: 'g/k', uz: 'g — 가', en: 'g — 가' },
      { ko: 'ㄴ', ro: 'n', uz: 'n — 나', en: 'n — 나' },
      { ko: 'ㄷ', ro: 'd/t', uz: 'd — 다', en: 'd — 다' },
      { ko: 'ㄹ', ro: 'r/l', uz: 'r/l — 라', en: 'r/l — 라' },
      { ko: 'ㅁ', ro: 'm', uz: 'm — 마', en: 'm — 마' },
      { ko: 'ㅂ', ro: 'b/p', uz: 'b — 바', en: 'b — 바' },
      { ko: 'ㅅ', ro: 's', uz: 's — 사', en: 's — 사' },
      { ko: 'ㅇ', ro: 'ng', uz: 'tovushsiz (boshda) — 아', en: 'silent at the start — 아' },
      { ko: 'ㅈ', ro: 'j', uz: 'j — 자', en: 'j — 자' },
      { ko: 'ㅊ', ro: 'ch', uz: 'ch — 차', en: 'ch — 차' },
      { ko: 'ㅋ', ro: 'k', uz: 'k (nafas bilan) — 카', en: 'k (aspirated) — 카' },
      { ko: 'ㅌ', ro: 't', uz: 't (nafas bilan) — 타', en: 't (aspirated) — 타' },
      { ko: 'ㅍ', ro: 'p', uz: 'p (nafas bilan) — 파', en: 'p (aspirated) — 파' },
      { ko: 'ㅎ', ro: 'h', uz: 'h — 하', en: 'h — 하' },
    ],
    quiz: [
      { q_uz: '«나» qaysi harf bilan boshlanadi?', q_en: 'Which letter starts «나»?', options: ['ㄱ', 'ㄴ', 'ㄷ', 'ㅁ'], answer: 1, hint_uz: 'Burchak shakli.', hint_en: 'The angled shape.' },
      { q_uz: 'Bo‘g‘in boshida «ㅇ» qanday o‘qiladi?', q_en: 'How is «ㅇ» read at the start of a syllable?', options: ['ng', 'h', 'tovushsiz', 'm'], answer: 2, hint_uz: '아 — faqat «a».', hint_en: '아 is just «a».' },
      { q_uz: '«ㅎ» qaysi tovush?', q_en: 'Which sound is «ㅎ»?', options: ['k', 'h', 'j', 's'], answer: 1, hint_uz: '하 — «ha».', hint_en: '하 — «ha».' },
    ],
  },
  {
    id: 'h4',
    n: 4,
    ko: '쌍자음',
    title_uz: 'Qo‘sh undoshlar',
    title_en: 'Double consonants',
    desc_uz: 'ㄲ ㄸ ㅃ ㅆ ㅉ — qattiq va keskin aytiladi. Ular so‘z ma’nosini o‘zgartiradi.',
    desc_en: 'ㄲ ㄸ ㅃ ㅆ ㅉ — tensed and sharp. They change a word’s meaning.',
    items: [
      { ko: 'ㄲ', ro: 'kk', uz: 'kk — 까', en: 'kk — 까' },
      { ko: 'ㄸ', ro: 'tt', uz: 'tt — 따', en: 'tt — 따' },
      { ko: 'ㅃ', ro: 'pp', uz: 'pp — 빠', en: 'pp — 빠' },
      { ko: 'ㅆ', ro: 'ss', uz: 'ss — 싸', en: 'ss — 싸' },
      { ko: 'ㅉ', ro: 'jj', uz: 'jj — 짜', en: 'jj — 짜' },
      { ko: '달 / 딸', ro: 'dal / ttal', uz: 'oy / qiz (farzand)', en: 'moon / daughter' },
      { ko: '자 / 짜다', ro: 'ja / jjada', uz: 'o‘lchov / sho‘r', en: 'a measure / salty' },
    ],
    quiz: [
      { q_uz: '«딸» nima degani?', q_en: 'What does «딸» mean?', options: ['oy', 'qiz farzand', 'sho‘r', 'uy'], answer: 1, hint_uz: 'ㄸ qattiq aytiladi.', hint_en: 'ㄸ is tensed.' },
      { q_uz: 'Qaysi biri qo‘sh undosh?', q_en: 'Which one is a double consonant?', options: ['ㅅ', 'ㅆ', 'ㅈ', 'ㅊ'], answer: 1, hint_uz: 'Ikkita bir xil harf.', hint_en: 'Two identical letters.' },
      { q_uz: '«싸» qanday o‘qiladi?', q_en: 'How is «싸» read?', options: ['sa', 'ssa', 'cha', 'ja'], answer: 1, hint_uz: 'ㅆ keskin «s».', hint_en: 'ㅆ is a sharp «s».' },
    ],
  },
  {
    id: 'h5',
    n: 5,
    ko: '이중모음',
    title_uz: 'Diftonglar',
    title_en: 'Compound vowels',
    desc_uz: 'ㅐ ㅒ ㅔ ㅖ ㅘ ㅙ ㅚ ㅝ ㅞ ㅟ ㅢ — ikki unlidan yasaladi.',
    desc_en: 'ㅐ ㅒ ㅔ ㅖ ㅘ ㅙ ㅚ ㅝ ㅞ ㅟ ㅢ — each is built from two vowels.',
    items: [
      { ko: 'ㅐ', ro: 'ae', uz: 'e (keng) — 개', en: 'ae — 개' },
      { ko: 'ㅔ', ro: 'e', uz: 'e — 게', en: 'e — 게' },
      { ko: 'ㅖ', ro: 'ye', uz: 'ye — 예', en: 'ye — 예' },
      { ko: 'ㅘ', ro: 'wa', uz: 'wa — 과', en: 'wa — 과' },
      { ko: 'ㅙ', ro: 'wae', uz: 'wae — 괘', en: 'wae — 괘' },
      { ko: 'ㅚ', ro: 'oe', uz: 'oe (ve) — 괴', en: 'oe — 괴' },
      { ko: 'ㅝ', ro: 'wo', uz: 'wo — 궈', en: 'wo — 궈' },
      { ko: 'ㅞ', ro: 'we', uz: 'we — 궤', en: 'we — 궤' },
      { ko: 'ㅟ', ro: 'wi', uz: 'wi — 귀', en: 'wi — 귀' },
      { ko: 'ㅢ', ro: 'ui', uz: 'ui — 의', en: 'ui — 의' },
    ],
    quiz: [
      { q_uz: '«과» qaysi diftong bilan yoziladi?', q_en: 'Which compound vowel is in «과»?', options: ['ㅘ', 'ㅝ', 'ㅙ', 'ㅚ'], answer: 0, hint_uz: 'ㅗ + ㅏ.', hint_en: 'ㅗ + ㅏ.' },
      { q_uz: '«귀» qanday o‘qiladi?', q_en: 'How is «귀» read?', options: ['gwi', 'gwe', 'goe', 'gae'], answer: 0, hint_uz: 'ㅟ — «wi».', hint_en: 'ㅟ is «wi».' },
      { q_uz: '«ㅔ» va «ㅐ» ning farqi?', q_en: 'How do «ㅔ» and «ㅐ» differ?', options: ['Ovozda deyarli yo‘q', 'Biri undosh', 'Biri uzun', 'Farqi katta'], answer: 0, hint_uz: 'Bugungi talaffuzda deyarli bir xil.', hint_en: 'In today’s speech they are nearly the same.' },
    ],
  },
  {
    id: 'h6',
    n: 6,
    ko: '음절과 받침',
    title_uz: 'Bo‘g‘in va batchim',
    title_en: 'Syllables and batchim',
    desc_uz: 'Bo‘g‘in = undosh + unli (+ 받침). Oxirgi undosh 받침 deyiladi: 집, 물, 강.',
    desc_en: 'A syllable = consonant + vowel (+ batchim). The final consonant is the batchim: 집, 물, 강.',
    items: [
      { ko: '집', ro: 'jip', uz: 'uy', en: 'house', note_uz: 'ㅂ — 받침.', note_en: 'ㅂ is the batchim.' },
      { ko: '밥', ro: 'bap', uz: 'guruch, ovqat', en: 'rice, a meal' },
      { ko: '물', ro: 'mul', uz: 'suv', en: 'water' },
      { ko: '눈', ro: 'nun', uz: 'ko‘z; qor', en: 'eye; snow' },
      { ko: '강', ro: 'gang', uz: 'daryo', en: 'river', note_uz: 'ㅇ 받jimda «ng».', note_en: 'ㅇ as a batchim is «ng».' },
      { ko: '한국', ro: 'hanguk', uz: 'Koreya', en: 'Korea', note_uz: '한 + 국 — ikki bo‘g‘in.', note_en: '한 + 국 — two syllables.' },
      { ko: '좋다', ro: 'jota', uz: 'yaxshi, yoqimli', en: 'good, nice', note_uz: 'ㅎ + ㄷ birga «t» bo‘ladi.', note_en: 'ㅎ + ㄷ together sound like «t».' },
    ],
    quiz: [
      { q_uz: '«물» so‘zida 받침 qaysi?', q_en: 'Which letter is the batchim in «물»?', options: ['ㅁ', 'ㅜ', 'ㄹ', '없음'], answer: 2, hint_uz: 'Oxirgi undosh.', hint_en: 'The final consonant.' },
      { q_uz: '«강» qanday o‘qiladi?', q_en: 'How is «강» read?', options: ['gam', 'gang', 'gan', 'gat'], answer: 1, hint_uz: 'ㅇ — «ng».', hint_en: 'ㅇ is «ng».' },
      { q_uz: '«집» nima degani?', q_en: 'What does «집» mean?', options: ['suv', 'uy', 'ovqat', 'daryo'], answer: 1, hint_uz: 'Uy — 집.', hint_en: 'House — 집.' },
    ],
  },
  {
    id: 'h7',
    n: 7,
    ko: '인사와 숫자',
    title_uz: 'Salomlashish va raqamlar',
    title_en: 'Greetings and numbers',
    desc_uz: 'Birinchi gaplar va ikki xil raqam tizimi: 하나, 둘, 셋 va 일, 이, 삼.',
    desc_en: 'Your first sentences and the two number systems: 하나, 둘, 셋 and 일, 이, 삼.',
    items: [
      { ko: '안녕하세요', ro: 'annyeonghaseyo', uz: 'Assalomu alaykum', en: 'Hello' },
      { ko: '감사합니다', ro: 'gamsahamnida', uz: 'Rahmat', en: 'Thank you' },
      { ko: '죄송합니다', ro: 'joesonghamnida', uz: 'Kechirasiz', en: 'I am sorry' },
      { ko: '네 / 아니요', ro: 'ne / aniyo', uz: 'Ha / Yo‘q', en: 'Yes / No' },
      { ko: '하나, 둘, 셋', ro: 'hana, dul, set', uz: '1, 2, 3 (sanoq)', en: '1, 2, 3 (counting)' },
      { ko: '일, 이, 삼', ro: 'il, i, sam', uz: '1, 2, 3 (Сino-koreys)', en: '1, 2, 3 (Sino-Korean)' },
      { ko: '저는 학생이에요', ro: 'jeoneun haksaeng-ieyo', uz: 'Men talabaman', en: 'I am a student' },
    ],
    quiz: [
      { q_uz: '«감사합니다» nima degani?', q_en: 'What does «감사합니다» mean?', options: ['Salom', 'Rahmat', 'Kechirasiz', 'Xayr'], answer: 1, hint_uz: 'Minnatdorchilik.', hint_en: 'Gratitude.' },
      { q_uz: '«셋» qaysi raqam?', q_en: 'Which number is «셋»?', options: ['1', '2', '3', '4'], answer: 2, hint_uz: '하나, 둘, …', hint_en: 'hana, dul, …' },
      { q_uz: '«저는 학생이에요» gapi nima?', q_en: 'What does «저는 학생이에요» say?', options: ['Men talabaman', 'Men o‘qituvchiman', 'Men koreysman', 'Men uydaman'], answer: 0, hint_uz: '학생 — talaba.', hint_en: '학생 means student.' },
    ],
  },
]

export const HANGUL_TOTAL = HANGUL.length

export const hangulById = (id: string): HangulLesson | undefined => HANGUL.find((l) => l.id === id)
