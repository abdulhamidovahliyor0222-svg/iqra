/**
 * Life-in-Korea Micro-Tracks — short, situation-first lessons for the eight places an Uzbek learner
 * actually stands in: a part-time job, a bank or hospital counter, a university classroom, the
 * immigration / KIIP office, renting a room, the metro and buses, parcels and delivery, and the
 * pharmacy / shop counter. Each track is one 3-minute mission with real phrases (playable with the
 * app's TTS), a two-line exchange, a two-question check and an Extra Tip & Video block.
 *
 * Icons are Lucide vector keys (never raw emojis) so every serious UI card stays crisp.
 */
export type MicroTrackKey =
  | 'job'
  | 'bank-hospital'
  | 'university'
  | 'visa-kiip'
  | 'housing'
  | 'transport'
  | 'delivery'
  | 'pharmacy-shopping'

export type MicroTrackIcon =
  | 'briefcase'
  | 'hospital'
  | 'graduation'
  | 'shield'
  | 'home'
  | 'train'
  | 'package'
  | 'shopping'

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

export interface MicroExtra {
  /** practical, real-life tip beyond the phrases */
  tip_uz: string
  tip_en: string
  /** what the companion video covers */
  video_uz: string
  video_en: string
  /** the honest YouTube search query that opens matching lessons (no re-hosted video ids) */
  video_query: string
}

export interface MicroTrack {
  key: MicroTrackKey
  icon: MicroTrackIcon
  title_uz: string
  title_en: string
  desc_uz: string
  desc_en: string
  minutes: number
  xp: number
  phrases: MicroPhrase[]
  exchange: { ko: string; uz: string; en: string }[]
  quiz: MicroQuiz[]
  extra: MicroExtra
}

export const MICRO_TRACKS: MicroTrack[] = [
  {
    key: 'job',
    icon: 'briefcase',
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
    extra: {
      tip_uz: 'Ishga kirishda yozma shartnoma (근로계약서) so‘rang va o‘zingizga nusxa oling. Oyiga 15 soatdan ko‘p ishlasangiz, D-2 viza qoidalarini oldin tekshiring; ish haqi har oy 10-sanagacha to‘lanishi kerak.',
      tip_en: 'Ask for a written contract (근로계약서) and keep your own copy. If you work more than 15 hours a week on a D-2 visa, check the rules first; wages are due by the 10th of each month.',
      video_uz: 'Koreyada yarim kunlik ish: intervyu va birinchi smena',
      video_en: 'Part-time work in Korea: the interview and first shift',
      video_query: '한국 알바 한국어 표현 part-time job Korean phrases',
    },
  },
  {
    key: 'bank-hospital',
    icon: 'hospital',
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
    extra: {
      tip_uz: 'Shifoxonada chet elliklar uchun pasport yoki chet ellik guvohnomasi (외국인등록증) kerak bo‘ladi. Katta kasalxonalarda xalqaro bo‘lim bo‘ladi; bankda esa planet hisob kartasi ochish bepul, lekin chet ellik guvohnomangizni olib borishni unutmang.',
      tip_en: 'Hospitals ask for your passport or alien registration card (외국인등록증). Big hospitals have an international desk; at the bank, opening a debit card is free — just bring your alien registration card.',
      video_uz: 'Koreyada bank hisobi ochish va kasalxonaga yozilish',
      video_en: 'Opening a bank account and booking a hospital visit in Korea',
      video_query: '한국 은행 계좌 병원 한국어 표현 bank hospital Korean',
    },
  },
  {
    key: 'university',
    icon: 'graduation',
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
    extra: {
      tip_uz: 'Koreya universitetlarida davomat (출석) bahoga bevosita ta’sir qiladi — ko‘pincha 30% dan ortiq dars qoldirsangiz F qo‘yiladi. Rasmiy sabab bo‘lsa, albatta hujjat (진단서, 증빙서류) olib, o‘qituvchiga oldin xabar bering.',
      tip_en: 'At Korean universities attendance (출석) counts toward the grade — missing more than about 30% often means an F. If you have a real reason, bring evidence (진단서, 증빙서류) and tell the instructor in advance.',
      video_uz: 'Koreya universitetida o‘qish: birinchi hafta maslahatlari',
      video_en: 'Studying at a Korean university: first-week advice',
      video_query: '한국 대학교 유학생 수업 한국어 표현 university Korean phrases',
    },
  },
  {
    key: 'visa-kiip',
    icon: 'shield',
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
    extra: {
      tip_uz: 'Immigratsiya bilan bog‘liq barcha arizalar Hikorea (hikorea.go.kr) orqali oldindan band qilinadi. KIIP sinovlari esa faqat socinet.go.kr da e’lon qilinadi — joylar tez tugaydi, e’lon chiqishi bilan yoziling.',
      tip_en: 'Book all immigration applications in advance on Hikorea (hikorea.go.kr). KIIP tests are announced only on socinet.go.kr — seats fill fast, so register as soon as the notice appears.',
      video_uz: 'KIIP ga yozilish va immigratsiya idorasida gaplashish',
      video_en: 'Registering for KIIP and talking at the immigration office',
      video_query: 'KIIP 신청 외국인등록증 연장 한국어 표현 immigration Korean',
    },
  },
  {
    key: 'housing',
    icon: 'home',
    title_uz: 'Ijara va uy-joy',
    title_en: 'Housing & rent',
    desc_uz: 'Xona ko‘rish, oylik ijara va shartnoma shartlari',
    desc_en: 'Viewing a room, monthly rent and contract terms',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '방을 보러 왔어요.', uz: 'Xonani ko‘rgani keldim.', en: 'I came to see the room.' },
      { ko: '월세가 얼마예요?', uz: 'Oylik ijara qancha?', en: 'How much is the monthly rent?' },
      { ko: '보증금은 얼마나 내야 해요?', uz: 'Garov puli qancha bo‘lishi kerak?', en: 'How much deposit do I need to pay?' },
      { ko: '관리비는 따로 내야 해요?', uz: 'Xizmat haqini alohida to‘laymanmi?', en: 'Is the maintenance fee paid separately?' },
    ],
    exchange: [
      { ko: '이 근처에 원룸이 있어요?', uz: 'Bu yaqin joyda bir xonali kvartira bormi?', en: 'Is there a studio apartment near here?' },
      { ko: '네, 보증금 500만 원에 월세 50만 원짜리가 있어요.', uz: 'Ha, garov puli 5 million won, oylik ijarasi 500 ming won bo‘lgani bor.', en: 'Yes — there is one with a 5 million won deposit and 500,000 won monthly rent.' },
    ],
    quiz: [
      {
        q_uz: '«월세» nimani anglatadi?',
        q_en: 'What does «월세» mean?',
        options: ['Oylik ijara haqi', 'Garov puli', 'Komunal xarajat', 'Shartnoma muddati'],
        answer: 0,
        hint_uz: '«월» — oy, «세» — ijara.',
        hint_en: '«월» = month, «세» = rent.',
      },
      {
        q_uz: '«보증금» nima?',
        q_en: 'What is «보증금»?',
        options: ['Garov puli (qaytariladi)', 'Uy egasining maoshi', 'KVt to‘lovi', 'Kvartira raqami'],
        answer: 0,
        hint_uz: 'Shartnoma tugagach garov puli qaytariladi.',
        hint_en: 'The deposit is returned when the contract ends.',
      },
    ],
    extra: {
      tip_uz: 'Koreyada oylik ijara (월세) odatda 1 yoki 2 yillik shartnoma bilan bo‘ladi. Uy egasining kimligini va kvartiraning mulk hujjatini (등기부등본) tekshiring; kichik xarakat to‘lovi bo‘yicha kvitansiya oling. Ko‘chayotganda o‘z hisobingizga garov qaytarilishi uchun shartnomada yozilishini unutmang.',
      tip_en: 'Monthly rent (월세) in Korea usually runs on a 1–2 year contract. Check the landlord’s identity and the property register (등기부등본); keep a receipt for every payment. Before moving out, make sure the deposit return is written into the contract.',
      video_uz: 'Koreyada xona ijaraga olish: 원룸 va 보증금 tushuntirishi',
      video_en: 'Renting a room in Korea: 원룸 and the deposit explained',
      video_query: '한국 원룸 구하기 월세 보증금 한국어 표현 renting room Korea',
    },
  },
  {
    key: 'transport',
    icon: 'train',
    title_uz: 'Transport va metro',
    title_en: 'Transport & metro',
    desc_uz: 'Metro, avtobus va T-money kartasi bilan yurish',
    desc_en: 'Getting around by metro, bus and T-money card',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '교통카드를 충전하고 싶어요.', uz: 'Transport kartasini to‘ldirmoqchiman.', en: 'I would like to top up my transit card.' },
      { ko: '이 버스는 시청에 가요?', uz: 'Bu avtobus shahar hukumatiga boradimi?', en: 'Does this bus go to City Hall?' },
      { ko: '몇 번 출구로 나가야 해요?', uz: 'Qaysi raqamli chiqishdan chiqishim kerak?', en: 'Which exit number should I take?' },
      { ko: '갈아타면 한 번 더 찍어야 해요?', uz: 'Almashtirganimda yana bir marta tegizishim kerakmi?', en: 'Do I have to tap again when I transfer?' },
    ],
    exchange: [
      { ko: '강남까지 어떻게 가요?', uz: 'Gangamga qanday boraman?', en: 'How do I get to Gangnam?' },
      { ko: '2호선으로 갈아타면 30분 정도 걸려요.', uz: '2-liniyaga almashtirsangiz, taxminan 30 daqiqa ketadi.', en: 'If you transfer to Line 2, it takes about 30 minutes.' },
    ],
    quiz: [
      {
        q_uz: '«갈아타다» nimani anglatadi?',
        q_en: 'What does «갈아타다» mean?',
        options: ['Boshqa transportga o‘tish (transfer)', 'Chipta sotib olish', 'Stansiyada kutish', 'Poezdga chiqish'],
        answer: 0,
        hint_uz: 'Bitta liniyadan ikkinchisiga o‘tish — «갈아타다».',
        hint_en: 'Switching from one line to another is «갈아타다».',
      },
      {
        q_uz: '«몇 번 출구» nimani so‘raydi?',
        q_en: 'What does «몇 번 출구» ask?',
        options: ['Chiqish raqami', 'Chipta narxi', 'Poyezd vaqti', 'Yo‘nalish nomi'],
        answer: 0,
        hint_uz: '«출구» — chiqish yo‘li.',
        hint_en: '«출구» = exit.',
      },
    ],
    extra: {
      tip_uz: 'T-money kartasini har qanday convenience store (GS25, CU, 7-Eleven) dan olish va naqd pul bilan to‘ldirish mumkin. Avtobusdan tushayotganda ham kartani tegizing — masofaga qarab narx hisoblanadi; 30 daqiqa ichida almashtirsangiz, qo‘shimcha to‘lov kamayadi.',
      tip_en: 'You can buy a T-money card at any convenience store (GS25, CU, 7-Eleven) and top it up with cash. Tap when leaving a bus too — the fare depends on distance, and a transfer within 30 minutes is discounted.',
      video_uz: 'Koreyada metro va avtobusda yurish: T-money va almashtirish',
      video_en: 'Riding the metro and buses in Korea: T-money and transfers',
      video_query: '한국 지하철 버스 타는 법 T-money 한국어 표현 transport Korea',
    },
  },
  {
    key: 'delivery',
    icon: 'package',
    title_uz: 'Yetkazib berish va pochta',
    title_en: 'Delivery & post',
    desc_uz: 'Posilka yuborish, kuzatish va manzilni o‘zgartirish',
    desc_en: 'Sending a parcel, tracking it and changing the address',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '택배가 언제 도착해요?', uz: 'Posilka qachon yetib keladi?', en: 'When will the parcel arrive?' },
      { ko: '배송지를 바꿀 수 있어요?', uz: 'Yetkazib berish manzilini o‘zgartira olamanmi?', en: 'Can I change the delivery address?' },
      { ko: '문 앞에 놓아 주세요.', uz: 'Eshik oldiga qo‘yib keting, iltimos.', en: 'Please leave it at the door.' },
      { ko: '편의점 택배를 보내고 싶어요.', uz: 'Do‘kondan posilka yubormoqchiman.', en: 'I would like to send a parcel from the convenience store.' },
    ],
    exchange: [
      { ko: '주소를 잘못 적었는데 어떻게 해요?', uz: 'Manzilni xato yozib qo‘yibman, nima qilaman?', en: 'I wrote the address wrong — what should I do?' },
      { ko: '운송장 번호로 택배 회사에 전화해서 바꾸면 돼요.', uz: 'Izoh raqami bilan yetkazib berish kompaniyasiga qo‘ng‘iroq qilib o‘zgartirsangiz bo‘ladi.', en: 'Call the courier company with the tracking number and they can change it.' },
    ],
    quiz: [
      {
        q_uz: '«운송장 번호» nima?',
        q_en: 'What is «운송장 번호»?',
        options: ['Posilkaning kuzatuv (tracking) raqami', 'Uy egasining telefoni', 'Do‘kon manzili', 'To‘lov cheki'],
        answer: 0,
        hint_uz: '«운송장» — yuborish varaqasi.',
        hint_en: '«운송장» is the shipping slip.',
      },
      {
        q_uz: '«문 앞에 놓아 주세요» nima degani?',
        q_en: 'What does «문 앞에 놓아 주세요» mean?',
        options: ['Eshik oldiga qo‘yib keting', 'Eshikni ochib bering', 'Old eshikdan kiring', 'Manzilni o‘zgartiring'],
        answer: 0,
        hint_uz: '«문 앞» — eshik oldi.',
        hint_en: '«문 앞» = in front of the door.',
      },
    ],
    extra: {
      tip_uz: 'Ko‘p qavatli uylarda posilka yetkazuvchi 공동현관 (umumiy kirish eshik) parolini bilishi uchun manzilga qo‘shib yoziladi. Notanish manzildan kelgan «yetkazib berish muammosi» havolasiga bosmang — bu phishing (smishing) bo‘lishi mumkin; faqat rasmiy ilovada tekshiring.',
      tip_en: 'In apartment buildings, orders often include the building entrance (공동현관) password so the courier can get in. Never tap a link from an unknown number about a “delivery problem” — it may be smishing; check only in the official app.',
      video_uz: 'Koreyada posilka yuborish va 편의점 택배 xizmati',
      video_en: 'Sending a parcel and 편의점 택배 counter service in Korea',
      video_query: '한국 택배 보내는 방법 편의점 택배 한국어 표현 Korea delivery',
    },
  },
  {
    key: 'pharmacy-shopping',
    icon: 'shopping',
    title_uz: 'Dorixona va savdo',
    title_en: 'Pharmacy & shopping',
    desc_uz: 'Dori so‘rash, narx so‘rash va kassa oldida gaplashish',
    desc_en: 'Asking for medicine, prices and talking at the till',
    minutes: 3,
    xp: 20,
    phrases: [
      { ko: '두통약을 주세요.', uz: 'Bosh og‘rig‘i dorisini bering, iltimos.', en: 'Please give me a headache medicine.' },
      { ko: '이 약은 식후에 먹어야 해요?', uz: 'Bu dorini ovqatdan keyin ichish kerakmi?', en: 'Should I take this medicine after meals?' },
      { ko: '이거 얼마예요?', uz: 'Bu qancha turadi?', en: 'How much is this?' },
      { ko: '영수증 주세요.', uz: 'Chek bering, iltimos.', en: 'A receipt, please.' },
    ],
    exchange: [
      { ko: '감기약이 필요해요.', uz: 'Shamollashga dori kerak.', en: 'I need cold medicine.' },
      { ko: '처방전 없이 살 수 있는 약은 이쪽에 있어요.', uz: 'Retseptsiz olinadigan dorilar bu tomonda.', en: 'Over-the-counter medicine is over here.' },
    ],
    quiz: [
      {
        q_uz: '«식후» nima?',
        q_en: 'What does «식후» mean?',
        options: ['Ovqatdan keyin', 'Ovqatdan oldin', 'Ertalab', 'Yotishdan oldin'],
        answer: 0,
        hint_uz: '«후» — keyin.',
        hint_en: '«후» = after.',
      },
      {
        q_uz: '«처방전» nima?',
        q_en: 'What is «처방전»?',
        options: ['Shifokor retsepti', 'Chek', 'Karta', 'Dori narxi'],
        answer: 0,
        hint_uz: '«처방» — retsept yozish.',
        hint_en: '«처방» = prescribing.',
      },
    ],
    extra: {
      tip_uz: 'Koreyada dorixona (약국) 21:00—22:00 dan keyin ko‘pincha yopiq bo‘ladi; tungi dorilar va oddiy og‘riq qoldiruvchilar convenience store da bo‘lmaydi — ularni faqat dorixonadan olasiz. Xarid qilganda 영수증 (chek) so‘rang: ba’zi do‘konlarda qaytarish va kafolat uchun kerak.',
      tip_en: 'Pharmacies (약국) in Korea usually close around 21:00–22:00; convenience stores do not sell painkillers — only pharmacies do. Ask for a 영수증 (receipt): some shops need it for returns and warranty.',
      video_uz: 'Koreyada dorixonada va do‘konda: dori va narx so‘rash',
      video_en: 'At a Korean pharmacy and shop: asking for medicine and prices',
      video_query: '한국 약국 편의점 쇼핑 한국어 표현 pharmacy shop Korean phrases',
    },
  },
]

export const MICRO_TRACK_BY_KEY = (key: string): MicroTrack | undefined => MICRO_TRACKS.find((t) => t.key === key)
export const MICRO_TRACK_COUNT = MICRO_TRACKS.length
