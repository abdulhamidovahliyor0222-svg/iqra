/**
 * «Ilhom» — the daily motivation layer: one piece of Uzbekistan's heritage per day, tied to the
 * Korean the learner is actually building.
 *
 * Two rules held these lines to facts:
 *   · every historical claim is checkable (dates, works and figures are the standard ones);
 *   · no quote is invented. The one quotation is Navoiy's couplet from «Mahbub ul-Qulub», and it
 *     carries its own plain-Uzbek meaning instead of a loose translation.
 * The Samarkand → Busan distance is a great-circle calculation (5,398 km), not a guess.
 */

export type Ilhom = {
  /** short uppercase line above the title, e.g. «SAMARQAND · 1420» */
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
    kicker: 'SAMARQAND · 1420',
    title: 'Yulduzlarni o‘lchagan shahar',
    body: 'Mirzo Ulug‘bek Samarqandda rasadxona qurib, bir yilni 365 kun 6 soat 10 daqiqaga o‘lchadi — bugungi hisobdan bir daqiqacha farq bilan.',
    tie: 'Siz ham har kuni o‘z o‘lchovingizni yuritasiz: bugungi 15 daqiqa ham hisobga tushadi.',
    source: 'Ulug‘bek rasadxonasi, Samarqand',
  },
  {
    kicker: 'REGISTON · 1420–1660',
    title: 'Uch madrasa, bir maydon',
    body: 'Registon maydonida Ulug‘bek madrasasi (1420), Sherdor (1636) va Tilla-Kori (1660) turadi — uch asr, bir ansambl.',
    tie: 'Til ham shunday quriladi: kunlik kichik g‘ishtlar bilan.',
    source: 'Registon, Samarqand',
  },
  {
    kicker: 'ALISHER NAVOIY · 1499',
    title: 'O‘z tilida yozgan shoir',
    body: 'Navoiy «Muhokamat ul-lug‘atayn»da turkiy tilni fors tilidan kam ko‘rmasligini isbotladi.',
    tie: 'Koreys tilida aytgan birinchi gapingiz ham shu yo‘lning boshlanishi.',
    source: '«Muhokamat ul-lug‘atayn», 1499',
  },
  {
    kicker: 'MAHBUB UL-QULUB · 1500',
    title: '«Odami ersang…»',
    body: '«Odami ersang demagil odami, / Onikim yo‘q xalq g‘amidin g‘ami.»',
    tie: 'Ma’nosi: odam bo‘lsang, xalq g‘amini o‘z g‘amidek bilgan kishini odam de.',
    source: 'Alisher Navoiy',
  },
  {
    kicker: 'BUXORO · 980',
    title: 'O‘n yetti yoshli tabib',
    body: 'Buxoro yaqinidagi Afshonada tug‘ilgan Ibn Sino 17 yoshida saroy tabibi bo‘ldi.',
    tie: 'Yosh — bahona emas: bugungi 20 so‘z ham poydevor.',
    source: 'Ibn Sino (Avitsenna)',
  },
  {
    kicker: 'BUXORO · XIVA',
    title: 'Yo‘qolmaydigan shaharlar',
    body: 'Buxoro (1993) va Xivadagi Ichan-Qal’a (1990) UNESCO ro‘yxatida — loy va g‘ishtdan qurilgan shaharlar besh asrdan oshdi.',
    tie: 'Har kun takrorlash — bilimingizni mustahkam devor qilib qurish.',
    source: 'UNESCO Jahon merosi',
  },
  {
    kicker: 'SAMARQAND → BUSAN',
    title: 'Taxminan 5 400 kilometr',
    body: 'Samarqanddan Busangacha havo bo‘ylab taxminan 5 400 km. Bu yo‘l bir tilda gapira boshlaganingizda qisqaradi.',
    tie: 'Har bir yangi so‘z — bir qadam yaqinroq.',
    source: 'Katta doira bo‘yicha hisob',
  },
  {
    kicker: '1443 · 1499',
    title: 'Ikki xalq, ikki yozuv',
    body: '1443-yilda Sejong «Hunminjeongeum»ni yaratdi; 1499-yilda Navoiy turkiy tilni himoya qildi. Ikki xalq ham o‘z tilida yozishni tanladi.',
    tie: 'Siz ikkala tilni bir boshda olib yurasiz — bu kam uchraydigan boylik.',
    source: 'Hunminjeongeum · Muhokamat ul-lug‘atayn',
  },
  {
    kicker: 'KOREYS MAQOLI',
    title: '«천 리 길도 한 걸음부터»',
    body: 'Ming chaqirimli yo‘l ham birinchi qadamdan boshlanadi.',
    tie: 'Bugungi birinchi qadam — shu kartani ochganingiz.',
    source: 'Koreys xalq maqoli',
  },
  {
    kicker: 'SAMARQAND · XV ASR',
    title: 'Bir varaq, bir niyat',
    body: 'Ulug‘bekning ziji bir varaqdan boshlandi; bugun sizning kunlik varaqingiz bor.',
    tie: 'Varaqni to‘ldirish — o‘zingizga bergan va’da.',
    source: '«Ziji Sultoniy», 1437',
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
