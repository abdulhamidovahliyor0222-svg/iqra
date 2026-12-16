/**
 * Korean dialogue roleplay — four everyday scenes at 초급2 / 중급1 level.
 * Every Korean line, every Uzbek gloss and every piece of feedback was written
 * for this app; nothing comes from a textbook, a paid item bank or another app.
 *
 * A scenario is a chain of turns: the partner says something, the learner picks
 * one of the authored replies (or types their own), and the next turn follows.
 * The author-written `why_uz` makes the feedback real even with no network; the
 * Worker's AI Ustoz adds a correction and a more natural phrasing when online.
 */

export interface DialogueReply {
  ko: string
  uz: string
  /** good = what a Korean would say here; ok = understandable but plain; awkward = fixable */
  tone: 'good' | 'ok' | 'awkward'
  why_uz: string
}

export interface DialogueTurn {
  partner_ko: string
  partner_uz: string
  replies: DialogueReply[]
  /** keywords that make a free-typed Korean reply acceptable */
  expect: string[]
}

export interface DialogueScenario {
  id: string
  title_ko: string
  title_uz: string
  place_ko: string
  place_uz: string
  level_uz: string
  /** the first bubble the partner sends */
  starter_ko: string
  starter_uz: string
  turns: DialogueTurn[]
  /** the last bubble, after the learner's final reply */
  close_ko: string
  close_uz: string
  key_phrase_ko: string
  key_phrase_uz: string
}

export const DIALOGUES: DialogueScenario[] = [
  {
    id: 'd-restaurant',
    title_ko: '식당 전화 예약',
    title_uz: 'Restoranni telefon bilan band qilish',
    place_ko: '한강식당',
    place_uz: 'Hangang restorani · telefon',
    level_uz: '초급2 · 전화 예약',
    starter_ko: '안녕하세요, 한강식당입니다.',
    starter_uz: 'Assalomu alaykum, Hangang restorani.',
    turns: [
      {
        partner_ko: '네, 전화 주셔서 감사합니다. 무엇을 도와드릴까요?',
        partner_uz: 'Qo‘ng‘iroq uchun rahmat. Nima bilan yordam beray?',
        replies: [
          {
            ko: '안녕하세요. 오늘 저녁 일곱 시에 두 명 예약하고 싶습니다.',
            uz: 'Assalomu alaykum. Bugun kechqurun soat yettida ikki kishiga joy band qilmoqchiman.',
            tone: 'good',
            why_uz: '«-에 몇 명 예약하고 싶습니다» — telefon orqali band qilishning eng tabiiy shakli.',
          },
          {
            ko: '여보세요. 밥 먹고 싶어요.',
            uz: 'Alo. Ovqat yegim kelyapti.',
            tone: 'awkward',
            why_uz: 'Do‘stga aytadigan ohang. Restoranga vaqtni va odam sonini ayting: «일곱 시에 두 명 예약하고 싶습니다».',
          },
          {
            ko: '오늘 저녁에 자리 있어요?',
            uz: 'Bugun kechqurun joy bormi?',
            tone: 'ok',
            why_uz: 'Tushunarli, lekin vaqt va odam soni yo‘q — band qilish uchun ikkisi ham kerak.',
          },
        ],
        expect: ['예약', '자리', '명', '시'],
      },
      {
        partner_ko: '네, 일곱 시에 두 분이면 가능합니다. 성함과 연락처를 말씀해 주세요.',
        partner_uz: 'Ha, yettida ikki kishiga joy bor. Ismingiz va telefon raqamingizni ayting.',
        replies: [
          {
            ko: '알리라고 합니다. 전화번호는 010-1234-5678입니다.',
            uz: 'Ismim Ali. Telefon raqamim 010-1234-5678.',
            tone: 'good',
            why_uz: '«-라고 합니다» telefon orqali o‘zini tanishtirishning odatiy shakli.',
          },
          {
            ko: '제 이름은 알리입니다. 연락처는 010-1234-5678입니다.',
            uz: 'Mening ismim Ali. Aloqa raqamim 010-1234-5678.',
            tone: 'good',
            why_uz: 'To‘g‘ri va xushmuomala; «-라고 합니다» biroz tabiiyroq eshitiladi.',
          },
          {
            ko: '알리, 010-1234-5678.',
            uz: 'Ali, 010-1234-5678.',
            tone: 'ok',
            why_uz: 'Ma’lumot yetarli, lekin fe’lsiz. «알리라고 합니다» deb aytsangiz muloyimroq.',
          },
        ],
        expect: ['알리', '010', '이름', '번호'],
      },
      {
        partner_ko: '네, 알리 고객님. 창가 자리로 준비하겠습니다. 주차가 필요하세요?',
        partner_uz: 'Xo‘p, Ali janob. Deraza yonidagi joyni tayyorlaymiz. Mashina to‘xtash joyi kerakmi?',
        replies: [
          {
            ko: '아니요, 괜찮습니다. 지하철로 갈게요.',
            uz: 'Yo‘q, kerak emas. Metroda boraman.',
            tone: 'good',
            why_uz: '«-로 갈게요» — transportni aytishning qisqa va tabiiy yo‘li.',
          },
          {
            ko: '네, 차를 가져갈 거예요.',
            uz: 'Ha, mashinada boraman.',
            tone: 'good',
            why_uz: '«-을/를 가져가다» — mashinada kelishni aytish uchun to‘g‘ri.',
          },
        ],
        expect: ['주차', '지하철', '차', '아니요', '네'],
      },
    ],
    close_ko: '네, 알겠습니다. 오늘 저녁 일곱 시에 뵙겠습니다. 감사합니다.',
    close_uz: 'Xo‘p, tushundim. Bugun kechqurun soat yettida ko‘rishamiz. Rahmat.',
    key_phrase_ko: '일곱 시에 두 명 예약하고 싶습니다.',
    key_phrase_uz: 'Soat yettida ikki kishiga joy band qilmoqchiman.',
  },
  {
    id: 'd-room',
    title_ko: '부동산에서 집 보기',
    title_uz: 'Ko‘chmas mulk idorasida uy ko‘rish',
    place_ko: '동네 부동산',
    place_uz: 'Mahalladagi ko‘chmas mulk idorasi',
    level_uz: '중급1 · 집 구하기',
    starter_ko: '어서 오세요. 어떤 집을 찾으세요?',
    starter_uz: 'Xush kelibsiz. Qanday uy qidiryapsiz?',
    turns: [
      {
        partner_ko: '학교 근처라면 역 근처가 좋습니다. 예산은 어느 정도입니까?',
        partner_uz: 'Universitet yaqinida bo‘lsa, bekat atrofi yaxshi. Byudjetingiz qancha?',
        replies: [
          {
            ko: '학교에서 걸어서 갈 수 있는 원룸을 보고 싶습니다. 월세는 50만 원까지 생각하고 있습니다.',
            uz: 'Universitetdan piyoda boradigan bir xonali uyni ko‘rmoqchiman. Ijara 500 ming vongacha.',
            tone: 'good',
            why_uz: '«-을/를 보고 싶습니다» + aniq byudjet — 부동산에서 가장 자연스러운 요청.',
          },
          {
            ko: '집을 하나 주세요.',
            uz: 'Menga bitta uy bering.',
            tone: 'awkward',
            why_uz: '«주세요» buyurtma bo‘lib eshitiladi. «보고 싶습니다» deb ayting va shartni qo‘shing.',
          },
        ],
        expect: ['원룸', '보고', '월세', '보증금', '만 원'],
      },
      {
        partner_ko: '마침 보증금 500만 원, 월세 45만 원인 원룸이 있습니다. 지금 보러 가실 수 있습니까?',
        partner_uz: 'Ayni paytda garov 5 million von, ijara 450 ming von bo‘lgan bir xonali uy bor. Hozir borib ko‘rasizmi?',
        replies: [
          {
            ko: '네, 좋습니다. 관리비는 따로 내야 합니까?',
            uz: 'Ha, yaxshi. Kommunal to‘lovni alohida to‘laymanmi?',
            tone: 'good',
            why_uz: '«따로 내다» — 관리비ni ijaradan ajratib so‘rashning tabiiy shakli.',
          },
          {
            ko: '보증금이 조금 부담됩니다. 더 낮은 집도 있습니까?',
            uz: 'Garov biroz og‘ir. Undan pastroq uy ham bormi?',
            tone: 'good',
            why_uz: '«부담되다» — narxni muloyim aytish; keyin muqobil so‘rash odobli.',
          },
        ],
        expect: ['관리비', '보증금', '낮', '있습니까', '네'],
      },
      {
        partner_ko: '관리비는 5만 원이고 인터넷이 포함되어 있습니다. 지하철역에서 걸어서 5분 거리입니다.',
        partner_uz: 'Kommunal 50 ming von, internet narxga kiradi. Metro bekatidan piyoda 5 daqiqa.',
        replies: [
          {
            ko: '계약할 때 필요한 서류가 무엇입니까?',
            uz: 'Shartnoma uchun qanday hujjatlar kerak?',
            tone: 'good',
            why_uz: '«계약하다» + «필요한 서류» — shartnoma oldidan eng muhim savol.',
          },
          {
            ko: '방은 몇 층입니까? 엘리베이터가 있습니까?',
            uz: 'Xona nechanchi qavatda? Lift bormi?',
            tone: 'good',
            why_uz: 'Aniq tafsilot so‘rash — uy ko‘rishda tabiiy.',
          },
        ],
        expect: ['서류', '계약', '층', '엘리베이터'],
      },
      {
        partner_ko: '외국인등록증과 통장 사본이 필요합니다. 다음 주에 다시 오실 수 있습니까?',
        partner_uz: 'Chet ellik ro‘yxatdan o‘tish guvohnomasi va bank hisob raqami nusxasi kerak. Kelasi hafta yana kela olasizmi?',
        replies: [
          {
            ko: '네, 수요일 오후에 다시 오겠습니다.',
            uz: 'Ha, chorshanba kuni tushdan keyin yana kelaman.',
            tone: 'good',
            why_uz: '«-에 다시 오겠습니다» — vaqtni aniq aytish imtihonda ham, hayotda ham qadrlanadi.',
          },
          {
            ko: '서류를 준비해서 수요일에 오겠습니다.',
            uz: 'Hujjatlarni tayyorlab, chorshanba kuni kelaman.',
            tone: 'good',
            why_uz: '«-아/어서» bilan ikki harakatni bog‘ladingiz — tabiiy va ravon.',
          },
        ],
        expect: ['수요일', '네', '오겠습니다', '준비'],
      },
    ],
    close_ko: '네, 그때 뵙겠습니다. 연락처를 남겨 주세요.',
    close_uz: 'Xo‘p, o‘shanda ko‘rishamiz. Telefon raqamingizni qoldiring.',
    key_phrase_ko: '학교에서 걸어서 갈 수 있는 원룸을 보고 싶습니다.',
    key_phrase_uz: 'Universitetdan piyoda boradigan bir xonali uyni ko‘rmoqchiman.',
  },
  {
    id: 'd-clinic',
    title_ko: '병원 접수',
    title_uz: 'Kasalxonada qabulga yozilish',
    place_ko: '동네 의원 접수처',
    place_uz: 'Mahalla poliklinikasi qabulxonasi',
    level_uz: '초급2 · 몸이 아플 때',
    starter_ko: '안녕하세요. 어디가 불편하셔서 오셨습니까?',
    starter_uz: 'Assalomu alaykum. Qayeringiz bezovta qilib keldi?',
    turns: [
      {
        partner_ko: '그럼 언제부터 아프셨습니까?',
        partner_uz: 'Qachondan beri og‘riyapti?',
        replies: [
          {
            ko: '어제부터 목이 아프고 열이 납니다.',
            uz: 'Kechadan beri tomog‘im og‘riydi va isitmam bor.',
            tone: 'good',
            why_uz: '«-부터» boshlanish vaqtini, «-고» ikki belgini bog‘laydi.',
          },
          {
            ko: '몸이 아파요.',
            uz: 'Yaxshi emasman.',
            tone: 'awkward',
            why_uz: 'Juda umumiy. Shifokorga qayeri og‘rig‘ini va qachondan boshlanganini ayting.',
          },
        ],
        expect: ['어제', '목', '열', '아프', '기침'],
      },
      {
        partner_ko: '열은 몇 도였습니까? 약은 드셨습니까?',
        partner_uz: 'Isitmangiz necha daraja edi? Dori ichdingizmi?',
        replies: [
          {
            ko: '38도였고, 약은 아직 먹지 않았습니다.',
            uz: '38 daraja edi, dori hali ichmadim.',
            tone: 'good',
            why_uz: '«-았/었고» o‘tgan zamonni bog‘laydi; «아직» — hali degani.',
          },
          {
            ko: '열은 없었지만 기침이 심합니다.',
            uz: 'Isitma yo‘q edi, lekin yo‘tal og‘ir.',
            tone: 'good',
            why_uz: '«-지만» bilan qarama-qarshi belgini ayting — shifokor uchun foydali.',
          },
        ],
        expect: ['도', '약', '먹', '열', '기침'],
      },
      {
        partner_ko: '알겠습니다. 진료비는 만 원이고, 30분쯤 기다리셔야 합니다.',
        partner_uz: 'Tushundim. Qabul narxi 10 ming von, 30 daqiqacha kutishingiz kerak.',
        replies: [
          {
            ko: '건강보험이 적용됩니까?',
            uz: 'Sog‘liq sug‘urtasi qo‘llanadimi?',
            tone: 'good',
            why_uz: '«적용되다» — sug‘urta haqida so‘rashning rasmiy va aniq shakli.',
          },
          {
            ko: '카드로 계산할 수 있습니까?',
            uz: 'Karta bilan to‘lasam bo‘ladimi?',
            tone: 'good',
            why_uz: '«-로 계산하다» — to‘lov usulini so‘rashning tabiiy shakli.',
          },
        ],
        expect: ['보험', '카드', '계산', '적용'],
      },
      {
        partner_ko: '네, 외국인등록증이 있으면 보험이 적용됩니다. 잠시 앉아서 기다려 주세요.',
        partner_uz: 'Ha, chet ellik guvohnomasi bo‘lsa sug‘urta qo‘llanadi. Bir oz o‘tirib kuting.',
        replies: [
          {
            ko: '네, 감사합니다. 접수증은 어디에서 받습니까?',
            uz: 'Ha, rahmat. Qabul qog‘ozini qayerdan olaman?',
            tone: 'good',
            why_uz: '«어디에서 받습니까» — keyingi qadamni so‘rash, juda foydali odat.',
          },
        ],
        expect: ['접수', '감사', '어디', '네'],
      },
    ],
    close_ko: '접수증은 저쪽 창구에서 받으시면 됩니다. 3번 진료실로 들어오세요.',
    close_uz: 'Qabul qog‘ozini u yerdagi oynadan olasiz. 3-qabul xonasiga kiring.',
    key_phrase_ko: '어제부터 목이 아프고 열이 납니다.',
    key_phrase_uz: 'Kechadan beri tomog‘im og‘riydi va isitmam bor.',
  },
  {
    id: 'd-lunch',
    title_ko: '회사 점심',
    title_uz: 'Ishxonada tushlik',
    place_ko: '사무실 · 점심시간',
    place_uz: 'Ofis · tushlik vaqti',
    level_uz: '중급1 · 동료와 대화',
    starter_ko: '알리 씨, 점심 같이 먹을래요? 근처에 새로 생긴 국수집이 있어요.',
    starter_uz: 'Ali, tushlikni birga yeymizmi? Yaqinda yangi ochilgan noodle oshxonasi bor.',
    turns: [
      {
        partner_ko: '그 집은 그렇게 맵지 않아요. 열두 시에 로비에서 만날까요?',
        partner_uz: 'U joy unchalik achchiq emas. Soat o‘n ikkida lobbida uchrashamizmi?',
        replies: [
          {
            ko: '좋아요. 저는 매운 음식을 잘 못 먹어서 걱정했어요.',
            uz: 'Yaxshi. Achchiq ovqatni yaxshi yeya olmayman, shuning uchun xavotirda edim.',
            tone: 'good',
            why_uz: '«-아/어서» sababni bildiradi — o‘tgan zamondagi his bilan chiroyli bog‘landi.',
          },
          {
            ko: '네, 열두 시에 로비에서 봬요. 팀장님께도 말씀드릴까요?',
            uz: 'Ha, o‘n ikkida lobbida ko‘rishamiz. Bo‘lim boshlig‘iga ham aytaymi?',
            tone: 'good',
            why_uz: '«말씀드리다» — kattaga aytishning hurmatli shakli. Ishxonada muhim odat.',
          },
        ],
        expect: ['열두', '로비', '네', '좋아요'],
      },
      {
        partner_ko: '팀장님은 오늘 외근이세요. 우리끼리 가요.',
        partner_uz: 'Bo‘lim boshlig‘i bugun safarda. O‘zimiz boramiz.',
        replies: [
          {
            ko: '그럼 제가 먼저 가서 자리를 잡고 있을게요.',
            uz: 'Unda men oldin borib joy band qilib turaman.',
            tone: 'good',
            why_uz: '«-아/어서» + «-고 있을게요» — kim nima qilishini aniq aytish.',
          },
          {
            ko: '네, 알겠습니다. 몇 명이 가요?',
            uz: 'Xo‘p, tushundim. Necha kishi boramiz?',
            tone: 'ok',
            why_uz: 'To‘g‘ri, lekin tashabbus ko‘rsatmadingiz. «제가 자리를 잡을게요» deb qo‘shing.',
          },
        ],
        expect: ['자리', '먼저', '몇 명', '알겠'],
      },
      {
        partner_ko: '고마워요. 요즘 회사 생활은 어때요? 많이 익숙해졌어요?',
        partner_uz: 'Rahmat. Bu kunlari ish hayoti qanday? Ancha ko‘nikdingizmi?',
        replies: [
          {
            ko: '처음에는 회의 말이 빨라서 힘들었는데, 요즘은 많이 들려요.',
            uz: 'Avval yig‘ilishlarda gap tez bo‘lib qiyin edi, endi ko‘p eshitaman.',
            tone: 'good',
            why_uz: '«-는데» — o‘tmish bilan hozirni yumshoq qiyoslaydi. 중급1 ning asosiy nuqtasi.',
          },
          {
            ko: '아직 서툴지만 동료들이 잘 도와줘서 괜찮아요.',
            uz: 'Hali bemalol emasman, lekin hamkasblar yaxshi yordam beradi, shuning uchun yaxshi.',
            tone: 'good',
            why_uz: '«-지만» + «-아/어서» — qiyinchilik va sababni bir gapda berdingiz.',
          },
        ],
        expect: ['힘들', '익숙', '회의', '동료', '요즘'],
      },
    ],
    close_ko: '그거 다행이네요. 자, 이제 내려가요.',
    close_uz: 'Bu yaxshi ekan. Xo‘p, endi pastga tushamiz.',
    key_phrase_ko: '처음에는 회의 말이 빨라서 힘들었는데, 요즘은 많이 들려요.',
    key_phrase_uz: 'Avval yig‘ilishlarda gap tez bo‘lib qiyin edi, endi ko‘p eshitaman.',
  },
]

export const dialogueOf = (id: string): DialogueScenario =>
  DIALOGUES.find((d) => d.id === id) ?? DIALOGUES[0]
