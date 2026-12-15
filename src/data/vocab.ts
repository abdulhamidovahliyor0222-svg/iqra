import type { Word } from './types'

/**
 * KIIP 초급2 (Level 2) → 중급1 (Level 3) vocabulary deck.
 * Words are drawn from the unit themes of the official 초급2 교재 (1–12과) and the
 * social-Korean themes that open 중급1. Every example sentence was written for this
 * app at the unit's grammar level — nothing is copied from the textbook.
 */
export const WORDS: Word[] = [
  // ── 2과 쓰레기·환경 ────────────────────────────────────────────────────────
  {
    id: 'w01', ko: '분리수거', ro: 'bunrisugeo', pos: '명사', uz: 'chiqindini saralash',
    mnemonic: '«분리» bo‘lib + «수거» yig‘ish → axlatni bo‘lib tashlash.',
    ko_ex: '쓰레기는 분리수거를 해야 해요.', uz_ex: 'Axlatni saralab tashlash kerak.',
    unit: 'c2-2', level: 2,
  },
  {
    id: 'w02', ko: '쓰레기', ro: 'sseuregi', pos: '명사', uz: 'axlat',
    mnemonic: '«sseu-re-gi» — eshitilishida «so‘ri» bor: so‘rilar axlat qutisida.',
    ko_ex: '쓰레기 봉투는 어디에서 사요?', uz_ex: 'Axlat qopini qayerdan olsa bo‘ladi?',
    unit: 'c2-2', level: 1,
  },
  {
    id: 'w03', ko: '버리다', ro: 'beorida', pos: '동사', uz: 'tashlamoq',
    mnemonic: '«beori» — «beri» tomon tashla: qo‘lingdan beri tashla.',
    ko_ex: '음식물 쓰레기는 따로 버려 주세요.', uz_ex: 'Ovqat chiqindisini alohida tashlang.',
    unit: 'c2-2', level: 1,
  },
  {
    id: 'w04', ko: '재활용', ro: 'jaehwaryong', pos: '명사', uz: 'qayta ishlash',
    mnemonic: '«재» yana + «활용» foydalanish — yana ishlatish.',
    ko_ex: '재활용 쓰레기는 화요일에 내놓아요.', uz_ex: 'Qayta ishlanadigan chiqindini seshanba kuni chiqaramiz.',
    unit: 'c2-2', level: 3,
  },
  {
    id: 'w05', ko: '내놓다', ro: 'naenota', pos: '동사', uz: 'tashqariga chiqarib qo‘ymoq',
    mnemonic: '«내» ichkaridan tashqari + «놓다» qo‘ymoq — eshik oldiga qo‘yish.',
    ko_ex: '저녁 8시까지 밖에 내놓아야 해요.', uz_ex: 'Kechki soat 8 gacha tashqariga chiqarib qo‘yish kerak.',
    unit: 'c2-2', level: 3,
  },

  // ── 7과 집들이·이사 ───────────────────────────────────────────────────────
  {
    id: 'w06', ko: '집들이', ro: 'jipdeuri', pos: '명사', uz: 'uy to‘yi (yangi uy bazmi)',
    mnemonic: '«집» uy + «들이» kirib kelish — yangi uyga mehmonlar kirib keladi.',
    ko_ex: '이번 주말에 집들이를 해요.', uz_ex: 'Bu hafta oxirida uy to‘yi qilamiz.',
    unit: 'c2-7', level: 2,
  },
  {
    id: 'w07', ko: '이사하다', ro: 'isahada', pos: '동사', uz: 'ko‘chib o‘tmoq',
    mnemonic: '«이사» — «isha» emas, uy: ishlasang ham ko‘chasan, ko‘chsang ham ishlaysan.',
    ko_ex: '다음 달에 부산에서 서울로 이사해요.', uz_ex: 'Kelasi oy Busandan Seulga ko‘chaman.',
    unit: 'c2-7', level: 2,
  },
  {
    id: 'w08', ko: '세제', ro: 'seje', pos: '명사', uz: 'kir yuvish vositasi',
    mnemonic: '«se-je» — «seb» (sovun) va «je» (narsa): yuvadigan sovun.',
    ko_ex: '집들이 선물로 세제를 가져갈게요.', uz_ex: 'Uy to‘yiga sovg‘a sifatida kir yuvish vositasini olib boraman.',
    unit: 'c2-7', level: 2,
  },
  {
    id: 'w09', ko: '휴지', ro: 'hyuji', pos: '명사', uz: 'qog‘oz (hojatxona qog‘ozi)',
    mnemonic: '«hyu-ji» — «qog‘oz» deyishdan oldin hyuji deb eshitiladi.',
    ko_ex: '휴지가 다 떨어졌어요.', uz_ex: 'Qog‘oz tugab qoldi.',
    unit: 'c2-7', level: 1,
  },
  {
    id: 'w10', ko: '초대하다', ro: 'chodaehada', pos: '동사', uz: 'taklif qilmoq',
    mnemonic: '«초대» — «chaqiruv»: 초 «birinchi» + 대 «uchrashuv».',
    ko_ex: '친구를 집에 초대했어요.', uz_ex: 'Do‘stimni uyga taklif qildim.',
    unit: 'c2-7', level: 2,
  },

  // ── 4과 전화 ─────────────────────────────────────────────────────────────
  {
    id: 'w11', ko: '통화하다', ro: 'tonghwahada', pos: '동사', uz: 'telefonda gaplashmoq',
    mnemonic: '«통화» — «tong» ovoz + «hwa» gap: ovoz orqali gap.',
    ko_ex: '지금 통화할 수 있어요?', uz_ex: 'Hozir gaplashib tursa bo‘ladimi?',
    unit: 'c2-4', level: 2,
  },
  {
    id: 'w12', ko: '연락하다', ro: 'yeollakhada', pos: '동사', uz: 'bog‘lanmoq',
    mnemonic: '«yeon-rak» — «aloqa»: yeon «bog‘lanish», rak «tegish».',
    ko_ex: '도착하면 연락해 주세요.', uz_ex: 'Yetib borganingizda bog‘lanib qo‘ying.',
    unit: 'c2-4', level: 2,
  },
  {
    id: 'w13', ko: '남기다', ro: 'namgida', pos: '동사', uz: '(xabar) qoldirmoq',
    mnemonic: '«nam» — «nom» (ism) qoldirish: nomingni yozib ketasan.',
    ko_ex: '전화를 받을 수 없어서 메시지를 남겼어요.', uz_ex: 'Qo‘ng‘iroqqa javob bera olmay xabar qoldirdim.',
    unit: 'c2-4', level: 3,
  },
  {
    id: 'w14', ko: '바꿔 주다', ro: 'bakkwo juda', pos: '동사', uz: '(telefonda) almashtirib bermoq',
    mnemonic: '«바꾸다» almashtirmoq — «men boshqasiga almashtiraman».',
    ko_ex: '사장님 바꿔 주세요.', uz_ex: 'Rahbaringizni (telefonga) chaqirib bering.',
    unit: 'c2-4', level: 3,
  },

  // ── 5과 병원 ─────────────────────────────────────────────────────────────
  {
    id: 'w15', ko: '증상', ro: 'jeungsang', pos: '명사', uz: 'alomat, belgi',
    mnemonic: '«jeung-sang» — «belgi»: kasallikning o‘zini emas, belgisini aytasan.',
    ko_ex: '어떤 증상이 있으세요?', uz_ex: 'Qanday alomatlaringiz bor?',
    unit: 'c2-5', level: 2,
  },
  {
    id: 'w16', ko: '처방전', ro: 'cheobangjeon', pos: '명사', uz: 'retsept',
    mnemonic: '«cheo-bang-jeon» — «retsept»: shifokor yozib beradigan qog‘oz.',
    ko_ex: '처방전 없이 이 약을 살 수 없어요.', uz_ex: 'Bu dorini retseptsiz sotib olib bo‘lmaydi.',
    unit: 'c2-5', level: 3,
  },
  {
    id: 'w17', ko: '약국', ro: 'yakguk', pos: '명사', uz: 'dorixona',
    mnemonic: '«yak» dori + «guk» do‘kon — dori do‘koni.',
    ko_ex: '병원 옆에 약국이 있어요.', uz_ex: 'Kasalxona yonida dorixona bor.',
    unit: 'c2-5', level: 1,
  },
  {
    id: 'w18', ko: '예방접종', ro: 'yebangjeopjong', pos: '명사', uz: 'emlash',
    mnemonic: '«yebang» oldini olish + «jeopjong» in’ektsiya.',
    ko_ex: '독감 예방접종을 맞았어요.', uz_ex: 'Grippga qarshi emlandim.',
    unit: 'c2-5', level: 3,
  },
  {
    id: 'w19', ko: '건강검진', ro: 'geonganggeomjin', pos: '명사', uz: 'tibbiy ko‘rik',
    mnemonic: '«geongang» salomatlik + «geomjin» tekshiruv.',
    ko_ex: '일 년에 한 번 건강검진을 받아요.', uz_ex: 'Yiliga bir marta tibbiy ko‘rikdan o‘taman.',
    unit: 'c2-5', level: 2,
  },

  // ── 8과 수업·행정 ────────────────────────────────────────────────────────
  {
    id: 'w20', ko: '신청하다', ro: 'sincheonghada', pos: '동사', uz: 'ariza topshirmoq',
    mnemonic: '«sin-cheong» — «so‘rab yozish»: sin «yoz», cheong «so‘ra» (청하다).',
    ko_ex: '수업을 신청하고 싶어요.', uz_ex: 'Darsga ariza topshirmoqchiman.',
    unit: 'c2-8', level: 2,
  },
  {
    id: 'w21', ko: '등록하다', ro: 'deungnokhada', pos: '동사', uz: 'ro‘yxatdan o‘tmoq',
    mnemonic: '«deung-rok» — «daftar»ga yozilish (register).',
    ko_ex: '도서관 카드를 등록했어요.', uz_ex: 'Kutubxona kartasini ro‘yxatdan o‘tkazdim.',
    unit: 'c2-8', level: 2,
  },
  {
    id: 'w22', ko: '출석하다', ro: 'chulseokhada', pos: '동사', uz: 'qatnashmoq (darsda)',
    mnemonic: '«chul» chiqish + «seok» o‘rindiq — o‘rindiqqa chiqasan, ya’ni kelasan.',
    ko_ex: '수업에 꼭 출석해야 해요.', uz_ex: 'Darsga albatta qatnashish kerak.',
    unit: 'c2-8', level: 2,
  },
  {
    id: 'w23', ko: '과제', ro: 'gwaje', pos: '명사', uz: 'topshiriq, vazifa',
    mnemonic: '«gwa-je» — «vazifa»: parta ustidagi qog‘oz.',
    ko_ex: '이번 주 금요일까지 과제를 내세요.', uz_ex: 'Bu hafta juma kunigacha topshiriqni topshiring.',
    unit: 'c2-8', level: 1,
  },
  {
    id: 'w24', ko: '서류', ro: 'seoryu', pos: '명사', uz: 'hujjatlar',
    mnemonic: '«seo-ryu» — «qog‘ozlar to‘plami» (document).',
    ko_ex: '필요한 서류를 미리 준비하세요.', uz_ex: 'Kerakli hujjatlarni oldindan tayyorlang.',
    unit: 'c2-8', level: 2,
  },
  {
    id: 'w25', ko: '민원', ro: 'minwon', pos: '명사', uz: 'fuqaro murojaati',
    mnemonic: '«min» xalq + «won» so‘rov — xalqning rasmiy so‘rovi.',
    ko_ex: '민원실은 1층에 있어요.', uz_ex: 'Fuqarolar murojaati xonasi 1-qavatda.',
    unit: 'c2-8', level: 3,
  },

  // ── 9과 식당·예약 ────────────────────────────────────────────────────────
  {
    id: 'w26', ko: '예약하다', ro: 'yeyakhada', pos: '동사', uz: 'joy band qilmoq',
    mnemonic: '«ye-yak» — «yozib qo‘yish»: joyingni oldindan yozdirasan.',
    ko_ex: '저녁 7시로 두 명 예약하고 싶어요.', uz_ex: 'Kechki 7 ga ikki kishilik joy band qilmoqchiman.',
    unit: 'c2-9', level: 2,
  },
  {
    id: 'w27', ko: '추천하다', ro: 'chucheonhada', pos: '동사', uz: 'tavsiya qilmoq',
    mnemonic: '«chu» tanlash + «cheon» taklif — tanlab taklif qilish.',
    ko_ex: '여기 맛있는 메뉴를 추천해 주세요.', uz_ex: 'Bu yerning mazali menyusini tavsiya qiling.',
    unit: 'c2-9', level: 2,
  },
  {
    id: 'w28', ko: '포장하다', ro: 'pojanghada', pos: '동사', uz: '(ovqatni) o‘rab bermoq',
    mnemonic: '«po-jang» — «qadoq»: ovqatni qadoqlab berish.',
    ko_ex: '남은 음식은 포장해 주세요.', uz_ex: 'Qolgan ovqatni o‘rab bering.',
    unit: 'c2-9', level: 3,
  },
  {
    id: 'w29', ko: '계산하다', ro: 'gyesanhada', pos: '동사', uz: 'hisob-kitob qilmoq, to‘lamoq',
    mnemonic: '«gye-san» — «hisob»: kassada hisob.',
    ko_ex: '여기요, 계산해 주세요.', uz_ex: 'Bevafo, hisobni qiling.',
    unit: 'c2-9', level: 1,
  },
  {
    id: 'w30', ko: '이웃', ro: 'iut', pos: '명사', uz: 'qo‘shni',
    mnemonic: '«i-ut» — «uy»ning yonidagi odam: i (uy) + ut (yon).',
    ko_ex: '이웃 사람들과 사이가 좋아요.', uz_ex: 'Qo‘shnilar bilan yaxshi munosabatdamiz.',
    unit: 'c2-9', level: 2,
  },

  // ── 10과 위치 ───────────────────────────────────────────────────────────
  {
    id: 'w31', ko: '근처', ro: 'geuncheo', pos: '명사', uz: 'yaqin atrof',
    mnemonic: '«geun» yaqin + «cheo» joy — yaqin joy.',
    ko_ex: '집 근처에 큰 시장이 있어요.', uz_ex: 'Uy yaqinida katta bozor bor.',
    unit: 'c2-10', level: 1,
  },
  {
    id: 'w32', ko: '맞은편', ro: 'majeunpyeon', pos: '명사', uz: 'ro‘parasi',
    mnemonic: '«mat» qarshi + «pyeon» tomon — qarshi tomon.',
    ko_ex: '약국은 은행 맞은편에 있어요.', uz_ex: 'Dorixona bankning ro‘parasida.',
    unit: 'c2-10', level: 2,
  },
  {
    id: 'w33', ko: '건너편', ro: 'geonneopyeon', pos: '명사', uz: 'narigi tomon (ko‘cha bo‘ylab)',
    mnemonic: '«geon-neo» kesib o‘tish — yo‘lning narigi tomoni.',
    ko_ex: '건너편에 버스 정류장이 있어요.', uz_ex: 'Narigi tomonda avtobus bekati bor.',
    unit: 'c2-10', level: 3,
  },
  {
    id: 'w34', ko: '월세', ro: 'wolse', pos: '명사', uz: 'oylik ijara',
    mnemonic: '«wol» oy + «se» ijara haqi — har oy to‘lanadigan pul.',
    ko_ex: '월세가 얼마예요?', uz_ex: 'Oylik ijara qancha?',
    unit: 'c2-10', level: 2,
  },
  {
    id: 'w35', ko: '보증금', ro: 'bojeunggeum', pos: '명사', uz: 'garov puli',
    mnemonic: '«bo-jeung» kafolat + «geum» pul — kafolat puli.',
    ko_ex: '보증금은 나갈 때 돌려받아요.', uz_ex: 'Garov pulini chiqib ketganda qaytarib olasiz.',
    unit: 'c2-10', level: 3,
  },

  // ── 11과 명절·문화 ───────────────────────────────────────────────────────
  {
    id: 'w36', ko: '보름달', ro: 'boreumdal', pos: '명사', uz: 'to‘lin oy',
    mnemonic: '«boreum» to‘liq + «dal» oy — to‘lin oy.',
    ko_ex: '정월 대보름에 보름달을 봐요.', uz_ex: 'Birinchi oyning to‘lin kunida to‘lin oyni ko‘ramiz.',
    unit: 'c2-11', level: 2,
  },
  {
    id: 'w37', ko: '소원을 빌다', ro: 'sowoneul bilda', pos: '구', uz: 'tilak tilamoq',
    mnemonic: '«so-won» tilak + «bil-da» tilamoq — «tilak tilash» so‘zma-so‘z.',
    ko_ex: '달을 보면서 소원을 빌었어요.', uz_ex: 'Oyga qarab tilak tiladim.',
    unit: 'c2-11', level: 2,
  },
  {
    id: 'w38', ko: '전통', ro: 'jeontong', pos: '명사', uz: 'an’ana',
    mnemonic: '«jeon» avvaldan + «tong» davom — avvaldan davom etib kelgan.',
    ko_ex: '한국의 전통 문화를 배우고 있어요.', uz_ex: 'Koreyaning an’anaviy madaniyatini o‘rganyapman.',
    unit: 'c2-11', level: 2,
  },
  {
    id: 'w39', ko: '세배', ro: 'sebae', pos: '명사', uz: 'yangi yil ta’zimi',
    mnemonic: '«se-bae» — «ta’zim»: kattalarga egilib salom berish.',
    ko_ex: '설날에 어른들께 세배를 해요.', uz_ex: 'Sollal kuni kattalarga ta’zim qilamiz.',
    unit: 'c2-11', level: 3,
  },
  {
    id: 'w40', ko: '차례', ro: 'charye', pos: '명사', uz: 'ajdodlarga atalgan marosim',
    mnemonic: '«cha-rye» — «tartib»: avlodlar tartibi bilan o‘tkaziladigan marosim.',
    ko_ex: '추석 아침에 차례를 지내요.', uz_ex: 'Chusok kuni ertalab ajdodlar marosimini o‘tkazamiz.',
    unit: 'c2-11', level: 3,
  },

  // ── 12과 실수·습관 ──────────────────────────────────────────────────────
  {
    id: 'w41', ko: '실수하다', ro: 'silsuhada', pos: '동사', uz: 'xato qilmoq',
    mnemonic: '«sil-su» — «xato»: sil «yo‘qotish», su «qo‘l».',
    ko_ex: '저는 실수를 자주 하는 편이에요.', uz_ex: 'Men tez-tez xato qiladigan odatdaman.',
    unit: 'c2-12', level: 2,
  },
  {
    id: 'w42', ko: '사과하다', ro: 'sagwahada', pos: '동사', uz: 'kechirim so‘ramoq',
    mnemonic: '«sa-gwa» olma — olma bersang, kechirasan (bolalar kabi).',
    ko_ex: '늦어서 친구에게 사과했어요.', uz_ex: 'Kechikkanim uchun do‘stimdan kechirim so‘radim.',
    unit: 'c2-12', level: 1,
  },
  {
    id: 'w43', ko: '조심하다', ro: 'josimhada', pos: '동사', uz: 'ehtiyot bo‘lmoq',
    mnemonic: '«jo-sim» — «ehtiyot»: jo «yordam» + sim «yurak» — yuragingni ehtiyot qil.',
    ko_ex: '길이 미끄러우니까 조심하세요.', uz_ex: 'Yo‘l silliq, ehtiyot bo‘ling.',
    unit: 'c2-12', level: 2,
  },
  {
    id: 'w44', ko: '습관', ro: 'seupgwan', pos: '명사', uz: 'odat',
    mnemonic: '«seup» o‘rganish + «gwan» odat — o‘rganib qolgan odat.',
    ko_ex: '아침에 물을 마시는 습관이 있어요.', uz_ex: 'Ertalab suv ichish odatim bor.',
    unit: 'c2-12', level: 2,
  },
  {
    id: 'w45', ko: '이력서', ro: 'iryeokseo', pos: '명사', uz: 'rezyume',
    mnemonic: '«i-ryeok» tajriba + «seo» yozuv — tajriba yozilgan qog‘oz.',
    ko_ex: '이력서를 가지고 면접을 보러 갔어요.', uz_ex: 'Rezyumeni olib suhbatga bordim.',
    unit: 'c2-12', level: 3,
  },
  {
    id: 'w46', ko: '면접', ro: 'myeonjeop', pos: '명사', uz: 'suhbat (ishga qabul)',
    mnemonic: '«myeon» yuz + «jeop» uchrashuv — yuzma-yuz uchrashuv.',
    ko_ex: '면접 결과는 일주일 뒤에 알려 줘요.', uz_ex: 'Suhbat natijasini bir haftadan keyin aytishadi.',
    unit: 'c2-12', level: 3,
  },
  {
    id: 'w47', ko: '아르바이트', ro: 'areubaiteu', pos: '명사', uz: 'yarim kunlik ish',
    mnemonic: '«areubai-teu» — «arbeit» (nemischa ish): yarim kunlik.',
    ko_ex: '주말에 카페에서 아르바이트를 해요.', uz_ex: 'Dam olish kunlari kafeda yarim kunlik ishlayman.',
    unit: 'c2-12', level: 2,
  },

  // ── 6과 기분 ────────────────────────────────────────────────────────────
  {
    id: 'w48', ko: '행복하다', ro: 'haengbokhada', pos: '형용사', uz: 'baxtli bo‘lmoq',
    mnemonic: '«haeng» harakat + «bok» omad — harakat qilsang, omad keladi.',
    ko_ex: '맛있는 음식을 먹을 때 행복해요.', uz_ex: 'Mazali ovqat yeganda baxtli bo‘laman.',
    unit: 'c2-6', level: 1,
  },
  {
    id: 'w49', ko: '외롭다', ro: 'oeropda', pos: '형용사', uz: 'yolg‘izlik his qilmoq',
    mnemonic: '«oe» tashqi + «rop» — tashqarida yolg‘iz qolgan.',
    ko_ex: '처음 한국에 왔을 때 외로웠어요.', uz_ex: 'Koreyaga birinchi kelganimda yolg‘izlik his qildim.',
    unit: 'c2-6', level: 2,
  },
  {
    id: 'w50', ko: '스트레스', ro: 'seuteureseu', pos: '명사', uz: 'stress',
    mnemonic: '«seu-teu-re-seu» — inglizcha «stress» ning koreycha talaffuzi.',
    ko_ex: '시험 때문에 스트레스를 받아요.', uz_ex: 'Imtihon sababli stress bo‘lyapman.',
    unit: 'c2-6', level: 1,
  },
  {
    id: 'w51', ko: '기분', ro: 'gibun', pos: '명사', uz: 'kayfiyat',
    mnemonic: '«gi-bun» — «kayfiyat»: gi «energiya» + bun «bo‘lak».',
    ko_ex: '오늘 기분이 좋아요.', uz_ex: 'Bugun kayfiyatim yaxshi.',
    unit: 'c2-6', level: 1,
  },

  // ── 3과 쇼핑 ────────────────────────────────────────────────────────────
  {
    id: 'w52', ko: '교환하다', ro: 'gyohwanhada', pos: '동사', uz: 'almashtirmoq',
    mnemonic: '«gyo» o‘zaro + «hwan» almashish — o‘zaro almashtirish.',
    ko_ex: '사이즈가 안 맞아서 교환했어요.', uz_ex: 'O‘lchami to‘g‘ri kelmay almashtirdim.',
    unit: 'c2-3', level: 2,
  },
  {
    id: 'w53', ko: '환불하다', ro: 'hwanbulhada', pos: '동사', uz: 'pulni qaytarmoq',
    mnemonic: '«hwan» qaytarish + «bul» pul (불) — pulni qaytarish.',
    ko_ex: '영수증이 있으면 환불할 수 있어요.', uz_ex: 'Chek bo‘lsa, pulni qaytarib olsa bo‘ladi.',
    unit: 'c2-3', level: 3,
  },
  {
    id: 'w54', ko: '사이즈', ro: 'saijeu', pos: '명사', uz: 'o‘lcham',
    mnemonic: '«sa-i-jeu» — inglizcha «size».',
    ko_ex: '더 큰 사이즈 있어요?', uz_ex: 'Kattaroq o‘lchami bormi?',
    unit: 'c2-3', level: 1,
  },
  {
    id: 'w55', ko: '입어 보다', ro: 'ibeo boda', pos: '구', uz: 'kiyib ko‘rmoq',
    mnemonic: '«입다» kiyish + «보다» ko‘rish — kiyib ko‘rish.',
    ko_ex: '이 옷을 한번 입어 보세요.', uz_ex: 'Bu kiyimni bir kiyib ko‘ring.',
    unit: 'c2-3', level: 2,
  },
  {
    id: 'w56', ko: '영수증', ro: 'yeongsujeung', pos: '명사', uz: 'chek',
    mnemonic: '«yeong-su» qabul qilish + «jeung» qog‘oz — pul olganini tasdiqlovchi qog‘oz.',
    ko_ex: '영수증을 꼭 받아 두세요.', uz_ex: 'Chekni albatta olib qo‘ying.',
    unit: 'c2-3', level: 2,
  },
]

export const WORD_BY_ID: Record<string, Word> = Object.fromEntries(
  WORDS.map((w) => [w.id, w]),
)
