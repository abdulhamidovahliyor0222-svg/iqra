/**
 * Life-in-Korea Micro-Tracks — short, situation-first lessons for the four places an Uzbek
 * learner actually stands in: a part-time job, a bank or hospital counter, a university
 * classroom and the immigration / KIIP office. Each track is one 3-minute mission with real
 * phrases (playable with the app's TTS), a two-line exchange and a two-question check.
 */
export type MicroTrackKey = 'job' | 'bank-hospital' | 'university' | 'visa-kiip'

export interface MicroPhrase {
  ko: string
  uz: string
  en: string
}

export interface MicroQuiz {
  q_uz: string
  q_en: string
  options: string[]
  answer: number
  hint_uz: string
  hint_en: string
}

export interface MicroTrack {
  key: MicroTrackKey
  emoji: string
  title_uz: string
  title_en: string
  desc_uz: string
  desc_en: string
  minutes: number
  xp: number
  phrases: MicroPhrase[]
  exchange: { ko: string; uz: string; en: string }[]
  quiz: MicroQuiz[]
}

export const MICRO_TRACKS: MicroTrack[] = [
  {
    key: 'job',
    emoji: '☕',
    title_uz: 'Yarim kunlik ish',
    title_en: 'Part-time job',
    desc_uz: 'Buyurtma olish, smena va ish haqi haqida gaplashish',
    desc_en: 'Taking orders, shifts and asking about pay',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '어서 오세요. 주문하시겠어요?', uz: 'Xush kelibsiz. Buyurtma berasizmi?', en: 'Welcome. Are you ready to order?' },
      { ko: '잠시만 기다려 주세요.', uz: 'Biroz kuting, iltimos.', en: 'Please wait a moment.' },
      { ko: '몇 시까지 일하세요?', uz: 'Soat nechagacha ishlaysiz?', en: 'Until what time do you work?' },
      { ko: '이번 주 토요일에도 근무할 수 있어요?', uz: 'Bu shanba kuni ham ishlay olasizmi?', en: 'Can you also work this Saturday?' },
    ],
    exchange: [
      { ko: '알바를 시작하려고 하는데 뭐부터 해야 해요?', uz: 'Yarim kunlik ishni boshlamoqchiman, nimadan boshlashim kerak?', en: 'I am about to start a part-time job — what do I do first?' },
      { ko: '주민등록증과 통장 사본을 가져오면 됩니다.', uz: 'Chet ellik guvohnomasi va bank hisobi nusxasini olib kelsangiz bo‘ladi.', en: 'Just bring your ID and a copy of your bank account.' },
    ],
    quiz: [
      {
        q_uz: 'Mehmon «포장해 주세요» desa nima qilasiz?',
        q_en: 'When a customer says «포장해 주세요», what do you do?',
        options: ['Paketlab beraman', 'Stolni tozalayman', 'Hisobni yozaman', 'Eshikni ochaman'],
        answer: 0,
        hint_uz: '«포장» — olib ketish uchun paket.',
        hint_en: '«포장» means takeaway packaging.',
      },
      {
        q_uz: '«몇 시까지 일하세요?» nimani so‘raydi?',
        q_en: 'What does «몇 시까지 일하세요?» ask?',
        options: ['Nechagacha ishlaysiz', 'Qayerda ishlaysiz', 'Qancha maosh olasiz', 'Kim bilan ishlaysiz'],
        answer: 0,
        hint_uz: '«몇 시까지» = soat nechagacha.',
        hint_en: '«몇 시까지» = until what time.',
      },
    ],
  },
  {
    key: 'bank-hospital',
    emoji: '🏥',
    title_uz: 'Bank va shifoxona',
    title_en: 'Bank & hospital',
    desc_uz: 'Hisob ochish, pul o‘tkazish va qabulga yozilish',
    desc_en: 'Opening an account, transferring money and booking a visit',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '계좌를 새로 만들고 싶어요.', uz: 'Yangi hisob ochmoqchiman.', en: 'I would like to open a new account.' },
      { ko: '송금하려고 하는데 수수료가 얼마예요?', uz: 'Pul o‘tkazmoqchiman, komissiya qancha?', en: 'I want to transfer money — what is the fee?' },
      { ko: '어디가 아프세요?', uz: 'Qayeringiz og‘riyapti?', en: 'Where does it hurt?' },
      { ko: '진료를 예약하고 싶어요.', uz: 'Qabulga yozilmoqchiman.', en: 'I would like to book an appointment.' },
    ],
    exchange: [
      { ko: '증상이 언제부터 시작됐어요?', uz: 'Alomatlar qachondan boshlandi?', en: 'When did the symptoms start?' },
      { ko: '어제부터 목이 아프고 열이 나요.', uz: 'Kechadan beri tomoq og‘riydi va isitmam bor.', en: 'Since yesterday my throat hurts and I have a fever.' },
    ],
    quiz: [
      {
        q_uz: 'Bankda «수수료» nima?',
        q_en: 'At the bank, what is «수수료»?',
        options: ['Komissiya to‘lovi', 'Hisob raqami', 'Valyuta kursi', 'Plastik karta'],
        answer: 0,
        hint_uz: '«수수료» — xizmat haqi.',
        hint_en: '«수수료» is a service fee.',
      },
      {
        q_uz: '«열이 나요» nimani anglatadi?',
        q_en: 'What does «열이 나요» mean?',
        options: ['Isitmam bor', 'Boshim aylanadi', 'Yo‘tal bo‘lyapti', 'Uxlayapman'],
        answer: 0,
        hint_uz: '«열» — isitma.',
        hint_en: '«열» is fever.',
      },
    ],
  },
  {
    key: 'university',
    emoji: '🎓',
    title_uz: 'Universitet',
    title_en: 'University',
    desc_uz: 'Dars jadvali, topshiriq muddati va professor bilan muomala',
    desc_en: 'Timetable, assignment deadlines and speaking to a professor',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '교수님, 질문이 있습니다.', uz: 'Professor, savolim bor.', en: 'Professor, I have a question.' },
      { ko: '과제 마감일이 언제인가요?', uz: 'Topshiriq muddati qachon?', en: 'When is the assignment deadline?' },
      { ko: '이번 주 수업은 어디에서 해요?', uz: 'Bu hafta dars qayerda bo‘ladi?', en: 'Where is this week’s class?' },
      { ko: '출석을 확인해 주실 수 있나요?', uz: 'Davomatni tekshirib bera olasizmi?', en: 'Could you check my attendance?' },
    ],
    exchange: [
      { ko: '수업 시간에 못 들어갔는데 어떻게 해요?', uz: 'Darsga kira olmadim, nima qilaman?', en: 'I could not attend class — what should I do?' },
      { ko: '조교에게 이메일을 보내고 다음 수업 전에 말하세요.', uz: 'Yordamchiga email yozib, keyingi darsdan oldin ayting.', en: 'Email the teaching assistant and tell them before the next class.' },
    ],
    quiz: [
      {
        q_uz: '«마감일» nima?',
        q_en: 'What is «마감일»?',
        options: ['Topshirish muddati (deadline)', 'Dars boshlanishi', 'Imtihon bahosi', 'Kutubxona raqami'],
        answer: 0,
        hint_uz: '«마감» — yopish/muddat, «일» — kun.',
        hint_en: '«마감» = closing, «일» = day.',
      },
      {
        q_uz: 'Professorга murojaat qilganda nima qo‘shiladi?',
        q_en: 'What is added when addressing a professor?',
        options: ['-님', '-아', '-들', '-만'],
        answer: 0,
        hint_uz: '«교수님».',
        hint_en: '«교수님».',
      },
    ],
  },
  {
    key: 'visa-kiip',
    emoji: '🛂',
    title_uz: 'Viza va KIIP',
    title_en: 'Visa & KIIP',
    desc_uz: 'Immigratsiya, hisobot va KIIP sinoviga yozilish',
    desc_en: 'Immigration, reporting and registering for the KIIP test',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '외국인 등록증을 신청하고 싶어요.', uz: 'Chet elliklar guvohnomasini so‘ramoqchiman.', en: 'I would like to apply for an alien registration card.' },
      { ko: '체류 기간을 연장하려고 합니다.', uz: 'Yashash muddatini uzaytirmoqchiman.', en: 'I want to extend my stay.' },
      { ko: 'KIIP 사전평가를 신청하고 싶어요.', uz: 'KIIP oldindan baholash testiga yozilmoqchiman.', en: 'I would like to register for the KIIP placement test.' },
      { ko: '시험 장소가 어디예요?', uz: 'Imtihon joyi qayerda?', en: 'Where is the exam venue?' },
    ],
    exchange: [
      { ko: '신청서를 다 썼는데 다음에는 뭐 해요?', uz: 'Arizani to‘ldirdim, endi nima qilaman?', en: 'I filled in the form — what do I do next?' },
      { ko: '접수증을 받고 수수료를 내시면 됩니다.', uz: 'Qabul varaqasini olib, to‘lovni to‘lasangiz bo‘ladi.', en: 'Get the receipt and pay the fee.' },
    ],
    quiz: [
      {
        q_uz: '«체류 기간 연장» nimani anglatadi?',
        q_en: 'What does «체류 기간 연장» mean?',
        options: ['Yashash muddatini uzaytirish', 'Pasportni yangilash', 'Yangi ishga kirish', 'Bilet sotib olish'],
        answer: 0,
        hint_uz: '«연장» — uzaytirish.',
        hint_en: '«연장» = extension.',
      },
      {
        q_uz: 'KIIP bo‘yicha rasmiy sayt qaysi?',
        q_en: 'Which is the official KIIP site?',
        options: ['socinet.go.kr', 'topik.go.kr', 'hikorea.go.kr', 'studyinkorea.go.kr'],
        answer: 0,
        hint_uz: 'KIIP → socinet.go.kr.',
        hint_en: 'KIIP → socinet.go.kr.',
      },
    ],
  },
]

export const MICRO_TRACK_BY_KEY = (key: string): MicroTrack | undefined => MICRO_TRACKS.find((t) => t.key === key)
export const MICRO_TRACK_COUNT = MICRO_TRACKS.length
