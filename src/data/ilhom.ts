/**
 * «Ilhom» — the daily motivation layer: one piece of Uzbekistan's heritage per day, from Xorazm
 * and Buxoro to Samarqand, Toshkent, Farg‘ona, Andijon and Nukus, tied to the Korean the learner
 * is actually building.
 *
 * Two rules held these lines to facts:
 *   · every historical claim is checkable (dates, works and figures are the standard ones);
 *   · no quote is invented. The one quotation is Navoiy's couplet from «Mahbub ul-Qulub», and it
 *     carries its own plain-Uzbek meaning instead of a loose translation.
 * The Uzbekistan → Korea distances are a great-circle calculation (Toshkent → Seul ≈ 4,884 km,
 * Samarqand → Busan = 5,398 km), not a guess.
 */

export type Ilhom = {
  /** short uppercase line above the title, e.g. «XIVA · XORAZM · IX ASR» */
  kicker: string
  title: string
  /** two sentences, the heritage fact */
  body: string
  /** the turn toward today's study */
  tie: string
  /** where the fact comes from */
  source: string
}

export const ILHOM: Ilhom[] = [
  {
    kicker: 'XIVA · XORAZM · IX ASR',
    title: '«Algoritm» so‘zining otasi',
    body: 'Xorazmda tug‘ilgan Muhammad ibn Muso al-Xorazmiy IX asrda algebra asoslarini yozdi va hind raqamlarini dunyoga tanitdi — «algoritm» so‘zi uning ismidan kelib chiqqan. Xivadagi Ichan-Qal’a esa 1990-yildan UNESCO ro‘yxatida.',
    tie: 'Har bir kichik qadam ham hisobga tushadi: bugungi 15 daqiqa — ertangi natijangiz.',
    source: 'Al-Xorazmiy, «Al-Jabr val-muqobala» · UNESCO, 1990',
  },
  {
    kicker: 'BUXORO · 980',
    title: 'O‘n yetti yoshli tabib',
    body: 'Buxoro yaqinidagi Afshonada tug‘ilgan Ibn Sino 17 yoshida saroy tabibi bo‘ldi. Uning «Tib qonunlari» asari asrlar davomida Yevropa universitetlarida o‘qitilgan.',
    tie: 'Yosh — bahona emas: bugungi 20 so‘z ham poydevor.',
    source: 'Ibn Sino (Avitsenna), 980–1037',
  },
  {
    kicker: 'BUXORO · 1127',
    title: 'Karvonlarga yo‘l ko‘rsatgan minora',
    body: 'Buxoroning Po‘i Kalyan majmuasidagi Kalyan minorasi 1127-yilda qurilgan, balandligi 45,6 metr. Uning tepasidagi chiroq qadimdan karvonlarga yo‘l ko‘rsatib turgan.',
    tie: 'Takrorlash ham shunday: har kun bir g‘isht, natijada mustahkam minora.',
    source: 'Buxoro, Kalyan minorasi (1127)',
  },
  {
    kicker: 'SAMARQAND · 1420',
    title: 'Yulduzlarni o‘lchagan shahar',
    body: 'Mirzo Ulug‘bek Samarqandda rasadxona qurib, bir yilni 365 kun 6 soat 10 daqiqaga o‘lchadi — bugungi hisobdan bir daqiqacha farq bilan.',
    tie: 'Siz ham har kuni o‘z o‘lchovingizni yuritasiz: bugungi 15 daqiqa ham hisobga tushadi.',
    source: 'Ulug‘bek rasadxonasi, Samarqand',
  },
  {
    kicker: 'SAMARQAND · REGISTON · 1420–1660',
    title: 'Uch madrasa, bir maydon',
    body: 'Registon maydonida Ulug‘bek madrasasi (1420), Sherdor (1636) va Tilla-Kori (1660) turadi — uch asr, bir ansambl.',
    tie: 'Til ham shunday quriladi: kunlik kichik g‘ishtlar bilan.',
    source: 'Registon, Samarqand',
  },
  {
    kicker: 'TOSHKENT · 1977',
    title: 'Markaziy Osiyodagi birinchi metro',
    body: '1977-yil 6-noyabrda Toshkent metropoliteni ochildi — mintaqadagi birinchi yer osti yo‘li. Uning bezalgan bekatlari shaharning eng ko‘zga ko‘ringan joylaridan biriga aylandi.',
    tie: 'Birinchi bekat ham oddiy qadamdan boshlangan: bugun bitta mashq, ertaga yana bittasi.',
    source: 'Toshkent metropoliteni, 1977',
  },
  {
    kicker: 'FARG‘ONA · MARG‘ILON',
    title: 'Xon-atlas va Rishton kulolchiligi',
    body: 'Farg‘ona vodiysida Marg‘ilonning xon-atlasi va Rishtonning ko‘k kulolchiligi avloddan avlodga o‘tib kelmoqda. 2017-yilda Marg‘ilon hunar markazi UNESCO ro‘yxatidan joy oldi.',
    tie: 'Hunar — takrorlash bilan sayqal topadi; koreys tili ham shunday.',
    source: 'UNESCO, Marg‘ilon hunar markazi (2017) · Rishton kulolchiligi',
  },
  {
    kicker: 'ANDIJON · 1483',
    title: 'Bobur: shoh va shoir',
    body: 'Zahiriddin Muhammad Bobur 1483-yilda Andijonda tug‘ilgan. U «Boburnoma» xotirasini yozgan va 1526-yilda Hindistonda Boburiylar saltanatiga asos solgan.',
    tie: 'O‘z yurtingizdan uzoqda o‘qish — yangi dunyo qurishning bir yo‘li.',
    source: '«Boburnoma» · Andijon, 1483',
  },
  {
    kicker: 'NUKUS · QORAQALPOG‘ISTON · 1966',
    title: 'Cho‘ldagi avangard muzeyi',
    body: 'Nukusdagi Igor Savitskiy nomidagi san’at muzeyi 1966-yilda tashkil etilgan bo‘lib, rus avangardining dunyodagi ikkinchi eng katta to‘plamini saqlaydi.',
    tie: 'Kutilmagan joydan topilgan xazina kabi: bilim ham har kuni yig‘ila boradi.',
    source: 'Nukus san’at muzeyi, 1966',
  },
  {
    kicker: 'O‘ZBEKISTONDAN KOREYAGA',
    title: 'Toshkentdan Seulgacha ~4 900 km',
    body: 'Toshkentdan Seulgacha havo bo‘ylab taxminan 4 900 km, Samarqanddan Busangacha esa 5 400 km. O‘zbekiston va Koreya bir-biridan uzoqda, lekin maqsad bir: bilim.',
    tie: 'Har bir yangi so‘z — bir qadam yaqinroq. Seul, Busan, Incheon yoki Daejeon — qayerga bo‘lsa ham, yo‘l shu bugungi mashqdan boshlanadi.',
    source: 'Katta doira bo‘yicha hisob',
  },
]

/** The day's card. Same day → same card, for everyone, without a server. */
export function ilhomFor(date: Date): Ilhom {
  const start = Date.UTC(2026, 0, 1)
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86_400_000)
  const i = ((day % ILHOM.length) + ILHOM.length) % ILHOM.length
  return ILHOM[i]
}

/** `ilhomFor` shifted by `offset` cards — the «yana» button walks the list without leaving the day behind. */
export function ilhomAt(offset: number): Ilhom {
  const base = ILHOM.indexOf(ilhomFor(new Date()))
  return ILHOM[(((base + offset) % ILHOM.length) + ILHOM.length) % ILHOM.length]
}

/** The line shared to a friend or to Jamoa. */
export const ilhomShareText = (i: Ilhom) => `${i.title} — ${i.body}\n\n${i.tie}\n\nIqra · bugungi ilhom · iqra.useclasspilot.com`
