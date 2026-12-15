import type { Material } from './types'

/**
 * Real-world reference sheets for the Korean exam: the paperwork and rules a
 * stage-3/4 candidate is expected to know. Facts checked 2026-12-15 against
 * 출입국관리법 §36 (체류지 변경 15일), 근로기준법 §17·§26·§43·§50·§53·§60, and the
 * 국경일/공휴일 list (제헌절은 2008년부터 공휴일이 아님).
 */
export const MATERIALS: Material[] = [
  {
    id: 'm1',
    tag_ko: '주민센터',
    title_ko: '주민센터 서류',
    title_uz: 'Mahalla markazi (주민센터) hujjatlari',
    intro_uz:
      '주민센터 — tuman bo‘yicha mahalla idorasi. Ko‘chish, ro‘yxat, guvohnoma va imzo tasdiqlash shu yerda. Chet elliklar uchun eng ko‘p kerak bo‘ladigan 5 ta amal:',
    rows: [
      { ko: '전입신고 (15일 이내)', uz: 'Ko‘chgan kundan 15 kun ichida yangi manzilni ro‘yxatga qo‘yish.' },
      { ko: '주민등록등본 / 초본', uz: 'Ro‘yxatdan o‘tganlik to‘g‘risidagi ma’lumotnoma (manzil, oila).' },
      { ko: '외국인등록 사실증명', uz: 'ARC egasi ekanini tasdiqlovchi hujjat — bank, telefon, uy uchun so‘raladi.' },
      { ko: '확정일자', uz: 'Ijara shartnomasiga sana muhri — garov pulini himoya qiladi.' },
      { ko: '인감증명', uz: 'Imzo namunasi guvohnomasi; ba’zi shartnomalar uchun kerak.' },
    ],
    note_uz:
      'Chet ellik chet el fuqarosi uchun 체류지 변경 신고 ham shu yerda qabul qilinadi — ARCni olib boring. Savol bo‘lsa 1345 (o‘zbek tilida xizmat bor).',
  },
  {
    id: 'm2',
    tag_ko: '근로',
    title_ko: '근로기준법 핵심',
    title_uz: 'Mehnat kodeksi — asosiy raqamlar',
    intro_uz:
      'Ishga kirganda va maosh olganda bilish shart bo‘lgan 7 ta qoida. Imtihonda ham, real hayotda ham so‘raladi:',
    rows: [
      { ko: '근로계약서 서면 작성', uz: 'Ish shartnomasi yozma tuziladi; ish vaqti, maosh, dam olish kuni yoziladi.' },
      { ko: '임금 — 매월 1회 이상 일정한 날', uz: 'Maosh har oy kamida bir marta, belgilangan kunda to‘lanadi (§43).' },
      { ko: '주 40시간 + 연장 12시간', uz: 'Haftada 40 soat ish, qo‘shimcha ko‘pi bilan 12 soat (§50·§53).' },
      { ko: '연차 유급휴가 15일', uz: '1 yil 80% dan ko‘p kelgan bo‘lsa — 15 kun haq to‘lanadigan ta’til (§60).' },
      { ko: '해고 예고 30일 전', uz: 'Ishdan bo‘shatishdan 30 kun oldin ogohlantirish yoki 30 kunlik maosh (§26).' },
      { ko: '주휴수당 (주 15시간 이상)', uz: 'Haftada 15 soatdan ko‘p ishlasa, haftada bir kun haq to‘lanadigan dam.' },
      { ko: '4대 보험', uz: '국민연금 · 건강보험 · 고용보험 · 산재보험 — ish beruvchi ro‘yxatdan o‘tkazadi.' },
    ],
    note_uz:
      'Maosh to‘lanmasa yoki shartnoma berilmasa — 고용노동부 1350 ga qo‘ng‘iroq qiling. Bu bepul va chet ellik ishchiga ham amal qiladi.',
  },
  {
    id: 'm3',
    tag_ko: '문화',
    title_ko: '국경일 vs 공휴일',
    title_uz: 'Milliy bayram va dam olish kuni',
    intro_uz:
      'Imtihondagi eng arzon ball shu yerda: 국경일 (milliy bayram) va 공휴일 (dam olish kuni) har doim bir xil emas.',
    rows: [
      { ko: '국경일 5개', uz: '3·1절 (1-mart) · 제헌절 (17-iyul) · 광복절 (15-avgust) · 개천절 (3-oktabr) · 한글날 (9-oktabr).' },
      { ko: '제헌절 = 국경일, 공휴일 아님', uz: '2008-yildan beri 17-iyul dam olish kuni emas. Klassik tuzoq.' },
      { ko: '현충일 = 공휴일, 국경일 아님', uz: '6-iyun dam olish kuni, lekin 5 국경일 ro‘yxatida yo‘q.' },
      { ko: '설날 · 추석', uz: 'Qamariy taqvim: 1-oy 1-kuni va 8-oy 15-kuni; 3 kunlik dam.' },
      { ko: '신정 1월 1일', uz: 'Quyosh taqvimi bo‘yicha Yangi yil — Sollaldan boshqa bayram.' },
    ],
    note_uz:
      'Yodda tuting: 국경일 — tarixiy sana; 공휴일 — ishlamaydigan kun. 제헌절 va 현충일 shu farqning ikki tomoni.',
  },
  {
    id: 'm4',
    tag_ko: '생활',
    title_ko: '쓰레기 종량제',
    title_uz: 'Chiqindi: saralash va to‘lov',
    intro_uz:
      'Koreyada chiqindini «ko‘chaga qo‘yish» mumkin emas — har bir turi uchun alohida qop, idish yoki stiker kerak.',
    rows: [
      { ko: '종량제 봉투', uz: 'Umumiy chiqindi maxsus qopda; qopni market yoki 편의점 dan olasiz.' },
      { ko: '음식물 쓰레기', uz: 'Oziq-ovqat chiqindisi alohida idishga (전용 용기); qoplar ham alohida sotiladi.' },
      { ko: '분리배출', uz: 'Qog‘oz · plastik · shisha · metall — turlari bo‘yicha ajratiladi.' },
      { ko: '대형 폐기물', uz: 'Katta mebel/elektronika uchun 주민센터 dan stiker sotib olib, yopishtirasiz.' },
      { ko: '배출 시간', uz: 'Har tuman o‘z vaqtini belgilaydi; odatda kechqurun ma’lum soatlarda.' },
    ],
    note_uz:
      'Noto‘g‘ri qo‘yilgan qop uchun jarima bor. Binoning kirish qismidagi e’lonni tekshiring — vaqt va joy u yerda yozilgan.',
  },
  {
    id: 'm5',
    tag_ko: '출입국',
    title_ko: '외국인등록증 & 체류',
    title_uz: 'ARC va yashash tartibi',
    intro_uz:
      'ARC — Koreyadagi «shaxsiy guvohnoma». Uni yo‘qotish yoki manzilni xabar qilmaslik jarimaga olib keladi.',
    rows: [
      { ko: '항상 휴대', uz: 'ARCni doim yoningizda olib yuring; tekshiruvda so‘raladi.' },
      { ko: '체류지 변경 15일', uz: 'Ko‘chgandan keyin 15 kun ichida 신고 — 주민센터 yoki 출입국·외국인청 (출입국관리법 §36).' },
      { ko: '분실 시 재발급', uz: 'Yo‘qolsa darhol HiKorea yoki 출입국·외국인청 orqali qayta olish uchun ariza bering.' },
      { ko: '체류기간 연장', uz: 'Muddat tugashidan oldin ariza; kechikish jarima va chiqib ketishga sabab bo‘ladi.' },
      { ko: '재입국 허가', uz: 'Uzoq muddatga chiqib qaytsangiz, oldindan 재입국 허가 kerak bo‘lishi mumkin.' },
    ],
    note_uz: 'Har bir amal uchun HiKorea (hikorea.go.kr) yoki 1345 — o‘zbek tilida maslahat beriladi.',
  },
  {
    id: 'm6',
    tag_ko: '은행',
    title_ko: '은행 & 계좌',
    title_uz: 'Bank va hisob',
    intro_uz:
      'Maosh, uy ijarasi va kommunal to‘lovlar — hammasi bank orqali. Hisob ochish uchun nima kerakligini biling:',
    rows: [
      { ko: '계좌 개설 서류', uz: '외국인등록증 + 여권 (ba’zi banklarda 재학증명서 ham).' },
      { ko: '체크카드', uz: 'Hisob ochilgan kuni olinadi; do‘konda va ATMda ishlatiladi.' },
      { ko: '자동이체', uz: '공과금 va 월세 ni avtomatik yechish — ilova yoki bankda sozlanadi.' },
      { ko: '송금 / 환전', uz: 'Pul o‘tkazmasi va valyuta almashtirish; har birida komissiya bor.' },
      { ko: '연체 주의', uz: 'Kredit karta yoki to‘lov kechiksa — «연체» yoziladi, keyingi kreditlarga ta’sir qiladi.' },
    ],
    note_uz:
      'Bank ilovasida «잔액» (qoldiq) va «거래 내역» (operatsiyalar) bo‘limini bilib oling — imtihon savollarida ham shu so‘zlar uchraydi.',
  },
]
