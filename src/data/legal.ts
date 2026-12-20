/**
 * The written pages behind the footer: Xavfsizlik, Maxfiylik, Shartlar, Biz haqimizda, Qanday ishlaydi,
 * Yordam and Aloqa.
 *
 * One source of truth for both surfaces that show them — the landing page footer and the sign-in
 * screen — so the two can never drift apart. Every claim here is what the Worker actually does
 * (PBKDF2, HMAC session ids, AES-256-GCM keys, the 1 GB R2 vault, 15 free AI turns a day), not
 * marketing copy: a policy page that overstates the product is worse than no page at all.
 */

export type InfoKey = 'security' | 'privacy' | 'terms' | 'about' | 'how' | 'help' | 'contact'

export interface InfoBlock {
  /** Section heading; omitted for a lead paragraph. */
  h?: string
  /** Paragraphs, each one shown as its own line block. */
  p?: string[]
  /** Bullet points. */
  list?: string[]
  /** A tinted callout at the end of the block. */
  note?: string
}

export interface InfoDoc {
  key: InfoKey
  /** Short name in the footer and the sheet header. */
  nav: string
  title: string
  lead: string
  /** Shown under the title: when the text was last reviewed. */
  updated: string
  blocks: InfoBlock[]
}

export const SUPPORT_HOURS = 'Dushanba–Shanba · 09:00–21:00 (KST)'
export const REVIEW_HOURS = 48
export const VERSION = 'v9 · 2026'

export const INFO_DOCS: Record<InfoKey, InfoDoc> = {
  /* ── Xavfsizlik ─────────────────────────────────────────────────────────── */
  security: {
    key: 'security',
    nav: 'Xavfsizlik',
    title: 'Xavfsizlik',
    lead: 'Hisobingiz, fayllaringiz va o‘quv natijalaringiz qanday himoyalanadi — qanday texnologiya ishlatilishini yashirmasdan yozdik.',
    updated: '2026-yil 16-dekabr',
    blocks: [
      {
        h: 'Parolingiz hech qachon saqlanmaydi',
        p: [
          'Parol bazaga yozilmaydi. Faqat uning PBKDF2-SHA256 bilan hisoblangan xeshi saqlanadi — har bir hisob uchun alohida tasodifiy “tuz” (salt) bilan. Bazani ko‘rgan odam ham parolingizni o‘qiy olmaydi.',
        ],
      },
      {
        h: 'Sessiya HMAC bilan imzolanadi',
        p: [
          'Kirganingizda server tasodifiy token beradi, bazada esa faqat HMAC-SHA256 imzosi saqlanadi. Shu sababli baza nusxasi qo‘lga tushsa ham, u bilan boshqa qurilmadan hisobingizga kirib bo‘lmaydi.',
        ],
        list: [
          'Cookie HttpOnly va Secure — JavaScript o‘qiy olmaydi, faqat HTTPS orqali uzatiladi.',
          'Sessiya 30 kun amal qiladi, “Chiqish” bosilganda serverda darhol o‘chiriladi.',
          'Har qurilmada alohida sessiya: bittasi o‘chsa, boshqalari ishlashda davom etadi.',
        ],
      },
      {
        h: 'Email tasdiqlash — majburiy',
        p: [
          'Parol bilan ro‘yxatdan o‘tganingizda hisob darhol ochilmaydi: 6 xonali kod emailingizga boradi, kod 10 daqiqa amal qiladi va faqat kodni so‘ragan brauzerda ishlaydi.',
        ],
        list: [
          'Kod bir marta ishlatiladi, 5 martadan ko‘p urinish bloklanadi.',
          'Bir soatda 5 tadan ortiq kod so‘ralmaydi — akkauntni buzishga urinish sezilarli sekinlashadi.',
          'Google bilan kirish ham manzilni tasdiqlangan hisoblanadi.',
        ],
      },
      {
        h: 'Shaxsiy AI kalitlaringiz shifrlanadi',
        p: [
          'O‘z API kalitingizni qo‘shsangiz (Gemini, Upstage, OpenRouter), u AES-256-GCM bilan shifrlanadi. Har bir yozuv uchun alohida tasodifiy IV ishlatiladi va shifr hisobingizga bog‘lanadi — boshqa hisobga ko‘chirilgan shifr ochilmaydi.',
        ],
        note: 'Kalit saqlashdan oldin provayderda tekshiriladi. Qaytarib ko‘rsatiladigan yagona qism — oxirgi 4 belgi.',
      },
      {
        h: 'Fayllaringiz — 1 GB, faqat sizga',
        p: [
          'Har bir hisobga Cloudflare R2 da 1 GB ajratiladi. Har bir fayl hisobingizning alohida papkasida yotadi va faqat sizning sessiyangiz bilan ochiladi. Bitta fayl hajmi 20 MB gacha.',
        ],
        list: [
          'Yuklash vaqtida hajm, tur va kvota serverda tekshiriladi.',
          'Faylni istalgan paytda o‘chirsangiz, R2 dagi nusxasi ham o‘chadi.',
          'Hisobni o‘chirsangiz, fayllar va yozuvlar butunlay yo‘q qilinadi — “arxiv” nusxasi qolmaydi.',
        ],
      },
      {
        h: 'Ma’lumot yo‘lda himoyalanadi',
        p: [
          'Butun sayt va API HTTPS orqali ishlaydi (Cloudflare TLS). Reklama kuzatuvchisi, uchinchi tomon analitikasi va skriptlari yo‘q — sahifada faqat ilovaning o‘z kodi ishlaydi.',
        ],
      },
      {
        h: 'Sizning qo‘lingizdagi himoya',
        list: [
          'Kuchli va takrorlanmaydigan parol ishlating; email kodingizni hech kimga aytmang.',
          'Begona qurilmada ishlagandan keyin “Chiqish”ni bosing.',
          'Shubhali post yoki hisobni Jamoa’da bloklang — ular darhol ko‘rinmay qoladi.',
          'Muammo sezsangiz, Aloqa orqali yozing: javob 48 soat ichida.',
        ],
      },
    ],
  },

  /* ── Maxfiylik siyosati ─────────────────────────────────────────────────── */
  privacy: {
    key: 'privacy',
    nav: 'Maxfiylik siyosati',
    title: 'Maxfiylik siyosati',
    lead: 'Qaysi ma’lumot saqlanadi, nima uchun, kim ko‘ra oladi va qanday o‘chirasiz — ortiqcha so‘zsiz.',
    updated: '2026-yil 20-dekabr',
    blocks: [
      {
        h: 'Qanday ma’lumot saqlanadi',
        list: [
          'Hisob: email manzil, ko‘rsatiladigan ism, .handle va parol xeshi (parolning o‘zi emas).',
          'O‘quv jarayoni: kartalar holati, XP, seriya, imtihon natijalari, joylashtirish testi javoblari.',
          'Fayllar: o‘zingiz yuklagan PDF, rasm va audio — 1 GB gacha.',
          'AI Ustoz: suhbat sarlavhalari va xabarlar tarixi, biriktirilgan fayl nomlari.',
          'Jamoa: postlar, hikoyalar, izohlar, layklar, obunalar va shikoyatlar.',
          'Sertifikatlar: ism, .handle, imtihon turi, ball va berilgan sana.',
          'Texnik: kirish kodini yuborish uchun IP manzil (soatlik limit uchun) va sessiya vaqti.',
          'Aloqa: formada yozgan ismingiz, emailingiz va xabar matni.',
        ],
      },
      {
        h: 'Google, Kakao va Telegram bilan kirish',
        p: [
          'Google bilan kirishda biz faqat asosiy profil ma’lumotlarini olamiz: email manzil, ism va profil rasmi (openid, email, profile). Bu ma’lumot faqat hisobingizni yaratish va sizni tanib olish uchun ishlatiladi.',
          'Kakao bilan kirishda taxallus (nickname) va profil rasmi, Telegram bilan kirishda ism, username va Telegram ID olinadi — ular ham faqat hisobni ochish va sizni tanib olish uchun xizmat qiladi.',
          'Google’dan olingan ma’lumotlarni sotmaymiz va reklama uchun ishlatmaymiz. Iqra’ning Google API’laridan olingan ma’lumotlardan foydalanishi Google API Services User Data Policy, jumladan Limited Use talablariga mos keladi.',
          'Har qanday vaqtda Google hisobingiz sozlamalarida (My Account → Security → Third-party apps with account access) yoki Kakao’da (연결된 서비스) Iqra’ning ulanishini o‘chirib qo‘yishingiz mumkin.',
        ],
      },
      {
        h: 'Nima uchun saqlanadi',
        p: [
          'Ma’lumot faqat xizmatni ko‘rsatish uchun ishlatiladi: hisobingizga kirish, progressni qurilmalar orasida saqlash, AI javoblarini yaratish, Jamoa va sertifikatlarni ko‘rsatish, suiiste’mollikni to‘xtatish.',
        ],
      },
      {
        h: 'Nima qilmaymiz',
        list: [
          'Ma’lumotingizni sotmaymiz va ijaraga bermaymiz.',
          'Reklama profili tuzmaymiz, kuzatuvchi cookie va reklama SDK ishlatmaymiz.',
          'AI ga yuborgan matn va fayllaringizni model o‘qitish uchun ishlatmaymiz.',
          'Kartangiz raqamini so‘ramaymiz va saqlamaymiz — to‘lovlar hozircha umuman yo‘q.',
        ],
      },
      {
        h: 'AI Ustoz va uchinchi tomonlar',
        p: [
          'Savolingiz AI javobini yaratish uchun model provayderiga (Google Gemini, Upstage yoki Cloudflare Workers AI) uzatiladi va faqat shu maqsadda. Provayder o‘z siyosati bo‘yicha ishlaydi.',
          'Texnik infratuzilma: Cloudflare (sayt, API, baza, fayllar) va email yuborish uchun Brevo yoki Resend. Boshqa hech kimga ma’lumot berilmaydi.',
        ],
      },
      {
        h: 'Kim nimani ko‘radi',
        list: [
          'Faqat siz: fayllaringiz, progressningiz, AI suhbatlaringiz, shaxsiy API kalitingiz.',
          'Boshqa o‘quvchilar: Jamoa’dagi post, hikoya va izohlaringiz hamda .handlingiz.',
          'Hamma: sertifikat QR kodi orqali ochiladigan sahifa — ism, .handle, imtihon, ball, sana.',
          'Iqra jamoasi: texnik xizmat uchun bazaga kira oladi, lekin parolingizni va API kalitingizni ko‘ra olmaydi.',
        ],
      },
      {
        h: 'Saqlash muddati',
        list: [
          'Jamoa hikoyalari 24 soatdan keyin o‘chadi.',
          'Kirish kodlari 10 daqiqadan keyin kuchini yo‘qotadi va tozalanadi.',
          'Hisobingiz faol ekan, progress va fayllar saqlanadi.',
          'Hisobni o‘chirsangiz — hammasi darhol yo‘q qilinadi.',
        ],
      },
      {
        h: 'Sizning huquqlaringiz',
        p: [
          'Istalgan paytda fayllaringizni o‘chirishingiz, ismingizni o‘zgartirishingiz yoki hisobni butunlay o‘chirishingiz mumkin: Profil va sozlamalar → Hisob → “Hisobni butunlay o‘chirish”. Bu amal qaytarilmaydi.',
          `Nusxa (eksport) olish yoki savol berish uchun Aloqa formasidan yozing — ${REVIEW_HOURS} soat ichida javob beramiz.`,
        ],
      },
      {
        h: 'Bolalar',
        p: [
          'Iqra 14 yoshdan katta o‘quvchilar uchun. 14 yoshgacha bo‘lgan boladan ataylab ma’lumot yig‘maymiz; bunday hisob aniqlansa, o‘chiriladi.',
        ],
      },
      {
        h: 'O‘zgarishlar',
        p: [
          'Siyosat o‘zgarsa, sahifadagi sana yangilanadi va ilovada bir marta ko‘rsatiladi. Jiddiy o‘zgarish bo‘lsa, email orqali ham xabar beramiz.',
        ],
      },
    ],
  },

  /* ── Foydalanish shartlari ──────────────────────────────────────────────── */
  terms: {
    key: 'terms',
    nav: 'Foydalanish shartlari',
    title: 'Foydalanish shartlari',
    lead: 'Iqra’dan foydalanish qoidalari: nima va’da qilinadi, nima sizning mas’uliyatingiz va Jamoa’da nima qabul qilinmaydi.',
    updated: '2026-yil 16-dekabr',
    blocks: [
      {
        h: '1. Xizmat nima',
        p: [
          'Iqra — o‘zbek tilida so‘zlashuvchilar uchun koreys tili, KIIP va TOPIK ga tayyorlanish platformasi. Bu mustaqil ta’lim xizmati: KIIP va TOPIK imtihonlari rasmiy ravishda socinet.go.kr va topik.go.kr saytlarida o‘tkaziladi va baholanadi.',
          'Iqra sertifikati — platformadagi mashq natijasini tasdiqlovchi hujjat. U davlat hujjati emas va rasmiy imtihon natijasi o‘rnini bosmaydi.',
        ],
      },
      {
        h: '2. Hisob',
        list: [
          'Bitta odam — bitta hisob. Hisobni boshqasiga sotish yoki bermaslik kerak.',
          'Ro‘yxatdan o‘tishda to‘g‘ri email yozing: kod va xabarlar shu manzilga boradi.',
          'Parolingiz va email kodingiz uchun javobgarlik sizda.',
          'Hisobingizda qoidabuzarlik aniqlansa, ogohlantirishsiz to‘xtatilishi mumkin.',
        ],
      },
      {
        h: '3. AI Ustoz va kreditlar',
        list: [
          'Har kunga 15 ta bepul AI javobi ajratiladi (KST yarim tunida yangilanadi).',
          'Do‘stingizni taklif qilsangiz va u tasdiqlasa, ikkalangizga +25 kredit qo‘shiladi.',
          'O‘z API kalitingizni qo‘shsangiz, AI cheksiz ishlaydi.',
          'AI xato qilishi mumkin: grammatika va imtihon talablari bo‘yicha rasmiy manbaga tayanib tekshiring.',
        ],
        note: 'Kreditlar pulga almashtirilmaydi va boshqa hisobga o‘tkazilmaydi.',
      },
      {
        h: '4. Jamoa qoidalari',
        p: ['Jamoa — o‘rganuvchilar uchun ochiq maydon. Quyidagilar qabul qilinmaydi:'],
        list: [
          'Haqorat, kamsitish, tahdid yoki bezorilik.',
          'Spam, reklama, pul ishlash takliflari, kripto va “kurs sotib oling” xabarlari.',
          'Boshqa odamning shaxsiy ma’lumoti (telefon, manzil, hujjat rasmi)ni joylash.',
          'Aldash: boshqa birovning natijasi yoki sertifikatini o‘z nomingizdan ko‘rsatish.',
          'Noqonuniy kontent yoki boshqa birovning mualliflik huquqini buzish.',
        ],
        note: 'Har bir post va hisobda “Shikoyat qilish” va “Bloklash” bor. Shikoyat 24 soat ichida ko‘rib chiqiladi; qoidani buzgan kontent o‘chiriladi, hisob vaqtincha to‘xtatilishi mumkin.',
      },
      {
        h: '5. Fayllar va xotira',
        list: [
          'Har hisobga 1 GB, bitta faylga 20 MB gacha.',
          'Yuklagan fayllaringiz uchun javobgarsiz: noqonuniy yoki huquqsiz kontent yuklamang.',
          'Fayl joyi tugasa, avval eskisini o‘chirasiz — kvota avtomatik oshmaydi.',
        ],
      },
      {
        h: '6. Sizning kontentingiz',
        p: [
          'O‘zingiz yozgan post, hikoya va izohlar sizniki bo‘lib qoladi. Iqra ularni faqat ko‘rsatish, saqlash va zaxira nusxasini yaratish uchun ishlatadi. Hisobni o‘chirsangiz, kontentingiz ham o‘chadi.',
        ],
      },
      {
        h: '7. To‘lovlar',
        p: [
          'Hozircha Iqra bepul. Kelajakda pullik reja qo‘shilsa, narx va shartlar oldindan aniq ko‘rsatiladi va mavjud bepul imkoniyatlar saqlanadi.',
        ],
      },
      {
        h: '8. Javobgarlik chegarasi',
        p: [
          'Xizmat “bor holicha” taqdim etiladi. Uzluksiz ishlashga harakat qilamiz, lekin texnik uzilish, internet muammosi yoki AI xatosidan kelib chiqqan bilvosita zarar uchun javobgarlikni o‘z zimmamizga olmaymiz. Imtihon natijasi faqat rasmiy imtihonda aniqlanadi.',
        ],
      },
      {
        h: '9. Hisobni to‘xtatish va o‘chirish',
        p: [
          'Siz istalgan paytda hisobni butunlay o‘chirasiz. Biz qoidabuzarlik, xavfsizlik tahdidi yoki qonun talabi bo‘yicha hisobni to‘xtatishga haqlimiz.',
        ],
      },
      {
        h: '10. Qo‘llaniladigan qonun',
        p: [
          'Ushbu shartlar Janubiy Koreya qonunchiligiga bo‘ysunadi. Nizo bo‘lsa, avval Aloqa orqali kelishuvga harakat qilamiz.',
        ],
      },
    ],
  },

  /* ── Biz haqimizda ──────────────────────────────────────────────────────── */
  about: {
    key: 'about',
    nav: 'Biz haqimizda',
    title: 'Biz haqimizda',
    lead: 'Iqra — Koreyada o‘qiyotgan va ishlayotgan o‘zbeklar uchun koreys tilini o‘z tilida o‘rganish yo‘li.',
    updated: '2026-yil 16-dekabr',
    blocks: [
      {
        h: 'Nima uchun Iqra kerak bo‘ldi',
        p: [
          'Koreys tili bo‘yicha materiallar ko‘p — lekin ularning deyarli hammasi koreys yoki ingliz tilida. KIIP va TOPIK ga tayyorlanayotgan o‘zbek o‘quvchi uchun eng katta to‘siq grammatika emas, izohning tilidir: “-는데 bilan -지만 farqi nima?” degan savolga o‘z tilida javob topish qiyin.',
          'Iqra shu bo‘shliqni to‘ldiradi: izohlar o‘zbek tilida, imtihon formati esa koreys tilidagi haqiqiy formatga mos.',
        ],
      },
      {
        h: 'Missiyamiz',
        p: [
          'Busan va butun Janubiy Koreyadagi o‘zbek o‘quvchilarga KIIP, TOPIK va kundalik koreys tilini telefonda, bepul va o‘z tilida o‘rganish imkonini berish.',
        ],
        list: [
          'Imtihonga tayyorgarlik — real formatda: 100 ballik yozma sinov, 25 ballik og‘zaki suhbat.',
          'Har kuni 10–20 daqiqa: bitta aniq maqsad, uchta vazifa, seriya.',
          'Sun’iy intellekt yordamchisi “AI Ustoz” — savolni o‘zbekcha so‘raysiz, javob koreyscha misol bilan.',
          'Birga o‘rganish: Jamoa’da natija, maslahat va savol almashish.',
        ],
      },
      {
        h: 'Kim qurmoqda',
        p: [
          'Iqra — Busanda o‘qiyotgan talaba tomonidan boshlangan mustaqil loyiha. Kichik jamoa, tez takrorlash sikli: foydalanuvchidan kelgan taklif keyingi yangilanishga tushadi.',
          'Biz koreys tili o‘qituvchisi bilan ishlaymiz: grammatika izohlari va imtihon baholash mezonlari tekshiriladi. Har bir mashq oxirida “nega bu javob to‘g‘ri” degan izoh bor — yodlash emas, tushunish uchun.',
        ],
      },
      {
        h: 'Qadriyatlar',
        list: [
          'O‘zbek tilida — birinchi kundan, tarjima emas, tabiiy izoh.',
          'Halol baho: ball va daraja sun’iy ko‘tarilmaydi.',
          'Maxfiylik: ma’lumot sotilmaydi, reklama yo‘q.',
          'Bepul boshlash: imtihon va AI ning bir qismi har doim bepul.',
        ],
      },
      {
        h: 'Keyingi reja',
        list: [
          'TOPIK II yozma qismi uchun ko‘proq shablon va tekshiruv.',
          'Og‘zaki nutq uchun talaffuz bo‘yicha batafsil izoh.',
          'KIIP 3–5 bosqichlari uchun to‘liq kurs yo‘li.',
          'O‘qituvchilar uchun guruh natijalarini kuzatish paneli.',
        ],
        note: 'Taklifingiz bo‘lsa, Aloqa orqali yozing — qaysi bo‘lim sizga eng kerak, shuni birinchi qilamiz.',
      },
    ],
  },

  /* ── Qanday ishlaydi ────────────────────────────────────────────────────── */
  how: {
    key: 'how',
    nav: 'Qanday ishlaydi',
    title: 'Qanday ishlaydi',
    lead: 'Birinchi kirishdan sertifikatgacha — yetti qadam, har biri 2 daqiqadan ko‘p vaqt olmaydi.',
    updated: '2026-yil 16-dekabr',
    blocks: [
      {
        h: '1. Hisob ochish',
        p: [
          'Google bilan bir bosishda, emailingizga kelgan 6 xonali kod bilan yoki parol bilan. Parol bilan ro‘yxatdan o‘tsangiz, kodni kiritmaguningizcha hisob ochilmaydi — bu hisobingizni himoya qiladi.',
        ],
      },
      {
        h: '2. Joylashtirish testi',
        p: [
          '5 ta savol: siz qaysi bosqichdan boshlashingizni aniqlaydi. Natijaga qarab kunlik maqsad (10, 15 yoki 20 daqiqa) va mashq darajasi tanlanadi. Keyinchalik sozlamalardan qayta topshirish mumkin.',
        ],
      },
      {
        h: '3. Har kungi “Bugun”',
        p: [
          'Har kuni uchta vazifa: yangi kartalar, takrorlash va bitta grammatika yoki o‘qish mashqi. Seriya (streak) va XP shu yerda yig‘iladi. Kunlik varaqni PDF qilib chiqarib olish ham mumkin.',
        ],
        note: '10 daqiqa ham yetarli: maqsad — har kuni, oz bo‘lsa ham davom etish.',
      },
      {
        h: '4. KIIP va TOPIK sinovlari',
        list: [
          '100 ballik yozma sinov: tinglash, o‘qish, grammatika — real vaqt bilan.',
          '25 ballik og‘zaki suhbat: 5 topshiriq, baholash mezoni ekranda ko‘rsatilgan.',
          'OMR uslubidagi javoblar, vaqt tugashi va natija tahlili.',
          'Har xato uchun izoh: nega noto‘g‘ri va qaysi qoidani takrorlash kerak.',
        ],
      },
      {
        h: '5. AI Ustoz',
        p: [
          'PDF, rasm yoki matn biriktirib savol bering: “shu 3-betdagi grammatikani tushuntir”, “bu gapim tabiiymi?”. AI o‘zbekcha tushuntiradi, koreyscha misol beradi. Suhbatlar saqlanadi — keyin o‘sha joydan davom etasiz.',
        ],
        note: 'Kuniga 15 ta bepul javob. Do‘stni taklif qilsangiz +25 kredit, o‘z API kalitingiz bilan cheksiz.',
      },
      {
        h: '6. .handle va Jamoa',
        p: [
          '.handle — profilingizning nomi (masalan .aziza). U bilan natijani ulashasiz va boshqalar sizni topadi. Jamoa’da 24 soatlik hikoyalar, postlar, izohlar va obunalar bor.',
        ],
        list: [
          'Har post yoki hisobda “Shikoyat qilish” va “Bloklash” mavjud.',
          'Bloklagan odamingizning postlari, hikoyalari va izohlari darhol ko‘rinmay qoladi.',
        ],
      },
      {
        h: '7. Natija va QR sertifikat',
        p: [
          'Sinovdan so‘ng natija tahlili va QR kodli sertifikat beriladi. QR kodni skanerlagan har qanday odam sertifikatni bazadan tekshira oladi — ID, imtihon, ball va sana ko‘rinadi. PDF qilib chop etish ham mumkin.',
        ],
      },
      {
        h: '8. O‘rnatish va oflayn',
        p: [
          'Iqra ni bosh ekranga qo‘shsangiz, u oddiy ilova kabi ochiladi — App Store yoki Play Store kerak emas. Oflayn rejimda kartalar va mashqlar ishlaydi; internet qaytganda progress hisobingizga sinxronlanadi.',
        ],
      },
    ],
  },

  /* ── Yordam ─────────────────────────────────────────────────────────────── */
  help: {
    key: 'help',
    nav: 'Yordam',
    title: 'Yordam',
    lead: 'Eng ko‘p so‘raladigan savollar va ularning aniq javoblari. Topilmadi? Aloqa sahifasidan yozing.',
    updated: '2026-yil 16-dekabr',
    blocks: [
      {
        h: 'Kirish kodi emailimga kelmadi',
        list: [
          '“Spam” va “Promotions” papkasini tekshiring.',
          'Yuborish tugmasi 60 soniya kutadi — bu oddiy himoya.',
          'Bir soatda 5 ta kod so‘rash mumkin; limit tugasa, parol bilan kiring.',
          'Kod faqat so‘ralgan brauzerda ishlaydi: boshqa brauzerda so‘rasangiz, o‘sha yerda kiriting.',
        ],
      },
      {
        h: 'Parolimni eslay olmayapman',
        p: [
          '“Email kod” usulini tanlab, emailingizga kelgan 6 xonali kod bilan kiring — parol kerak emas. Kirgandan keyin sozlamalardan yangi parol qo‘yishingiz mumkin.',
        ],
      },
      {
        h: 'AI kreditim tugadi',
        list: [
          'Har kuni 15 ta bepul javob yangilanadi (KST yarim tuni).',
          'Do‘stingizni taklif qiling: u ro‘yxatdan o‘tib tasdiqlasa, ikkalangizga +25 kredit.',
          'O‘z API kalitingizni qo‘shsangiz (Gemini, Upstage, OpenRouter), AI cheksiz ishlaydi — kalit shifrlangan holda saqlanadi.',
        ],
      },
      {
        h: 'Faylim yuklanmayapti',
        list: [
          'Bitta fayl 20 MB dan oshmasligi kerak.',
          '1 GB joy tugagan bo‘lsa, sozlamalardan eski faylni o‘chiring.',
          'PDF, rasm, audio va matn fayllari qo‘llanadi.',
        ],
      },
      {
        h: 'Sertifikatim topilmayapti',
        p: [
          'Sertifikat QR kodi ichidagi havola bilan ochiladi. Sertifikat o‘chirilgan bo‘lsa yoki havola buzilgan bo‘lsa, “Bunday sertifikat topilmadi” deyiladi. Natija → Sertifikatlar bo‘limidan havolani qayta oling.',
        ],
      },
      {
        h: 'Oflayn ishlaydimi',
        p: [
          'Ha — bosh ekranga o‘rnatilgan bo‘lsa, kartalar, mashqlar va o‘qish materiallari internetsiz ham ochiladi. Yangi AI javobi va Jamoa uchun internet kerak. Progress internet qaytganda avtomatik sinxronlanadi.',
        ],
      },
      {
        h: 'Hisobimni o‘chirmoqchiman',
        p: [
          'Profil va sozlamalar → Hisob → “Hisobni butunlay o‘chirish”. Tasdiqlash uchun emailingizni yozasiz. Hisob, fayllar, AI suhbatlari, Jamoa postlari va sertifikatlar butunlay o‘chadi — bu amal qaytarilmaydi.',
        ],
      },
      {
        h: 'Ilova ochilmayapti yoki g‘alati ishlayapti',
        list: [
          'Sahifani yangilang (telefonda pastga torting).',
          'Brauzer keshini tozalang yoki ilovani bosh ekrandan olib tashlab, qayta o‘rnating.',
          'Boshqa brauzerda ochib ko‘ring — muammo brauzerda bo‘lsa shunda bilinadi.',
          'Baribir bo‘lmasa, Aloqa orqali qurilma va brauzer nomini yozing.',
        ],
      },
    ],
  },

  /* ── Aloqa ──────────────────────────────────────────────────────────────── */
  contact: {
    key: 'contact',
    nav: 'Aloqa',
    title: 'Aloqa',
    lead: 'Savol, xatolik yoki taklif — o‘zbek yoki koreys tilida yozing. Har bir xabar o‘qiladi va javob beriladi.',
    updated: '2026-yil 16-dekabr',
    blocks: [
      {
        h: 'Qayerdan yozish mumkin',
        list: [
          'Quyidagi forma — eng tez yo‘l: xat to‘g‘ridan-to‘g‘ri Iqra jamoasiga boradi.',
          'Ilova ichida AI Ustoz — dars, grammatika va imtihon bo‘yicha 24/7 javob.',
          'Jamoa — boshqa o‘quvchilarga savol berish va tajriba almashish.',
        ],
        note: `Javob vaqti: ${REVIEW_HOURS} soat ichida. Ishlash vaqti: ${SUPPORT_HOURS}.`,
      },
    ],
  },
}

/** The footer's three link columns, in reading order. */
export const FOOTER_GROUPS: { title: string; keys: InfoKey[] }[] = [
  { title: 'Iqra', keys: ['about', 'how'] },
  { title: 'Yordam', keys: ['help', 'contact'] },
  { title: 'Huquqiy', keys: ['security', 'privacy', 'terms'] },
]

/** The compact row on the sign-in screen and at the end of Sozlamalar. */
export const QUICK_LINKS: InfoKey[] = ['security', 'privacy', 'terms', 'contact']
