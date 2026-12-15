import type { ExamItem } from './types'

/**
 * A full-length 사전평가 style paper, written for this app (never copied):
 * 38 Korean MCQs (어휘 10 · 문법 10 · 읽기 12 · 한국사회 6) at 1.5 pt
 * + 10 한국문화 MCQs at 1 pt + 2 주관식 (쓰기) at 4 pt = 75 points.
 * b is the Rasch difficulty of the item on the θ scale; it drives the 1PL forecast.
 */
export const EXAM: ExamItem[] = [
  // ── 어휘 10 ──────────────────────────────────────────────────────────────
  {
    id: 'e01', section: '어휘', stem_ko: '저는 아침에 일곱 시에 ______ .', options: ['일어나요', '자요', '앉아요', '씻어요'],
    answer: 0, points: 1.5, b: -1.1, explain_uz: '«일어나요» — uyg‘onaman/turaman. «자요» uxlayman, «씻어요» yuvinaman.',
  },
  {
    id: 'e02', section: '어휘', stem_ko: '물건을 사고 ______ 을 꼭 받으세요.', options: ['영수증', '사이즈', '휴지', '세제'],
    answer: 0, points: 1.5, b: 0.0, explain_uz: '«영수증» — chek. Qaytarish yoki almashtirish uchun kerak.',
  },
  {
    id: 'e03', section: '어휘', stem_ko: '쓰레기는 ______ 해서 버려야 해요.', options: ['분리수거', '건강검진', '예방접종', '출석'],
    answer: 0, points: 1.5, b: 0.3, explain_uz: '«분리수거» — chiqindini saralash.',
  },
  {
    id: 'e04', section: '어휘', stem_ko: '친구가 새 집으로 이사해서 ______ 를 했어요.', options: ['집들이', '생일', '세배', '차례'],
    answer: 0, points: 1.5, b: 0.7, explain_uz: '«집들이» — yangi uyga mehmon chaqirish bazmi.',
  },
  {
    id: 'e05', section: '어휘', stem_ko: '배가 아파서 병원에 갔더니 의사 선생님이 ______ 을 써 주셨어요.', options: ['처방전', '영수증', '이력서', '증상'],
    answer: 0, points: 1.5, b: 0.9, explain_uz: '«처방전» — retsept; dorixonada kerak bo‘ladi.',
  },
  {
    id: 'e06', section: '어휘', stem_ko: '약속에 늦어서 친구에게 ______ .', options: ['사과했어요', '추천했어요', '예약했어요', '조심했어요'],
    answer: 0, points: 1.5, b: 0.2, explain_uz: '«사과하다» — kechirim so‘ramoq.',
  },
  {
    id: 'e07', section: '어휘', stem_ko: '도서관에서 책을 빌리려면 ______ 이 필요해요.', options: ['회원 등록', '예방접종', '분리수거', '면접'],
    answer: 0, points: 1.5, b: 0.6, explain_uz: '«회원 등록» — a’zolikdan o‘tish.',
  },
  {
    id: 'e08', section: '어휘', stem_ko: '이 옷은 너무 커서 다른 ______ 로 바꿨어요.', options: ['사이즈', '세제', '슬관', '증상'],
    answer: 0, points: 1.5, b: 0.4, explain_uz: '«사이즈» — o‘lcham.',
  },
  {
    id: 'e09', section: '어휘', stem_ko: '회사 근처에 ______ 가 싼 집을 구했어요.', options: ['월세', '보증금', '관리비', '급여'],
    answer: 0, points: 1.5, b: 1.0, explain_uz: '«월세» — har oy to‘lanadigan ijara haqi.',
  },
  {
    id: 'e10', section: '어휘', stem_ko: '버스를 탈 때 ______ 로 요금을 내요.', options: ['교통카드', '처방전', '영수증', '이력서'],
    answer: 0, points: 1.5, b: 0.1, explain_uz: '«교통카드» — transport kartasi.',
  },

  // ── 문법 10 ──────────────────────────────────────────────────────────────
  {
    id: 'e11', section: '문법', stem_ko: '저는 아침마다 커피 ______ 마셔요.', options: ['를', '가', '에', '은'],
    answer: 0, points: 1.5, b: -0.8, explain_uz: '«커피» unli bilan tugaydi → «-를» (tushum kelishigi).',
  },
  {
    id: 'e12', section: '문법', stem_ko: '친구가 도서관 ______ 공부해요.', options: ['에서', '에', '을', '에게'],
    answer: 0, points: 1.5, b: -0.3, explain_uz: '«-에서» — harakat joyi. «-에» faqat turgan joy yoki manzil uchun.',
  },
  {
    id: 'e13', section: '문법', stem_ko: '어머니 ______ 편지를 드렸어요.', options: ['께', '에게', '한테', '에서'],
    answer: 0, points: 1.5, b: 0.8, explain_uz: 'Onamga — hurmatli kishi uchun «-께»; «-에게/-한테» tengdosh uchun.',
  },
  {
    id: 'e14', section: '문법', stem_ko: '비가 와 ______ 집에 있었어요.', options: ['서', '고', '지만', '으면'],
    answer: 0, points: 1.5, b: 0.2, explain_uz: '«-아서/어서» — sabab: yomg‘ir yog‘di, shuning uchun uyda.',
  },
  {
    id: 'e15', section: '문법', stem_ko: '밥을 먹 ______ 학교에 갔어요.', options: ['고', '아서', '으면', '는데'],
    answer: 0, points: 1.5, b: -0.1, explain_uz: '«-고» — ketma-ketlik: ovqat yedim, keyin bordim.',
  },
  {
    id: 'e16', section: '문법', stem_ko: '내일은 시간 ______ 없어요.', options: ['이', '가', '는', '을'],
    answer: 0, points: 1.5, b: 0.5, explain_uz: '«시간이 없어요» — «있다/없다» bilan «이/가» ishlatiladi.',
  },
  {
    id: 'e17', section: '문법', stem_ko: '선생님 ______ 오셨어요.', options: ['께서', '이', '가', '에게'],
    answer: 0, points: 1.5, b: 0.9, explain_uz: '«-께서» — hurmatli ega; fe’lga «-시-» qo‘shiladi: 오셨어요.',
  },
  {
    id: 'e18', section: '문법', stem_ko: '한국어를 배운 ______ 육 개월 됐어요.', options: ['지', '후', '때', '동안'],
    answer: 0, points: 1.5, b: 1.2, explain_uz: '«-(으)ㄴ 지 … 됐다» — o‘tgan vaqt hisobi: o‘rgana boshlaganimga 6 oy bo‘ldi.',
  },
  {
    id: 'e19', section: '문법', stem_ko: '열심히 공부한 ______ 시험에 합격했어요.', options: ['덕분에', '때문에', '대로', '채로'],
    answer: 0, points: 1.5, b: 1.4, explain_uz: '«-덕분에» — kimningdir yaxshiligi tufayli (ijobiy sabab).',
  },
  {
    id: 'e20', section: '문법', stem_ko: '이 약을 먹 ______ 나아질 거예요.', options: ['으면', '어서', '지만', '는데'],
    answer: 0, points: 1.5, b: 0.6, explain_uz: '«-(으)면» — shart: ichsang, yaxshilanadi.',
  },

  // ── 읽기 12 ──────────────────────────────────────────────────────────────
  {
    id: 'e21', section: '읽기', box_ko: '오늘은 비가 옵니다. 오후에는 바람도 강하게 불겠습니다. 우산을 꼭 가지고 나가세요.',
    stem_ko: '오후의 날씨는 어떻습니까?', options: ['비가 그치고 맑습니다', '바람이 강하게 붑니다', '눈이 많이 옵니다', '더워집니다'],
    answer: 1, points: 1.5, b: -0.5, explain_uz: '«바람도 강하게 불겠습니다» — kechqurun kuchli shamol bo‘ladi.',
  },
  {
    id: 'e22', section: '읽기', box_ko: '오늘은 비가 옵니다. 오후에는 바람도 강하게 불겠습니다. 우산을 꼭 가지고 나가세요.',
    stem_ko: '무엇을 가지고 나가야 합니까?', options: ['우산', '모자', '가방', '물'],
    answer: 0, points: 1.5, b: -0.9, explain_uz: '«우산을 꼭 가지고 나가세요» — soyabonni albatta oling.',
  },
  {
    id: 'e23', section: '읽기', box_ko: '도서관은 오전 9시에 문을 엽니다. 점심시간(12시~1시)에는 책을 빌릴 수 없습니다.',
    stem_ko: '점심시간에 할 수 없는 일은 무엇입니까?', options: ['책을 읽는 것', '책을 빌리는 것', '공부하는 것', '앉아 있는 것'],
    answer: 1, points: 1.5, b: 0.1, explain_uz: '«책을 빌릴 수 없습니다» — tushlikda kitob olib bo‘lmaydi.',
  },
  {
    id: 'e24', section: '읽기', box_ko: '도서관은 오전 9시에 문을 엽니다. 점심시간(12시~1시)에는 책을 빌릴 수 없습니다.',
    stem_ko: '도서관은 몇 시에 문을 엽니까?', options: ['8시', '9시', '10시', '12시'],
    answer: 1, points: 1.5, b: -0.7, explain_uz: '«오전 9시에 문을 엽니다» — ertalab 9 da ochiladi.',
  },
  {
    id: 'e25', section: '읽기', box_ko: '저는 한국에 온 지 1년이 됐습니다. 처음에는 김치가 너무 매워서 못 먹었지만, 지금은 매일 먹습니다.',
    stem_ko: '처음에 김치를 못 먹은 이유는 무엇입니까?', options: ['너무 매워서', '너무 비싸서', '맛이 없어서', '몸에 안 좋아서'],
    answer: 0, points: 1.5, b: 0.3, explain_uz: '«너무 매워서» — juda achchiq bo‘lgani uchun.',
  },
  {
    id: 'e26', section: '읽기', box_ko: '저는 한국에 온 지 1년이 됐습니다. 처음에는 김치가 너무 매워서 못 먹었지만, 지금은 매일 먹습니다.',
    stem_ko: '이 사람은 지금 김치를 어떻게 먹습니까?', options: ['전혀 안 먹습니다', '가끔 먹습니다', '매일 먹습니다', '회사에서만 먹습니다'],
    answer: 2, points: 1.5, b: 0.0, explain_uz: '«지금은 매일 먹습니다» — endi har kuni yeydi.',
  },
  {
    id: 'e27', section: '읽기', box_ko: '이번 주말에 반 친구들과 등산을 갑니다. 아침 8시에 학교 앞에서 만나기로 했습니다. 늦지 마세요.',
    stem_ko: '언제, 어디에서 만납니까?', options: ['토요일 저녁, 학교 안', '아침 8시, 학교 앞', '아침 7시, 산 입구', '점심때, 집 앞'],
    answer: 1, points: 1.5, b: 0.4, explain_uz: '«아침 8시에 학교 앞에서 만나기로 했습니다» — ertalab 8 da maktab oldida.',
  },
  {
    id: 'e28', section: '읽기', box_ko: '이번 주말에 반 친구들과 등산을 갑니다. 아침 8시에 학교 앞에서 만나기로 했습니다. 늦지 마세요.',
    stem_ko: '이 글을 쓴 목적은 무엇입니까?', options: ['등산을 소개하려고', '약속 시간을 알려 주려고', '날씨를 알려 주려고', '친구를 소개하려고'],
    answer: 1, points: 1.5, b: 0.8, explain_uz: 'Maqsad — uchrashuv vaqtini eslatish («늦지 마세요»).',
  },
  {
    id: 'e29', section: '읽기', box_ko: '우리 집에서는 음식물 쓰레기를 봉투에 따로 담아 버립니다. 봉투는 마트에서 삽니다.',
    stem_ko: '음식물 쓰레기 봉투는 어디에서 삽니까?', options: ['은행', '마트', '도서관', '약국'],
    answer: 1, points: 1.5, b: -0.4, explain_uz: '«봉투는 마트에서 삽니다» — qop marketdan olinadi.',
  },
  {
    id: 'e30', section: '읽기', box_ko: '우리 집에서는 음식물 쓰레기를 봉투에 따로 담아 버립니다. 봉투는 마트에서 삽니다.',
    stem_ko: '음식물 쓰레기를 어떻게 버립니까?', options: ['그냥 버립니다', '봉투에 따로 담아 버립니다', '태웁니다', '이웃에게 줍니다'],
    answer: 1, points: 1.5, b: -0.2, explain_uz: '«따로 담아 버립니다» — alohida qopga solib tashlanadi.',
  },
  {
    id: 'e31', section: '읽기', box_ko: '영수증이 있으면 일주일 안에 환불하거나 교환할 수 있습니다. 단, 세일 상품은 교환만 됩니다.',
    stem_ko: '세일 상품은 어떻게 할 수 있습니까?', options: ['환불만 됩니다', '교환만 됩니다', '아무것도 안 됩니다', '일주일 뒤에 됩니다'],
    answer: 1, points: 1.5, b: 1.1, explain_uz: '«세일 상품은 교환만 됩니다» — chegirmali tovar faqat almashtiriladi.',
  },
  {
    id: 'e32', section: '읽기', box_ko: '영수증이 있으면 일주일 안에 환불하거나 교환할 수 있습니다. 단, 세일 상품은 교환만 됩니다.',
    stem_ko: '환불하려면 무엇이 필요합니까?', options: ['영수증', '교환권', '학생증', '현금'],
    answer: 0, points: 1.5, b: 0.2, explain_uz: '«영수증이 있으면» — chek bo‘lishi shart.',
  },

  // ── 한국사회 6 ───────────────────────────────────────────────────────────
  {
    id: 'e33', section: '한국사회', stem_ko: '이사를 하면 새 주소지의 주민센터에 ______ 를 해야 합니다.', options: ['전입신고', '출생신고', '혼인신고', '사업자등록'],
    answer: 0, points: 1.5, b: 0.5, explain_uz: 'Uyga ko‘chganda yangi manzilda «전입신고» (manzil ro‘yxati) qilinadi.',
  },
  {
    id: 'e34', section: '한국사회', stem_ko: '병원에서 의료비를 적게 내려면 ______ 이 있어야 합니다.', options: ['건강보험', '자동차보험', '여행자보험', '화재보험'],
    answer: 0, points: 1.5, b: 0.4, explain_uz: '«건강보험» — tibbiy sug‘urta; bo‘lsa, davolanish arzon.',
  },
  {
    id: 'e35', section: '한국사회', stem_ko: '직장인이 가입하는 4대 사회보험에 속하지 않는 것은?', options: ['국민연금', '고용보험', '산재보험', '민간의료보험'],
    answer: 3, points: 1.5, b: 1.3, explain_uz: '4대 보험: 국민연금 · 건강보험 · 고용보험 · 산재보험. «민간의료보험» shaxsiy tanlov.',
  },
  {
    id: 'e36', section: '한국사회', stem_ko: '지하철에서 어르신을 위해 비워 두는 자리를 ______ 이라고 합니다.', options: ['노약자석', '일반석', '자유석', '입석'],
    answer: 0, points: 1.5, b: 0.0, explain_uz: '«노약자석» — qariyalar va nogironlar uchun joy.',
  },
  {
    id: 'e37', section: '한국사회', stem_ko: '음력 1월 1일의 명절 이름은 무엇입니까?', options: ['설날', '추석', '신정', '단오'],
    answer: 0, points: 1.5, b: -0.3, explain_uz: 'Qamariy 1-oy 1-kuni — «설날» (Sollal). 추석 — qamariy 8-oy 15-kuni.',
  },
  {
    id: 'e38', section: '한국사회', stem_ko: '종이, 플라스틱, 캔을 따로 버리는 것을 ______ 이라고 합니다.', options: ['분리배출', '재활용', '음식물 쓰레기', '대형 폐기물'],
    answer: 0, points: 1.5, b: 0.7, explain_uz: '«분리배출» — turlari bo‘yicha ajratib tashlash.',
  },

  // ── 한국문화 10 ──────────────────────────────────────────────────────────
  {
    id: 'e39', section: '한국문화', stem_ko: '제헌절에 대한 설명으로 맞는 것은?', options: ['국경일이지만 공휴일은 아니다', '공휴일이라서 회사에 쉰다', '8월 15일이다', '외국인만 쉬는 날이다'],
    answer: 0, points: 1, b: 1.0, explain_uz: '제헌절 (17-iyul) — 국경일, lekin 2008-yildan beri 공휴일 emas.',
  },
  {
    id: 'e40', section: '한국문화', stem_ko: '설날에 하는 일이 아닌 것은?', options: ['세배하기', '떡국 먹기', '차례 지내기', '송편 만들기'],
    answer: 3, points: 1, b: 0.3, explain_uz: '송편 — 추석 taomi. Sollalda tteokguk yeyiladi.',
  },
  {
    id: 'e41', section: '한국문화', stem_ko: '긴급 전화번호 연결이 맞는 것은?', options: ['119 — 소방·구급', '119 — 경찰', '112 — 소방·구급', '112 — 전기 고장'],
    answer: 0, points: 1, b: 0.2, explain_uz: '119 — yong‘in/tez yordam, 112 — politsiya.',
  },
  {
    id: 'e42', section: '한국문화', stem_ko: '한글을 만든 사람은 누구입니까?', options: ['세종대왕', '이순신 장군', '유관순', '정약용'],
    answer: 0, points: 1, b: -0.5, explain_uz: 'Hangul — Buyuk Qirol Sejong (1443-yilda yaratilgan).',
  },
  {
    id: 'e43', section: '한국문화', stem_ko: '한국의 국가 번호는 무엇입니까?', options: ['+82', '+81', '+86', '+998'],
    answer: 0, points: 1, b: 0.1, explain_uz: '+82 — Koreya; +998 — O‘zbekiston.',
  },
  {
    id: 'e44', section: '한국문화', stem_ko: '추석에 먹는 음식은 무엇입니까?', options: ['송편', '떡국', '팥죽', '김밥'],
    answer: 0, points: 1, b: -0.3, explain_uz: '«송편» — Chusok taomi.',
  },
  {
    id: 'e45', section: '한국문화', stem_ko: '한국 집 안에서 지켜야 할 예절로 맞는 것은?', options: ['신발을 벗고 들어간다', '신발을 신고 들어간다', '모자를 쓰고 들어간다', '문을 열어 둔다'],
    answer: 0, points: 1, b: -0.6, explain_uz: 'Uyga kirishda oyoq kiyim yechiladi.',
  },
  {
    id: 'e46', section: '한국문화', stem_ko: '광복절은 언제입니까?', options: ['8월 15일', '3월 1일', '6월 6일', '10월 3일'],
    answer: 0, points: 1, b: 0.0, explain_uz: '15-avgust — ozodlik kuni. 3-mart — 3·1절, 10-mart 3 — 개천절.',
  },
  {
    id: 'e47', section: '한국문화', stem_ko: '2023년부터 한국에서 공식적으로 사용하는 나이는?', options: ['만 나이', '한국식 나이', '연 나이', '태어난 해 기준'],
    answer: 0, points: 1, b: 0.8, explain_uz: '2023-yildan «만 나이» rasmiy hisoblanadi.',
  },
  {
    id: 'e48', section: '한국문화', stem_ko: '윗사람에게 술을 따를 때의 예절로 맞는 것은?', options: ['두 손을 사용한다', '한 손으로 따른다', '잔을 바닥에 놓는다', '왼손으로만 따른다'],
    answer: 0, points: 1, b: 0.5, explain_uz: 'Ikki qo‘l (o‘ng qo‘l + chap qo‘l bilakni ushlab) — odob.',
  },

  // ── 쓰기 2 (주관식) ───────────────────────────────────────────────────────
  {
    id: 'e49', section: '쓰기', stem_ko: '가: 어디에서 살아요?  나: 학교 ______ 아파트에서 살아요. 걸어서 10분쯤 ______ .',
    blanks: [['근처에', '옆에', '앞에'], ['걸려요', '걸립니다']], points: 4, b: 0.6,
    explain_uz: '«근처에» (yaqinida) + «걸려요» (vaqt oladi): «걸어서 10분쯤 걸려요».',
  },
  {
    id: 'e50', section: '쓰기', stem_ko: '가: 왜 한국어를 공부해요?  나: 회사에서 한국 사람들과 ______ 싶어서 공부해요. 열심히 ______ .',
    blanks: [['이야기하고', '일하고', '대화하고'], ['공부할 거예요', '공부합니다', '노력할게요']], points: 4, b: 1.1,
    explain_uz: '«-(고) 싶어서» — xohlaganim uchun; «-(으)ㄹ 거예요» — kelajak reja.',
  },
]

export const EXAM_TOTAL = EXAM.reduce((s, i) => s + i.points, 0) // 75
