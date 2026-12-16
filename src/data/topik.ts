import type { ExamItem } from './types'

/**
 * The v7 tracks: KIIP stays the deep 100-point paper, and beside it live TOPIK I, TOPIK II and a
 * general daily-Korean track. Every Korean line and every Uzbek explanation was written for this app;
 * nothing is copied from a past paper or a paid item bank.
 *
 * Listening items carry what the speaker says in `stem_ko`; the drill reads it aloud with the app's
 * Korean TTS and hides the script until the learner asks for it, so it is a real listening task and
 * not a reading one in disguise.
 */

export type TrackId = 'kiip' | 'topik1' | 'topik2' | 'general'

export interface Track {
  id: TrackId
  /** shown in the segmented control */
  short: string
  name: string
  ko: string
  blurb_uz: string
  level: string
  minutes: number
  /** what a finished mock earns, for the certificate */
  certificate: { examType: string; title: string }
  /** the honest note under the intro card */
  note_uz: string
}

export const TRACKS: Track[] = [
  {
    id: 'kiip',
    short: 'KIIP',
    name: 'KIIP',
    ko: '사회통합프로그램',
    blurb_uz: '100 ballik to‘liq imtihon: yozma 75 + og‘zaki 25, ikki variant.',
    level: '초급2 → 중급1',
    minutes: 70,
    certificate: { examType: 'KIIP', title: 'KIIP 100 ballik sinov' },
    note_uz: 'KIIP — Koreya Adliya vazirligining integratsiya dasturi. Bu mustaqil mashq savoli.',
  },
  {
    id: 'topik1',
    short: 'TOPIK I',
    name: 'TOPIK I',
    ko: '한국어능력시험 I',
    blurb_uz: '1–2급: kundalik suhbat, asosiy grammatika, qisqa matnlar. 20 savol · 40 daqiqa.',
    level: '1급 → 2급',
    minutes: 40,
    certificate: { examType: 'TOPIK I', title: 'TOPIK I 모의고사' },
    note_uz: 'TOPIK I haqiqiy imtihoni 듣기 30 + 읽기 40. Bu mashqda 20 savol — tinglash, o‘qish, lug‘at, grammatika.',
  },
  {
    id: 'topik2',
    short: 'TOPIK II',
    name: 'TOPIK II',
    ko: '한국어능력시험 II',
    blurb_uz: '3–6급: uzun matn, mavhum mavzular, ish va jamiyat tili. 20 savol · 60 daqiqa.',
    level: '3급 → 6급',
    minutes: 60,
    certificate: { examType: 'TOPIK II', title: 'TOPIK II 모의고사' },
    note_uz: 'TOPIK II da 쓰기 (51–54) alohida baholanadi. Bu yerda o‘qish va tinglash mashqlari; yozma topshiriqlar alohida bo‘limda.',
  },
  {
    id: 'general',
    short: 'Umumiy',
    name: 'Umumiy koreys tili',
    ko: '생활 한국어',
    blurb_uz: 'Har kungi hayot: bank, kasalxona, ish, do‘kon, 주민센터. 12 savol · 20 daqiqa.',
    level: '초급 · 중급',
    minutes: 20,
    certificate: { examType: 'Umumiy koreys tili', title: 'Kundalik koreys tili mashqi' },
    note_uz: 'Koreyada yashash uchun kerak bo‘ladigan haqiqiy iboralar — imtihon emas, hayot uchun.',
  },
]

export const trackOf = (id: TrackId): Track => TRACKS.find((t) => t.id === id) ?? TRACKS[0]

/* ── TOPIK I · 1–2급 ─────────────────────────────────────────────────────── */

export const TOPIK_I: ExamItem[] = [
  {
    id: 't1-01', section: '듣기', stem_ko: '오늘은 영하 십 도입니다. 아주 춥습니다. 따뜻하게 입고 나가세요.',
    options: ['춥습니다', '덥습니다', '따뜻합니다', '비가 옵니다'], answer: 0, points: 1, b: -1.4,
    explain_uz: '«영하 십 도» — minus o‘n daraja. «춥습니다» — sovuq. «따뜻하게 입고» — issiq kiyinib.',
  },
  {
    id: 't1-02', section: '듣기', stem_ko: '저는 아침마다 커피를 마십니다. 커피를 마시면 기분이 좋아집니다.',
    options: ['커피', '주스', '물', '차'], answer: 0, points: 1, b: -1.2,
    explain_uz: '«아침마다» — har kuni ertalab. «마시면» — ichsam. Javob: 커피 (qahva).',
  },
  {
    id: 't1-03', section: '듣기', stem_ko: '이번 주말에 친구와 영화를 보려고 합니다. 영화는 오후 세 시에 시작합니다.',
    options: ['이번 주말', '오늘 저녁', '내일 아침', '다음 달'], answer: 0, points: 1, b: -0.8,
    explain_uz: '«이번 주말에» — bu dam olish kunida. «-려고 합니다» — niyat qilmoq.',
  },
  {
    id: 't1-04', section: '듣기', stem_ko: '사무실은 삼 층에 있습니다. 엘리베이터에서 내려서 오른쪽으로 가세요.',
    options: ['삼 층', '이 층', '일 층', '오 층'], answer: 0, points: 1, b: -0.6,
    explain_uz: '«삼 층» — 3-qavat. «내려서» — tushib, «오른쪽» — o‘ng tomonga.',
  },
  {
    id: 't1-05', section: '듣기', stem_ko: '이 약은 식사 후에 드세요. 하루에 세 번입니다.',
    options: ['식사 후에', '식사 전에', '아침에 한 번', '자기 전에'], answer: 0, points: 1, b: -0.5,
    explain_uz: '«식사 후에» — ovqatdan keyin. «하루에 세 번» — kuniga uch marta.',
  },
  {
    id: 't1-06', section: '듣기', stem_ko: '죄송합니다. 지금 자리가 없습니다. 십 분만 기다려 주세요.',
    options: ['기다려야 합니다', '다른 가게에 가야 합니다', '예약해야 합니다', '돈을 내야 합니다'], answer: 0, points: 1, b: -0.3,
    explain_uz: '«자리가 없습니다» — joy yo‘q. «기다려 주세요» — kuting. Shuning uchun kutish kerak.',
  },
  {
    id: 't1-07', section: '읽기', stem_ko: '은행은 오전 아홉 시부터 오후 네 시까지 문을 엽니다. 주말에는 쉽니다.',
    options: ['평일 낮에 갈 수 있습니다', '주말에도 문을 엽니다', '밤에만 문을 엽니다', '토요일에만 갑니다'], answer: 0, points: 1, b: -0.9,
    explain_uz: '«주말에는 쉽니다» — dam olish kunlari yopiq. Demak faqat ish kunlari kunduzi ochiq.',
  },
  {
    id: 't1-08', section: '읽기', stem_ko: '도서관에서 책을 빌렸습니다. 두 주 안에 돌려주어야 합니다.',
    options: ['2주 안에', '2일 안에', '2달 안에', '오늘 안에'], answer: 0, points: 1, b: -0.7,
    explain_uz: '«두 주 안에» — ikki hafta ichida. «돌려주어야 합니다» — qaytarish kerak.',
  },
  {
    id: 't1-09', section: '읽기', stem_ko: '저는 한국에 온 지 이 년 되었습니다. 처음에는 한국어를 못했지만 지금은 회사에서 일합니다.',
    options: ['회사에서 일합니다', '학교에 다닙니다', '한국어를 가르칩니다', '한국에 처음 왔습니다'], answer: 0, points: 1, b: -0.4,
    explain_uz: '«온 지 이 년 되었습니다» — kelganimga ikki yil bo‘ldi. «지금은 회사에서 일합니다» — hozir kompaniyada ishlayman.',
  },
  {
    id: 't1-10', section: '읽기', box_ko: '김치찌개 8,000원 · 된장찌개 7,000원 · 공기밥 1,000원',
    stem_ko: '김치찌개와 공기밥을 주문하면 모두 얼마입니까?',
    options: ['9,000원', '8,000원', '7,000원', '15,000원'], answer: 0, points: 1, b: 0.2,
    explain_uz: '8 000 + 1 000 = 9 000 won. «모두» — jami.',
  },
  {
    id: 't1-11', section: '읽기', stem_ko: '내일 시험이 있습니다. 그래서 오늘 밤에 공부해야 합니다.',
    options: ['내일 시험이 있어서', '친구를 만나서', '피곤해서', '숙제가 없어서'], answer: 0, points: 1, b: -0.6,
    explain_uz: '«그래서» — shuning uchun. Sabab: ertaga imtihon bor.',
  },
  {
    id: 't1-12', section: '읽기', stem_ko: '이 건물에서는 담배를 피우면 안 됩니다.',
    options: ['담배를 피우기', '물을 마시기', '전화하기', '사진 찍기'], answer: 0, points: 1, b: -0.8,
    explain_uz: '«-면 안 됩니다» — mumkin emas. Demak chekish mumkin emas.',
  },
  {
    id: 't1-13', section: '읽기', stem_ko: '친구에게 편지를 썼습니다. 하지만 주소를 몰라서 보내지 못했습니다.',
    options: ['주소를 몰라서', '편지를 잃어버려서', '시간이 없어서', '친구가 화를 내서'], answer: 0, points: 1, b: 0.1,
    explain_uz: '«주소를 몰라서» — manzilni bilmaganim uchun. «보내지 못했습니다» — yubora olmadim.',
  },
  {
    id: 't1-14', section: '읽기', stem_ko: '버스 정류장은 이 편의점 뒤에 있습니다. 걸어서 삼 분쯤 걸립니다.',
    options: ['걸어서 3분', '걸어서 30분', '버스로 3분', '택시로 3분'], answer: 0, points: 1, b: -0.5,
    explain_uz: '«걸어서» — piyoda. «삼 분쯤» — taxminan 3 daqiqa.',
  },
  {
    id: 't1-15', section: '어휘', stem_ko: '약속 시간에 늦어서 친구에게 ______ .',
    options: ['사과했어요', '축하했어요', '소개했어요', '초대했어요'], answer: 0, points: 1, b: -0.3,
    explain_uz: '«사과하다» — kechirim so‘ramoq. Kechikkani uchun kechirim so‘raladi.',
  },
  {
    id: 't1-16', section: '어휘', stem_ko: '방이 ______ 창문을 열었습니다.',
    options: ['더워서', '추워서', '조용해서', '깨끗해서'], answer: 0, points: 1, b: -0.6,
    explain_uz: 'Deraza ochiladi, demak xona issiq: «더워서» — issiq bo‘lgani uchun.',
  },
  {
    id: 't1-17', section: '어휘', stem_ko: '친구 집에 초대를 받아서 ______ 을 샀습니다.',
    options: ['선물', '교통카드', '영수증', '약속'], answer: 0, points: 1, b: -0.2,
    explain_uz: '«초대를 받다» — taklif olmoq. Mehmon borishda «선물» (sovg‘a) olinadi.',
  },
  {
    id: 't1-18', section: '문법', stem_ko: '비가 ______ 우산을 가져가세요.',
    options: ['오니까', '오지만', '오면', '오고'], answer: 0, points: 1, b: 0.3,
    explain_uz: '«-니까» — sabab: yomg‘ir yog‘ayotgani uchun. «-지만» qarama-qarshilik, «-고» ketma-ketlik.',
  },
  {
    id: 't1-19', section: '문법', stem_ko: '이 옷은 작아서 큰 것으로 ______ .',
    options: ['바꿨어요', '빌렸어요', '팔았어요', '씻었어요'], answer: 0, points: 1, b: 0.0,
    explain_uz: 'Kiyim kichik → kattasiga «바꿨어요» (almashtirdim).',
  },
  {
    id: 't1-20', section: '문법', stem_ko: '저는 매일 아침 한국어를 ______ .',
    options: ['공부합니다', '공부합니다요', '공부해요 합니다', '공부가 합니다'], answer: 0, points: 1, b: -0.9,
    explain_uz: '«매일 … 공부합니다» — har kuni … o‘qiyman. Bir gapda faqat bitta fe’l oxirati.',
  },
]

/* ── TOPIK II · 3–6급 ────────────────────────────────────────────────────── */

export const TOPIK_II: ExamItem[] = [
  {
    id: 't2-01', section: '듣기', stem_ko: '이번 달부터 회의는 매주 수요일 오후 두 시로 바뀌었습니다. 장소는 삼 층 대회의실입니다.',
    options: ['수요일 오후 두 시', '월요일 오전 두 시', '수요일 오전 열 시', '금요일 오후 세 시'], answer: 0, points: 1, b: 0.4,
    explain_uz: '«매주 수요일 오후 두 시로 바뀌었습니다» — har chorshanba soat 14:00 ga o‘zgardi.',
  },
  {
    id: 't2-02', section: '듣기', stem_ko: '환경을 생각한다면 일회용 컵 대신 텀블러를 사용하는 것이 좋습니다.',
    options: ['텀블러를 사용하십시오', '컵을 더 사십시오', '물을 아끼십시오', '종이를 모으십시오'], answer: 0, points: 1, b: 0.3,
    explain_uz: '«일회용 컵 대신» — bir martalik stakan o‘rniga. «-는 것이 좋습니다» — tavsiya.',
  },
  {
    id: 't2-03', section: '듣기', stem_ko: '신청서는 이번 주 금요일까지 제출해야 합니다. 늦게 낼 경우 접수가 되지 않습니다.',
    options: ['금요일까지', '월요일까지', '오늘까지', '다음 주까지'], answer: 0, points: 1, b: 0.2,
    explain_uz: '«-까지» — gacha. «늦게 낼 경우» — kech topshirsangiz, «접수가 되지 않습니다» — qabul qilinmaydi.',
  },
  {
    id: 't2-04', section: '듣기', stem_ko: '이 제품은 냉장 보관하시고, 개봉 후 사흘 안에 드세요.',
    options: ['냉장고에 넣고 3일 안에 먹습니다', '실온에 두고 3주 안에 먹습니다', '냉동실에 넣고 3달 보관합니다', '개봉하지 않고 보관합니다'], answer: 0, points: 1, b: 0.5,
    explain_uz: '«냉장 보관» — muzlatgichda saqlash; «개봉 후 사흘 안에» — ochilgandan keyin 3 kun ichida.',
  },
  {
    id: 't2-05', section: '듣기', stem_ko: '지하철 이 호선은 공사 때문에 오늘 밤 열 시부터 운행하지 않습니다.',
    options: ['공사 때문입니다', '비가 와서입니다', '사고가 나서입니다', '차가 많아서입니다'], answer: 0, points: 1, b: 0.1,
    explain_uz: '«공사 때문에» — qurilish sababli. «운행하지 않습니다» — qatnamaydi.',
  },
  {
    id: 't2-06', section: '읽기',
    box_ko: '한국에서는 나이가 많을수록 존댓말을 쓰는 것이 자연스럽다. 하지만 회사에서는 나이와 관계없이 직급에 따라 말투를 정하기도 한다.',
    stem_ko: '윗글의 내용과 같은 것을 고르십시오.',
    options: ['회사에서는 직급에 따라 말투가 달라질 수 있다', '회사에서는 항상 나이에 따라 말한다', '한국에서는 나이가 어리면 존댓말을 쓰지 않는다', '직급이 높으면 반말을 쓰면 안 된다'], answer: 0, points: 1, b: 0.8,
    explain_uz: '«직급에 따라 말투를 정하기도 한다» — lavozimga qarab so‘zlashuv ohangi belgilanadi.',
  },
  {
    id: 't2-07', section: '읽기',
    box_ko: '처음에는 낯설었던 한국 생활이 이제는 편해졌다. 친구들이 먼저 말을 걸어 주었기 때문이다.',
    stem_ko: '한국 생활이 편해진 이유는 무엇입니까?',
    options: ['친구들이 먼저 다가와 주어서', '한국어를 아주 잘해서', '돈을 많이 벌어서', '고향으로 돌아가서'], answer: 0, points: 1, b: 0.3,
    explain_uz: '«먼저 말을 걸어 주었기 때문이다» — do‘stlar birinchi bo‘lib gaplashgani uchun.',
  },
  {
    id: 't2-08', section: '읽기',
    box_ko: '도시의 인구가 줄어들면서 빈집이 늘고 있다. 지자체는 빈집을 고쳐 청년들에게 저렴하게 빌려주는 사업을 시작했다.',
    stem_ko: '지자체가 시작한 사업은 무엇입니까?',
    options: ['빈집을 고쳐 청년에게 싸게 빌려준다', '빈집을 모두 없앤다', '청년에게 집을 사 준다', '도시 인구를 늘린다'], answer: 0, points: 1, b: 1.0,
    explain_uz: '«빈집을 고쳐 … 저렴하게 빌려주는» — bo‘sh uylarni ta’mirlab, arzon ijaraga berish.',
  },
  {
    id: 't2-09', section: '읽기',
    box_ko: '커피값이 오르면서 소비자들이 집에서 커피를 직접 만들어 마시는 경우가 늘었다.',
    stem_ko: '소비자들의 행동이 달라진 이유는 무엇입니까?',
    options: ['커피값이 비싸져서', '커피가 몸에 나빠서', '카페가 문을 닫아서', '집에서 일을 해서'], answer: 0, points: 1, b: 0.6,
    explain_uz: '«커피값이 오르면서» — qahva narxi oshgani bilan.',
  },
  {
    id: 't2-10', section: '읽기',
    box_ko: '면접에서는 외운 답보다 자신의 경험을 구체적으로 말하는 것이 좋다.',
    stem_ko: '글쓴이가 하는 조언은 무엇입니까?',
    options: ['경험을 구체적으로 이야기하라', '답을 미리 외워라', '짧게만 대답하라', '질문을 하지 마라'], answer: 0, points: 1, b: 0.5,
    explain_uz: '«외운 답보다 … 경험을 구체적으로» — yodlangan javobdan ko‘ra tajribani aniq aytish yaxshi.',
  },
  {
    id: 't2-11', section: '읽기',
    box_ko: 'SNS는 정보를 빠르게 퍼뜨리지만, 확인되지 않은 내용도 함께 퍼진다.',
    stem_ko: 'SNS의 문제점으로 맞는 것은?',
    options: ['확인되지 않은 정보가 퍼질 수 있다', '정보가 아주 느리게 퍼진다', '젊은 사람만 사용한다', '문자가 길어진다'], answer: 0, points: 1, b: 0.7,
    explain_uz: '«확인되지 않은 내용» — tekshirilmagan ma’lumot. «-지만» — lekin.',
  },
  {
    id: 't2-12', section: '읽기',
    box_ko: '전통 시장을 찾는 젊은 사람들이 늘고 있다. 온라인으로 주문할 수도 있어서 편리하기 때문이다.',
    stem_ko: '젊은 사람들이 전통 시장을 찾는 이유는?',
    options: ['온라인 주문이 가능해서', '값이 아주 비싸서', '주차가 어려워서', '택배가 안 돼서'], answer: 0, points: 1, b: 0.6,
    explain_uz: '«온라인으로 주문할 수도 있어서 편리하기 때문이다» — onlayn buyurtma qulay.',
  },
  {
    id: 't2-13', section: '읽기',
    box_ko: '일을 시작하기 전에 계획을 세우면 같은 일을 두 번 하지 않아도 되어 시간을 아낄 수 있다.',
    stem_ko: '글에서 강조하는 것은?',
    options: ['일 전에 계획을 세우는 것', '일을 빨리 끝내는 것', '혼자 일하는 것', '시간을 재는 것'], answer: 0, points: 1, b: 0.4,
    explain_uz: '«계획을 세우면 … 시간을 아낄 수 있다» — reja tuzsangiz vaqt tejaydi.',
  },
  {
    id: 't2-14', section: '읽기',
    box_ko: '텀블러를 사용하면 일회용 컵을 쓰지 않게 되어 쓰레기가 줄어든다.',
    stem_ko: '텀블러를 사용하면 어떤 효과가 있습니까?',
    options: ['쓰레기가 줄어든다', '커피가 더 맛있어진다', '물을 더 많이 마신다', '돈을 더 쓴다'], answer: 0, points: 1, b: 0.4,
    explain_uz: '«쓰레기가 줄어든다» — chiqindi kamayadi.',
  },
  {
    id: 't2-15', section: '어휘', stem_ko: '그 회사는 직원 복지를 ______ 하기 위해 병원비를 지원한다.',
    options: ['강화', '감소', '거절', '보류'], answer: 0, points: 1, b: 0.9,
    explain_uz: '«복지를 강화하다» — farovonlikni kuchaytirmoq. «감소» kamaytirish, «보류» to‘xtatib turish.',
  },
  {
    id: 't2-16', section: '어휘', stem_ko: '예상하지 못한 변수가 생겨서 계획을 ______ 해야 했다.',
    options: ['수정', '출발', '신청', '낭비'], answer: 0, points: 1, b: 0.7,
    explain_uz: '«계획을 수정하다» — rejani tuzatmoq. «변수» — kutilmagan omil.',
  },
  {
    id: 't2-17', section: '어휘', stem_ko: '그의 설명은 ______ 해서 이해하기 어려웠다.',
    options: ['복잡', '간단', '정확', '친절'], answer: 0, points: 1, b: 0.3,
    explain_uz: 'Tushunish qiyin → «복잡해서» (murakkab bo‘lgani uchun).',
  },
  {
    id: 't2-18', section: '문법', stem_ko: '아무리 바쁘______ 식사는 꼭 하세요.',
    options: ['더라도', '지만', '니까', '어서'], answer: 0, points: 1, b: 1.1,
    explain_uz: '«아무리 -더라도» — qanchalik … bo‘lsa ham. «바쁘더라도» — band bo‘lsangiz ham.',
  },
  {
    id: 't2-19', section: '문법', stem_ko: '이번 일은 제가 책임______ 하겠습니다.',
    options: ['을 지고', '을 받고', '이 되고', '을 하고'], answer: 0, points: 1, b: 0.8,
    explain_uz: '«책임을 지다» — javobgarlikni o‘z zimmasiga olmoq. «책임을 지고 하겠습니다» — mas’uliyatni olib bajaraman.',
  },
  {
    id: 't2-20', section: '문법', stem_ko: '그렇게 말했______ 실제로는 아무것도 하지 않았다.',
    options: ['지만', '어서', '으니까', '고'], answer: 0, points: 1, b: 0.9,
    explain_uz: '«말했지만» — aytdi, lekin. Qarama-qarshilik: gap bilan amal boshqa.',
  },
]

/* ── Umumiy koreys tili · daily life ─────────────────────────────────────── */

export const GENERAL: ExamItem[] = [
  {
    id: 'g-01', section: '읽기', stem_ko: '처음 만난 사람에게 인사할 때 알맞은 말을 고르십시오.',
    options: ['처음 뵙겠습니다', '또 봐요', '잘 먹겠습니다', '다녀오겠습니다'], answer: 0, points: 1, b: -1.0,
    explain_uz: 'Birinchi uchrashuvda «처음 뵙겠습니다» — «tanishganimdan xursandman».',
  },
  {
    id: 'g-02', section: '읽기', stem_ko: '식당에서 «주문하시겠어요?» 라고 물었습니다. 알맞은 대답은?',
    options: ['비빔밥 하나 주세요', '안녕하세요', '여기 앉아도 돼요?', '계산해 주세요'], answer: 0, points: 1, b: -0.8,
    explain_uz: 'Buyurtma: «비빔밥 하나 주세요» — bitta bibimbap bering.',
  },
  {
    id: 'g-03', section: '읽기', stem_ko: '길을 물을 때 알맞은 표현은?',
    options: ['지하철역이 어디예요?', '지하철역이 커요?', '지하철역에 가요?', '지하철역이 몇 개예요?'], answer: 0, points: 1, b: -0.9,
    explain_uz: '«어디예요?» — qayerda? Manzil so‘rash uchun.',
  },
  {
    id: 'g-04', section: '읽기', stem_ko: '병원에서 «어디가 불편하세요?» 라고 들었습니다. 알맞은 대답은?',
    options: ['머리가 아파요', '병원이 좋아요', '약을 먹었어요', '어제 왔어요'], answer: 0, points: 1, b: -0.7,
    explain_uz: '«불편하세요» — nima bezovta qilyapti. Javob: «머리가 아파요» — boshim og‘riyapti.',
  },
  {
    id: 'g-05', section: '읽기', stem_ko: '은행에서 계좌를 만들고 싶을 때 알맞은 말은?',
    options: ['통장을 만들고 싶어요', '돈을 바꿔 주세요', '카드를 잃어버렸어요', '대출을 갚았어요'], answer: 0, points: 1, b: -0.4,
    explain_uz: '«통장을 만들다» — hisob raqami ochmoq.',
  },
  {
    id: 'g-06', section: '읽기', stem_ko: '회사 상사에게 내일 일찍 들어가도 되는지 공손하게 물을 때 알맞은 말은?',
    options: ['내일 일찍 들어가도 될까요?', '내일 일찍 갈래?', '내일 일찍 가라', '내일 일찍 가도 돼?'], answer: 0, points: 1, b: 0.4,
    explain_uz: '«-아/어도 될까요?» — ruxsat so‘rashning eng xushmuomala shakli.',
  },
  {
    id: 'g-07', section: '읽기', stem_ko: '전화로 상대방을 찾을 때 알맞은 말은?',
    options: ['여보세요, 김 사장님 계십니까?', '여보세요, 김 사장님!', '김 사장님 오세요', '김 사장님 어디?'], answer: 0, points: 1, b: -0.2,
    explain_uz: 'Telefonda «계십니까?» — bormi / hozir bormi? «어디?» qo‘pol eshitiladi.',
  },
  {
    id: 'g-08', section: '읽기', stem_ko: '가게에서 옷 색을 바꾸고 싶을 때 알맞은 말은?',
    options: ['다른 색으로 바꿀 수 있어요?', '다른 색이 없어요?', '이 색으로 주세요', '색을 칠해 주세요'], answer: 0, points: 1, b: 0.1,
    explain_uz: '«바꿀 수 있어요?» — almashtirsam bo‘ladimi?',
  },
  {
    id: 'g-09', section: '읽기', stem_ko: '주민센터에서 외국인등록증을 처음 신청할 때 알맞은 말은?',
    options: ['외국인등록증을 신청하고 싶어요', '외국인등록증을 받았어요', '외국인등록증이 없어요', '외국인등록증을 잃어버렸어요'], answer: 0, points: 1, b: 0.2,
    explain_uz: '«신청하고 싶어요» — ariza topshirmoqchiman.',
  },
  {
    id: 'g-10', section: '읽기', stem_ko: '약속에 늦었을 때 정중하게 사과하는 말은?',
    options: ['늦어서 죄송합니다', '늦었습니다', '빨리 왔어요', '괜찮아요'], answer: 0, points: 1, b: -0.6,
    explain_uz: '«-서 죄송합니다» — …gani uchun kechirasiz.',
  },
  {
    id: 'g-11', section: '읽기', stem_ko: '누군가 도와주었을 때 고마운 마음을 표현하는 말은?',
    options: ['도와주셔서 감사합니다', '도와주세요', '도와줄 수 있어요?', '도와주지 마세요'], answer: 0, points: 1, b: -1.1,
    explain_uz: '«도와주셔서 감사합니다» — yordam berganingiz uchun rahmat.',
  },
  {
    id: 'g-12', section: '읽기', stem_ko: '정중하게 거절할 때 알맞은 말은?',
    options: ['미안하지만 내일은 어려울 것 같아요', '내일은 안 돼', '내일은 싫어', '내일은 못 해'], answer: 0, points: 1, b: 0.3,
    explain_uz: '«어려울 것 같아요» — qiyin bo‘ladi shekilli — yumshoq rad etish.',
  },
]

export const trackItems = (id: TrackId): ExamItem[] =>
  id === 'topik1' ? TOPIK_I : id === 'topik2' ? TOPIK_II : id === 'general' ? GENERAL : []

/** The level the app may honestly print on a certificate for a mock score. */
export function levelFor(track: TrackId, pct: number): string {
  if (track === 'topik1') return pct >= 80 ? '2급 예상' : pct >= 60 ? '1급 예상' : '1급 준비'
  if (track === 'topik2') return pct >= 80 ? '5급 예상' : pct >= 60 ? '4급 예상' : pct >= 40 ? '3급 예상' : '3급 준비'
  if (track === 'general') return pct >= 80 ? '중급 · 자신 있음' : pct >= 60 ? '중급 · 연습 중' : '초급 · 연습 중'
  return pct >= 81 ? '한국사회이해' : pct >= 61 ? '중급 1' : '초급 2'
}

/** TOPIK II 쓰기 51–54: three shapes that carry most of the marks, with a model line each. */
export const WRITING_PROMPTS: { id: string; title_ko: string; task_ko: string; guide_uz: string; model_ko: string }[] = [
  {
    id: 'w-51',
    title_ko: '51 · 문장 완성 (그래프)',
    task_ko: '다음 그래프를 보고 글을 완성하십시오. 2019년에는 20%였지만 2023년에는 55%로 증가했습니다.',
    guide_uz:
      '«-었지만 …로 증가했습니다» tuzilmasini ishlating: avval eski raqam, keyin «하지만», oxirida yangi raqam va «증가/감소했습니다».',
    model_ko: '2019년에는 이용률이 20%였지만 2023년에는 55%로 크게 증가했습니다.',
  },
  {
    id: 'w-52',
    title_ko: '52 · 안내문',
    task_ko: '도서관 이용 안내문을 완성하십시오. (반납 기한과 연체 시 불이익을 포함할 것)',
    guide_uz: '«-을/를 안내드립니다», «-기 바랍니다» — xabar berish va iltimos shakllari.',
    model_ko: '도서관 이용 시간을 안내드립니다. 책은 두 주 안에 반납해 주시기 바랍니다. 연체할 경우 일주일 동안 대출이 제한됩니다.',
  },
  {
    id: 'w-53',
    title_ko: '53 · 의견 쓰기 (200–300자)',
    task_ko: '«재택근무의 장점과 단점»에 대해 자신의 의견을 쓰십시오.',
    guide_uz:
      'Tuzilma: 1) «저는 …라고 생각합니다» 2) «왜냐하면 …기 때문입니다» 3) «따라서 …» — uch qismli javob eng barqaror.',
    model_ko:
      '저는 재택근무에 찬성합니다. 왜냐하면 출퇴근 시간을 아낄 수 있고 집중하기 쉽기 때문입니다. 물론 동료와 대화가 줄어드는 단점도 있습니다. 따라서 일주일에 한두 번은 회사에 나가는 방식이 좋다고 생각합니다.',
  },
]
