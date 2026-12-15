import type { Passage } from './types'

/**
 * Authentic-style KIIP Level 2→3 passages: real Korean life notices, guides and
 * short personal texts written for this app at the 초급2 / 중급1 grammar level.
 * Nothing here is copied from 견본 or a textbook.
 */
export const PASSAGES: Passage[] = [
  {
    id: 'p1',
    title_ko: '도서관 운영 시간 안내',
    title_uz: 'Kutubxona ish vaqti haqida',
    unit: 'c2-10',
    level: 2,
    source: 'Shahar kutubxonasi e’loni · o‘quv matni',
    sentences: [
      { ko: '안녕하세요? 부산시립도서관입니다.', uz: 'Salom! Busan shahar kutubxonasidanmiz.' },
      { ko: '다음 주 월요일부터 도서관 운영 시간이 바뀝니다.', uz: 'Keyingi hafta dushanbadan boshlab kutubxona ish vaqti o‘zgaradi.' },
      { ko: '평일에는 아침 9시부터 밤 10시까지 문을 엽니다.', uz: 'Ish kunlari ertalab 9 dan kechqurun 10 gacha ochiq.' },
      { ko: '주말에는 저녁 6시에 닫습니다.', uz: 'Dam olish kunlari kechki 6 da yopiladi.', evidence: true },
      { ko: '새로 온 학생들은 학생증을 가지고 1층 안내 데스크에 오세요.', uz: 'Yangi kelgan talabalar talaba guvohnomasi bilan 1-qavatdagi ma’lumot stoliga kelsin.' },
      { ko: '책을 빌리려면 회원 등록이 필요합니다.', uz: 'Kitob olish uchun a’zolikdan o‘tish kerak.', evidence: true },
      { ko: '등록은 무료이고, 한 번에 다섯 권까지 빌릴 수 있습니다.', uz: 'Ro‘yxatdan o‘tish bepul, bir marta besh kitobgacha olsa bo‘ladi.' },
      { ko: '자세한 내용은 홈페이지에서 확인하세요.', uz: 'Batafsil ma’lumotni veb-saytdan ko‘ring.' },
    ],
    questions: [
      {
        q_ko: '도서관은 주말에 몇 시에 닫아요?',
        q_uz: 'Kutubxona dam olish kunlari soat nechada yopiladi?',
        options: ['6시', '9시', '10시', '5시'],
        answer: 0,
      },
      {
        q_ko: '책을 빌리려면 무엇이 필요해요?',
        q_uz: 'Kitob olish uchun nima kerak?',
        options: ['학생증만', '회원 등록', '돈', '선생님 소개서'],
        answer: 1,
      },
    ],
  },
  {
    id: 'p2',
    title_ko: '김치 축제에 오세요',
    title_uz: 'Kimchi festivaliga keling',
    unit: 'c2-11',
    level: 2,
    source: 'Tadbir e’loni · o‘quv matni',
    sentences: [
      { ko: '이번 주말에 부산에서 김치 축제가 열립니다.', uz: 'Bu hafta oxirida Busanda kimchi festivali bo‘ladi.' },
      { ko: '축제에서는 김치를 직접 만들어 볼 수 있습니다.', uz: 'Festivalda kimchini o‘z qo‘lingiz bilan tayyorlab ko‘rishingiz mumkin.' },
      { ko: '만든 김치는 집에 가져갈 수 있습니다.', uz: 'Tayyorlagan kimchingizni uyga olib ketishingiz mumkin.' },
      { ko: '입장료는 무료이지만, 체험을 하려면 미리 신청해야 합니다.', uz: 'Kirish bepul, lekin amaliy mashg‘ulot uchun oldindan ariza berish kerak.', evidence: true },
      { ko: '신청은 금요일까지 홈페이지에서 하면 됩니다.', uz: 'Ariza juma kunigacha veb-sayt orqali topshiriladi.' },
      { ko: '비가 와도 축제는 계속 진행됩니다.', uz: 'Yomg‘ir yog‘sa ham festival davom etadi.', evidence: true },
      { ko: '가족과 함께 오셔서 한국의 맛을 느껴 보세요.', uz: 'Oilangiz bilan kelib, Koreya ta’mini his qilib ko‘ring.' },
    ],
    questions: [
      {
        q_ko: '김치를 만들어 보려면 어떻게 해야 해요?',
        q_uz: 'Kimchi tayyorlab ko‘rish uchun nima qilish kerak?',
        options: ['돈을 내야 한다', '미리 신청해야 한다', '김치를 가져가야 한다', '금요일에 가야 한다'],
        answer: 1,
      },
      {
        q_ko: '비가 오면 축제는 어떻게 돼요?',
        q_uz: 'Yomg‘ir yog‘sa festival qanday bo‘ladi?',
        options: ['취소된다', '다음 주로 바뀐다', '계속 진행된다', '실내에서만 한다'],
        answer: 2,
      },
    ],
  },
  {
    id: 'p3',
    title_ko: '우리 아파트 쓰레기 시간',
    title_uz: 'Bizning uyda axlat vaqti',
    unit: 'c2-2',
    level: 2,
    source: 'Shaxsiy matn · o‘quv matni',
    sentences: [
      { ko: '저는 부산의 작은 아파트에서 살아요.', uz: 'Men Busandagi kichik bir uyda yashayman.' },
      { ko: '우리 아파트에는 쓰레기를 버리는 시간이 정해져 있어요.', uz: 'Bizning uyda axlat tashlash vaqti belgilangan.' },
      { ko: '저녁 8시부터 밤 11시까지만 쓰레기를 내놓을 수 있어요.', uz: 'Faqat kechki 8 dan tungi 11 gacha axlatni chiqarib qo‘yish mumkin.', evidence: true },
      { ko: '처음에는 시간을 몰라서 낮에 버렸어요.', uz: 'Avval vaqtni bilmay kunduzi tashlab qo‘ydim.' },
      { ko: '그때 관리인이 저에게 사과하라고 했어요.', uz: 'Shunda bino mudiri mendan kechirim so‘rashimni aytdi.' },
      { ko: '그 뒤로 저는 휴대폰 알람을 맞춰 두고 시간을 지켜요.', uz: 'Shundan keyin telefonga budilnik qo‘yib, vaqtga rioya qilaman.', evidence: true },
      { ko: '이웃 사람들도 저에게 친절하게 알려 줘서 고마웠어요.', uz: 'Qo‘shnilar ham menga yaxshilik bilan aytganidan minnatdor bo‘ldim.' },
    ],
    questions: [
      {
        q_ko: '이 사람은 왜 휴대폰 알람을 맞춰요?',
        q_uz: 'Bu odam nega telefonga budilnik qo‘yadi?',
        options: ['일찍 일어나려고', '쓰레기 시간을 지키려고', '이웃과 약속이 있어서', '관리인에게 전화하려고'],
        answer: 1,
      },
      {
        q_ko: '쓰레기는 언제 버릴 수 있어요?',
        q_uz: 'Axlatni qachon tashlash mumkin?',
        options: ['아침 8시부터', '낮에 아무 때나', '저녁 8시부터 11시까지', '밤 11시부터'],
        answer: 2,
      },
    ],
  },
  {
    id: 'p4',
    title_ko: '중급1 수업 신청 안내',
    title_uz: 'O‘rta 1-daraja arizasi',
    unit: 'c2-8',
    level: 3,
    source: 'Ijtimoiy integratsiya dasturi e’loni · o‘quv matni',
    sentences: [
      { ko: '사회통합프로그램 중급1 수업을 신청하려고 합니다.', uz: 'Ijtimoiy integratsiya dasturining o‘rta 1-daraja darsiga ariza topshirmoqchiman.' },
      { ko: '수업은 화요일과 목요일 저녁 7시에 시작합니다.', uz: 'Dars seshanba va payshanba kechki 7 da boshlanadi.' },
      { ko: '한 반에 스무 명만 들어갈 수 있습니다.', uz: 'Bir guruhga faqat yigirma kishi sig‘adi.', evidence: true },
      { ko: '신청한 사람이 많으면 시험을 보고 반을 나눕니다.', uz: 'Ariza berganlar ko‘p bo‘lsa, imtihon topshirib guruhlarga bo‘linadi.' },
      { ko: '수업을 세 번 빠지면 다음 단계로 올라갈 수 없습니다.', uz: 'Darsni uch marta qoldirsangiz, keyingi darajaga o‘ta olmaysiz.', evidence: true },
      { ko: '신청서는 주민센터 2층에서 받을 수 있습니다.', uz: 'Ariza shaklini mahalla markazining 2-qavatidan olsa bo‘ladi.' },
      { ko: '모르는 것이 있으면 언제든지 물어보세요.', uz: 'Tushunmagan narsangiz bo‘lsa, istalgan vaqtda so‘rang.' },
    ],
    questions: [
      {
        q_ko: '이 수업에서 조심해야 하는 것은 무엇이에요?',
        q_uz: 'Bu darsda nimaga ehtiyot bo‘lish kerak?',
        options: ['시험을 꼭 봐야 한다', '수업을 세 번 이상 빠지면 안 된다', '돈을 내야 한다', '화요일에만 와야 한다'],
        answer: 1,
      },
      {
        q_ko: '한 반에 몇 명이 들어갈 수 있어요?',
        q_uz: 'Bir guruhga necha kishi sig‘adi?',
        options: ['열 명', '열다섯 명', '스무 명', '서른 명'],
        answer: 2,
      },
    ],
  },
  {
    id: 'p5',
    title_ko: '건강검진 안내문',
    title_uz: 'Tibbiy ko‘rik e’loni',
    unit: 'c2-5',
    level: 3,
    source: 'Ishxona e’loni · o‘quv matni',
    sentences: [
      { ko: '우리 회사에서는 일 년에 한 번 건강검진을 받을 수 있습니다.', uz: 'Kompaniyamizda yiliga bir marta tibbiy ko‘rikdan o‘tish mumkin.' },
      { ko: '검진은 다음 달 5일부터 15일까지입니다.', uz: 'Ko‘rik keyingi oyning 5 dan 15 gacha.' },
      { ko: '검진을 받기 전날 밤 9시부터는 아무것도 먹으면 안 됩니다.', uz: 'Ko‘rikdan oldingi kun kechki 9 dan boshlab hech narsa yemaslik kerak.', evidence: true },
      { ko: '물은 조금 마셔도 괜찮습니다.', uz: 'Biroz suv ichsa bo‘ladi.' },
      { ko: '약을 먹고 있는 사람은 미리 병원에 알려 주세요.', uz: 'Dori ichayotganlar oldindan kasalxonaga aytib qo‘ysin.' },
      { ko: '검진 결과는 2주 뒤에 우편으로 받을 수 있습니다.', uz: 'Ko‘rik natijasi 2 haftadan keyin pochta orqali keladi.', evidence: true },
    ],
    questions: [
      {
        q_ko: '검진 전날 밤 9시부터 무엇을 하면 안 돼요?',
        q_uz: 'Ko‘rikdan oldingi kun kechki 9 dan boshlab nima qilish mumkin emas?',
        options: ['물을 마시는 것', '아무것도 먹는 것', '약을 먹는 것', '잠을 자는 것'],
        answer: 1,
      },
      {
        q_ko: '검진 결과는 어떻게 받아요?',
        q_uz: 'Ko‘rik natijasini qanday olasiz?',
        options: ['전화로', '2주 뒤에 우편으로', '바로 병원에서', '홈페이지에서'],
        answer: 1,
      },
    ],
  },
  {
    id: 'p6',
    title_ko: '설날과 추석 이야기',
    title_uz: 'Sollal va Chusok haqida',
    unit: 'c2-11',
    level: 2,
    source: 'Madaniyat matni · o‘quv matni',
    sentences: [
      { ko: '한국에서 가장 큰 명절은 설날과 추석입니다.', uz: 'Koreyadagi eng katta bayramlar — Sollal va Chusok.', evidence: true },
      { ko: '설날은 음력 1월 1일이고, 보통 2월에 옵니다.', uz: 'Sollal qamariy 1-oyning 1-kuni, odatda fevralda bo‘ladi.' },
      { ko: '설날 아침에는 가족이 모여 차례를 지냅니다.', uz: 'Sollal ertalab oila yig‘ilib, ajdodlar marosimini o‘tkazadi.' },
      { ko: '그리고 어른들께 세배를 하고 세뱃돈을 받습니다.', uz: 'So‘ng kattalarga ta’zim qilib, bayram puli oladi.' },
      { ko: '아침에는 떡국을 먹는데, 나이를 한 살 더 먹는다는 뜻이 있습니다.', uz: 'Ertalab tteokguk yeyishadi — bu yana bir yosh kattalashgan degani.', evidence: true },
      { ko: '요즘에는 여행을 가는 가족도 많아졌습니다.', uz: 'Hozir sayohatga chiqadigan oilalar ham ko‘paydi.' },
    ],
    questions: [
      {
        q_ko: '설날 아침에 먹는 음식은 무엇이에요?',
        q_uz: 'Sollal ertalab nima yeyiladi?',
        options: ['송편', '떡국', '김치', '비빔밥'],
        answer: 1,
      },
      {
        q_ko: '세배는 누구에게 해요?',
        q_uz: 'Ta’zim kimga qilinadi?',
        options: ['친구에게', '어른들에게', '아이들에게', '손님에게'],
        answer: 1,
      },
    ],
  },
]
