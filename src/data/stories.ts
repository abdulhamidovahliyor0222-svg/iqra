/**
 * The daily micro-deck: six cards, about ten seconds each, one minute a day.
 * Everything here is written for this app. Facts that can be checked carry the
 * source in the card (법, 연도, 기관); nothing is a claim about the exam that the
 * official KIIP material does not make.
 */

export interface StoryCard {
  id: string
  kind: 'grammar' | 'culture' | 'phrase' | 'exam'
  kicker: string
  title_ko: string
  title_uz: string
  body_uz: string
  example_ko?: string
  example_uz?: string
  /** one tap-question on some cards */
  quiz?: { q_ko: string; q_uz: string; options: string[]; answer: number; why_uz: string }
  seconds: number
}

export const STORY_POOL: StoryCard[] = [
  {
    id: 'st-nde',
    kind: 'grammar',
    kicker: 'GRAMMATIKA · 1 DAQIQA',
    title_ko: '-는데 vs -지만',
    title_uz: '«-는데» va «-지만» — ikki xil «lekin»',
    body_uz:
      '«-지만» — qattiq qarama-qarshilik: yaxshi, lekin qimmat. «-는데» — fon yoki yumshoq qiyos: avval holatni aytib, keyin davom etadi. Imtihonda ikkisi ham chiqadi, tanlov gap ohangiga bog‘liq.',
    example_ko: '이 집은 좋은데 조금 비싸요.',
    example_uz: 'Bu uy yaxshi, lekin biroz qimmat. («-는데» — yumshoq, davom etadi)',
    quiz: {
      q_ko: '「어제는 더웠(  ) 오늘은 시원해요.」',
      q_uz: 'Bo‘sh joyga qaysi shakl mos?',
      options: ['지만', '는데', '어야', '려고'],
      answer: 0,
      why_uz: '«더웠지만» — ikki kunni qattiq qiyoslaydi; «-는데» bo‘lsa «더운데» bo‘lardi.',
    },
    seconds: 12,
  },
  {
    id: 'st-jeheon',
    kind: 'culture',
    kicker: 'MADANIYAT · QONUN',
    title_ko: '제헌절은 공휴일이 아닙니다',
    title_uz: '제헌절 — milliy bayram, dam olish kuni emas',
    body_uz:
      '제헌절 (17-iyul) — Konstitutsiya kuni, 국경일, ammo 2008-yildan beri 공휴일 (dam olish kuni) emas. Imtihonda aynan shu farq so‘raladi: 국경일 ≠ 공휴일.',
    example_ko: '제헌절은 국경일이지만 공휴일은 아닙니다.',
    example_uz: 'Konstitutsiya kuni — milliy bayram, lekin dam olish kuni emas.',
    seconds: 12,
  },
  {
    id: 'st-119',
    kind: 'culture',
    kicker: 'MADANIYAT · XAVFSIZLIK',
    title_ko: '112 경찰, 119 소방',
    title_uz: '112 — politsiya, 119 — o‘t o‘chirish va tez yordam',
    body_uz:
      'Koreyada favqulodda raqamlar bo‘linadi: 112 — politsiya, 119 — yong‘in va tez tibbiy yordam. 119 ga qo‘ng‘iroq qilganda joyni va nima bo‘lganini qisqa aytasiz.',
    example_ko: '불이 나면 119에 전화하세요.',
    example_uz: 'Yong‘in bo‘lsa, 119 ga qo‘ng‘iroq qiling.',
    seconds: 11,
  },
  {
    id: 'st-butako',
    kind: 'phrase',
    kicker: 'IBORA · ISH',
    title_ko: '잘 부탁드립니다',
    title_uz: '«Yaxshi hamkorlikka umid qilaman»',
    body_uz:
      'Yangi ish boshlaganda, uchrashuvda yoki hamkasbga murojaat qilganda ishlatiladi. So‘zma-so‘z «yaxshi so‘rayman» emas — «sizga tayanaman, birga ishlaymiz» degan ma’no.',
    example_ko: '오늘부터 이 부서에서 일하게 되었습니다. 잘 부탁드립니다.',
    example_uz: 'Bugundan shu bo‘limda ishlay boshladim. Birga ishlashga umid qilaman.',
    seconds: 12,
  },
  {
    id: 'st-mayo',
    kind: 'grammar',
    kicker: 'GRAMMATIKA · MAJBURIYAT',
    title_ko: '-아/어야 하다 vs -아/어도 되다',
    title_uz: 'Shart va ruxsat',
    body_uz:
      '«-아/어야 하다» — majburiyat: qilish kerak. «-아/어도 되다» — ruxsat: qilsa bo‘ladi. Imtihon savollarida ko‘pincha «kerak» va «mumkin» aralashtiriladi.',
    example_ko: '외국인등록증은 꼭 있어야 합니다. 하지만 여권 사본도 괜찮아도 됩니다.',
    example_uz: 'Chet ellik guvohnomasi albatta bo‘lishi kerak. Lekin pasport nusxasi ham bo‘lsa bo‘ladi.',
    quiz: {
      q_ko: '「내일까지 서류를 내(  ) 합니다.」',
      q_uz: '«Ertagacha hujjatni topshirishim shart» — qaysi shakl?',
      options: ['아야', '어도', '으면', '려고'],
      answer: 0,
      why_uz: '«내야 합니다» — majburiyat. «내도 됩니다» bo‘lsa «topshirsam ham bo‘ladi» bo‘lardi.',
    },
    seconds: 12,
  },
  {
    id: 'st-jeonip',
    kind: 'culture',
    kicker: 'HAYOT · UY',
    title_ko: '전입신고는 14일 안에',
    title_uz: 'Manzilni 14 kun ichida ro‘yxatdan o‘tkazing',
    body_uz:
      'Koreyada uy almashtirsangiz, 주민등록법 bo‘yicha 14 kun ichida 주민센터 (yoki 온라인) ga 전입신고 qilasiz. Chet ellik sifatida 체류지 변경신고 ham alohida — ikkisini bir vaqtda qiling.',
    example_ko: '이사한 지 14일 안에 주민센터에서 전입신고를 하세요.',
    example_uz: 'Ko‘chganingizdan 14 kun ichida 주민센터da manzilni ro‘yxatdan o‘tkazing.',
    seconds: 12,
  },
  {
    id: 'st-exam-strategy',
    kind: 'exam',
    kicker: 'IMTIHON · TAKTIKA',
    title_ko: '빈칸은 0점, 찍으면 25%',
    title_uz: 'Bo‘sh qoldirsangiz 0, taxmin qilsangiz 25%',
    body_uz:
      'To‘rt variantli savolda javob bermaslik aniq 0 ball. Vaqt tugayotgan bo‘lsa, eng ehtimolli variantni belgilang — keyin bo‘sh qoldirishdan ko‘ra foydali.',
    seconds: 10,
  },
  {
    id: 'st-ryeogo',
    kind: 'grammar',
    kicker: 'GRAMMATIKA · MAQSAD',
    title_ko: '-(으)려고 vs -러',
    title_uz: 'Maqsad: niyat va harakat',
    body_uz:
      '«-(으)려고» — niyat: «-moqchi bo‘lib». «-러» — harakat fe’li bilan: 갔다, 왔다, 다니다. «공부하러 도서관에 갔어요» to‘g‘ri, «공부하려고 도서관에 갔어요» ham bo‘ladi, lekin «-러» yengilroq.',
    example_ko: '책을 빌리러 도서관에 갔어요.',
    example_uz: 'Kitob olish uchun kutubxonaga bordim.',
    seconds: 12,
  },
  {
    id: 'st-kimjang',
    kind: 'culture',
    kicker: 'MADANIYAT · UNESCO',
    title_ko: '김장, 2013년 유네스코',
    title_uz: 'Kimjang — 2013-yilda UNESCO ro‘yxatida',
    body_uz:
      '김장 (qishga kimchi tayyorlash va bo‘lishish madaniyati) 2013-yilda UNESCO nomoddiy madaniy meros ro‘yxatiga kiritilgan. Imtihonda yil so‘ralishi mumkin.',
    example_ko: '김장 문화는 2013년에 유네스코에 등록되었습니다.',
    example_uz: 'Kimjang madaniyati 2013-yilda UNESCOga kiritilgan.',
    seconds: 11,
  },
  {
    id: 'st-hoksi',
    kind: 'phrase',
    kicker: 'IBORA · MULOZIMLIK',
    title_ko: '혹시…',
    title_uz: '«Balki…» — so‘rovni yumshatish',
    body_uz:
      'Savol yoki iltimosni yumshatadi: «혹시 시간 있으세요?» — «Balki vaqtingiz bormi?». Koreyslarda to‘g‘ridan-to‘g‘ri so‘rash qo‘pollik bo‘lishi mumkin, «혹시» shuni yumshatadi.',
    example_ko: '혹시 이 근처에 약국이 있습니까?',
    example_uz: 'Balki shu yaqinda dorixona bormi?',
    seconds: 10,
  },
  {
    id: 'st-aseo',
    kind: 'grammar',
    kicker: 'GRAMMATIKA · SABAB',
    title_ko: '-아/어서 vs -(으)니까',
    title_uz: 'Sabab: ikkisining farqi',
    body_uz:
      '«-아/어서» buyruq va taklif bilan ishlatilmaydi: «비가 와서 우산을 쓰세요» noto‘g‘ri. «-(으)니까» esa ishlaydi: «비가 오니까 우산을 쓰세요». Ikkisi ham sabab, lekin keyingi gap boshqacha.',
    example_ko: '비가 오니까 우산을 쓰세요.',
    example_uz: 'Yomg‘ir yog‘yapti, shuning uchun soyabon oling.',
    seconds: 12,
  },
  {
    id: 'st-pet',
    kind: 'culture',
    kicker: 'HAYOT · CHIQINDI',
    title_ko: '페트병은 라벨을 떼고',
    title_uz: 'Plastik butilka: yorliqni yechib, siqib tashlang',
    body_uz:
      '분리수거da 페트병: yorliqni yeching, qopqoqni alohida tashlang, butilkani siqib, ko‘k qopga soling. Suyuqlik qoldig‘i bo‘lsa, avval bo‘shatib yuvish kerak.',
    example_ko: '페트병은 라벨을 떼고 압착해서 버리세요.',
    example_uz: 'Plastik butilkani yorlig‘ini yechib, siqib tashlang.',
    seconds: 12,
  },
  {
    id: 'st-exam-time',
    kind: 'exam',
    kicker: 'IMTIHON · VAQT',
    title_ko: '어휘·문법 10분, 읽기 30분',
    title_uz: 'Vaqtni bo‘lish: 10 + 30 + 20 + 10',
    body_uz:
      'Mashqda vaqtni bo‘lib oling: 어휘·문법 10 daqiqa, 읽기 30, 쓰기 20, tekshirish 10. Bir savolda qotib qolish — eng ko‘p vaqt yo‘qotadigan odat.',
    seconds: 10,
  },
  {
    id: 'st-calcul',
    kind: 'culture',
    kicker: 'MADANIYAT · RESTORAN',
    title_ko: '계산은 카운터에서',
    title_uz: 'Hisob-kitob: ko‘pincha kassada',
    body_uz:
      'Kichik restoranlarda ovqatdan keyin stol yonida emas, kirish eshigidagi kassada to‘lanadi. Katta joylarda stoldagi qo‘ng‘iroq yoki planshet orqali chaqirasiz.',
    example_ko: '저기요, 계산해 주세요.',
    example_uz: 'Kechirasiz, hisobni qilsangiz.',
    seconds: 10,
  },
]

/** Six cards for the day, chosen deterministically from the pool. */
export function storyDeckFor(dayIndex: number): StoryCard[] {
  const n = STORY_POOL.length
  const start = ((dayIndex % n) + n) % n
  return Array.from({ length: 6 }, (_, i) => STORY_POOL[(start + i * 2) % n])
}
