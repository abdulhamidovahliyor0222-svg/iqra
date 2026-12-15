import type { ExamItem } from './types'

/**
 * 2-variant: 중간·종합평가 (Level 3 → 4 focus). Written for this app, never copied.
 * 38 Korean MCQs (어휘 12 · 문법 10 · 읽기 16) at 1.5 pt = 57
 * + 10 사회·문화·법 MCQs (한국사회 4 · 한국문화 2 · 법·제도 4) at 1 pt = 10
 * + 2 주관식 (쓰기) at 4 pt = 8  →  75 points.
 *
 * Themes follow the stage-3/4 paper: workplace, banking, housing, 주민센터,
 * 외국인등록증 and 근로기준법. The law items use facts checked against the
 * statutes on 2026-12-15: 임금 매월 1회 이상 일정한 날 (근로기준법 §43),
 * 연차 15일 (1년 80 % 이상 출근, §60 ①), 해고예고 30일 (§26),
 * 체류지 변경 신고 15일 (출입국관리법 §36 ①).
 */
export const EXAM2: ExamItem[] = [
  // ── 어휘 12 · 직장 · 은행 · 주거 ─────────────────────────────────────────
  {
    id: 's2-01', section: '어휘', stem_ko: '전기 요금, 수도 요금, 가스 요금을 ______ 이라고 합니다.',
    options: ['월세', '공과금', '수수료', '이자'], answer: 1, points: 1.5, b: -0.3,
    explain_uz: '«공과금» — kommunal to‘lovlar (elektr, suv, gaz). «수수료» — xizmat haqi, «이자» — foiz.',
  },
  {
    id: 's2-02', section: '어휘', stem_ko: '회사에 아홉 시까지 ______ 을/를 해야 합니다.',
    options: ['출근', '퇴근', '야근', '휴가'], answer: 0, points: 1.5, b: -0.5,
    explain_uz: '«출근» — ishga kelish. «퇴근» — ishdan qaytish, «야근» — kechqurun ortiqcha ishlash.',
  },
  {
    id: 's2-03', section: '어휘', stem_ko: '일이 많아서 어제는 밤늦게까지 ______ 을 했습니다.',
    options: ['조퇴', '출장', '야근', '면접'], answer: 2, points: 1.5, b: 0.0,
    explain_uz: '«야근» — ishdan keyin kechgacha qolib ishlash. «조퇴» — erta ketish.',
  },
  {
    id: 's2-04', section: '어휘', stem_ko: '돈을 넣거나 찾은 기록이 ______ 에 남습니다.',
    options: ['영수증', '통장', '계약서', '이력서'], answer: 1, points: 1.5, b: -0.2,
    explain_uz: '«통장» — bank daftarchasi; kirim-chiqim tarixi unda qoladi. «영수증» — chek.',
  },
  {
    id: 's2-05', section: '어휘', stem_ko: '친구에게 돈을 보내려고 은행에서 ______ 을 했습니다.',
    options: ['송금', '환전', '대출', '예금'], answer: 0, points: 1.5, b: 0.2,
    explain_uz: '«송금» — pul o‘tkazma. «환전» — valyuta almashtirish, «대출» — kredit olish.',
  },
  {
    id: 's2-06', section: '어휘', stem_ko: '집을 빌릴 때 집주인에게 ______ 을 먼저 냅니다.',
    options: ['월세', '관리비', '수리비', '보증금'], answer: 3, points: 1.5, b: 0.3,
    explain_uz: '«보증금» — garov puli; uy egasiga oldindan beriladi va chiqishda qaytariladi.',
  },
  {
    id: 's2-07', section: '어휘', stem_ko: '______ 는 집주인에게 큰돈을 맡기고 2년 동안 사는 방법입니다.',
    options: ['전세', '월세', '반전세', '기숙사'], answer: 0, points: 1.5, b: 0.8,
    explain_uz: '«전세» — katta garov puli berib, oylik to‘lovsiz yashash. «월세» — har oy to‘lov.',
  },
  {
    id: 's2-08', section: '어휘', stem_ko: '집을 빌리면 조건이 적힌 ______ 에 서명해야 합니다.',
    options: ['이력서', '신청서', '계약서', '증명서'], answer: 2, points: 1.5, b: 0.1,
    explain_uz: '«계약서» — shartnoma. «이력서» — CV, «신청서» — ariza.',
  },
  {
    id: 's2-09', section: '어휘', stem_ko: '아파트에서는 전기·수도 요금 말고 ______ 도 냅니다.',
    options: ['관리비', '수수료', '보증금', '급여'], answer: 0, points: 1.5, b: 0.4,
    explain_uz: '«관리비» — kvartira xizmat haqi (tozalash, lift, qo‘riqlash).',
  },
  {
    id: 's2-10', section: '어휘', stem_ko: '회사에서 한 달 동안 일한 대가로 받는 돈은 ______ 입니다.',
    options: ['이자', '수수료', '급여', '보증금'], answer: 2, points: 1.5, b: 0.5,
    explain_uz: '«급여» — ish haqi (월급). «수수료» — komissiya.',
  },
  {
    id: 's2-11', section: '어휘', stem_ko: '회사에 들어가서 처음 3개월은 ______ 기간입니다.',
    options: ['휴가', '수습', '연장', '교대'], answer: 1, points: 1.5, b: 1.2,
    explain_uz: '«수습 기간» — sinov muddati. Bu davrda ish haqi biroz kam bo‘lishi mumkin.',
  },
  {
    id: 's2-12', section: '어휘', stem_ko: '회사에 ______ 를 내고 고향에 다녀왔습니다.',
    options: ['출근', '회의', '야근', '휴가'], answer: 3, points: 1.5, b: 0.0,
    explain_uz: '«휴가를 내다» — ta’til so‘ramoq. «회의» — yig‘ilish.',
  },

  // ── 문법 10 · 단계 3~4 ──────────────────────────────────────────────────
  {
    id: 's2-13', section: '문법', stem_ko: '열심히 준비했______ 시험에 떨어졌습니다.',
    options: ['는데', '는데도', '지만', '으면'], answer: 1, points: 1.5, b: 0.9,
    explain_uz: '«-았/었는데도» — shunga qaramay: «tayyorlagan edim, shunga qaramay yiqildim».',
  },
  {
    id: 's2-14', section: '문법', stem_ko: '회사에 도착하______ 회의가 시작됐습니다.',
    options: ['자마자', '면서', '지만', '는데도'], answer: 0, points: 1.5, b: 0.4,
    explain_uz: '«-자마자» — bilanoq: «yetib kelishim bilan yig‘ilish boshlandi».',
  },
  {
    id: 's2-15', section: '문법', stem_ko: '돈을 모으______ 아르바이트를 시작했습니다.',
    options: ['지만', '기 위해', '어서', '는데'], answer: 1, points: 1.5, b: 0.5,
    explain_uz: '«-기 위해» — maqsad uchun: «pul yig‘ish uchun».',
  },
  {
    id: 's2-16', section: '문법', stem_ko: '일이 많______ 주말에는 꼭 쉬어야 합니다.',
    options: ['더라도', '으려고', '자마자', '는 대신에'], answer: 0, points: 1.5, b: 1.1,
    explain_uz: '«-더라도» — bo‘lsa ham: «ish ko‘p bo‘lsa ham dam olish kerak».',
  },
  {
    id: 's2-17', section: '문법', stem_ko: '월세가 비싸______ 교통이 편리해서 이 집을 골랐습니다.',
    options: ['는 대신에', '자마자', '기는 하지만', '도록'], answer: 2, points: 1.5, b: 1.3,
    explain_uz: '«-기는 하지만» — tan olish + qarshilik: «qimmat-ku, lekin qulay».',
  },
  {
    id: 's2-18', section: '문법', stem_ko: '배가 고파서 밥을 먹______ 없습니다.',
    options: ['을 수밖에', '으려고', '어야', '는데'], answer: 0, points: 1.5, b: 1.0,
    explain_uz: '«-(으)ㄹ 수밖에 없다» — boshqa chora yo‘q: «yeyishdan boshqa iloj yo‘q».',
  },
  {
    id: 's2-19', section: '문법', stem_ko: '회사 규칙을 꼭 지키______ 합니다.',
    options: ['자마자', '도록', '는데', '만큼'], answer: 1, points: 1.5, b: 0.7,
    explain_uz: '«-도록 하다» — talab/eslatma: «qoidalarga rioya qilish kerak».',
  },
  {
    id: 's2-20', section: '문법', stem_ko: '그 회사는 월급______ 복지도 좋습니다.',
    options: ['때문에', '자마자', '뿐만 아니라', '밖에'], answer: 2, points: 1.5, b: 0.8,
    explain_uz: '«-뿐만 아니라» — nafaqat ... balki: «nafaqat maosh, balki sharoit ham yaxshi».',
  },
  {
    id: 's2-21', section: '문법', stem_ko: '어제 은행에 갔______ 사람이 너무 많아서 그냥 돌아왔습니다.',
    options: ['더니', '자마자', '기 위해', '도록'], answer: 0, points: 1.5, b: 1.2,
    explain_uz: '«-았/었더니» — borgan edim, natijada: «bordim, odam juda ko‘p ekan».',
  },
  {
    id: 's2-22', section: '문법', stem_ko: '집을 구하______ 부동산에 먼저 가 보세요.',
    options: ['면서', '려면', '는데도', '자마자'], answer: 1, points: 1.5, b: 0.6,
    explain_uz: '«-(으)려면» — agar ... qilmoqchi bo‘lsangiz: «uy topmoqchi bo‘lsangiz».',
  },

  // ── 읽기 16 · 4 지문 × 2 + 4 지문 × 2 ───────────────────────────────────
  {
    id: 's2-23', section: '읽기',
    box_ko: '다음 주부터 야근할 때는 오후 5시까지 신청서를 내야 합니다. 신청서를 내지 않으면 야근 수당을 받을 수 없습니다. 야근은 하루에 2시간을 넘을 수 없습니다.',
    stem_ko: '야근 수당을 받으려면 어떻게 해야 합니까?',
    options: ['오후 5시까지 신청서를 낸다', '팀장님께 전화한다', '다음 날 신청서를 낸다', '야근을 두 시간 더 한다'],
    answer: 0, points: 1.5, b: 0.0,
    explain_uz: '«오후 5시까지 신청서를 내야 합니다» — 17:00 gacha ariza topshirilsa, pul olinadi.',
  },
  {
    id: 's2-24', section: '읽기',
    box_ko: '다음 주부터 야근할 때는 오후 5시까지 신청서를 내야 합니다. 신청서를 내지 않으면 야근 수당을 받을 수 없습니다. 야근은 하루에 2시간을 넘을 수 없습니다.',
    stem_ko: '하루에 할 수 있는 야근 시간은 얼마입니까?',
    options: ['1시간', '2시간', '3시간', '5시간'], answer: 1, points: 1.5, b: -0.4,
    explain_uz: '«하루에 2시간을 넘을 수 없습니다» — kuniga 2 soatdan oshmasligi kerak.',
  },
  {
    id: 's2-25', section: '읽기',
    box_ko: '우리 은행에서 처음 계좌를 만들 때는 외국인등록증과 여권이 필요합니다. 계좌를 만든 날 바로 체크카드를 받을 수 있습니다. 다만, 인터넷 뱅킹은 신청한 다음 날부터 사용할 수 있습니다.',
    stem_ko: '계좌를 만들 때 필요한 것은 무엇입니까?',
    options: ['외국인등록증과 여권', '학생증과 통장', '운전면허증과 도장', '재학증명서와 사진'],
    answer: 0, points: 1.5, b: -0.2,
    explain_uz: '«외국인등록증과 여권이 필요합니다» — ARC va pasport.',
  },
  {
    id: 's2-26', section: '읽기',
    box_ko: '우리 은행에서 처음 계좌를 만들 때는 외국인등록증과 여권이 필요합니다. 계좌를 만든 날 바로 체크카드를 받을 수 있습니다. 다만, 인터넷 뱅킹은 신청한 다음 날부터 사용할 수 있습니다.',
    stem_ko: '인터넷 뱅킹은 언제부터 사용할 수 있습니까?',
    options: ['계좌를 만든 날 바로', '신청한 다음 날부터', '일주일 뒤부터', '한 달 뒤부터'],
    answer: 1, points: 1.5, b: 0.3,
    explain_uz: '«신청한 다음 날부터» — internet banking arizadan keyingi kundan.',
  },
  {
    id: 's2-27', section: '읽기',
    box_ko: '이 집은 보증금 1,000만 원, 월세 40만 원입니다. 관리비는 월세에 포함되어 있지 않습니다. 계약 기간은 1년이고, 계약을 끝낼 때는 두 달 전에 집주인에게 이야기해야 합니다.',
    stem_ko: '관리비는 어떻게 냅니까?',
    options: ['월세와 함께 낸다', '월세와 따로 낸다', '보증금에서 뺀다', '내지 않아도 된다'],
    answer: 1, points: 1.5, b: 0.2,
    explain_uz: '«관리비는 월세에 포함되어 있지 않습니다» — xizmat haqi oylik to‘lovdan alohida.',
  },
  {
    id: 's2-28', section: '읽기',
    box_ko: '이 집은 보증금 1,000만 원, 월세 40만 원입니다. 관리비는 월세에 포함되어 있지 않습니다. 계약 기간은 1년이고, 계약을 끝낼 때는 두 달 전에 집주인에게 이야기해야 합니다.',
    stem_ko: '계약을 끝내려면 언제 이야기해야 합니까?',
    options: ['두 달 전', '한 달 전', '일주일 전', '계약이 끝난 뒤'], answer: 0, points: 1.5, b: -0.1,
    explain_uz: '«두 달 전에 집주인에게 이야기해야 합니다» — shartnomani tugatishdan 2 oy oldin.',
  },
  {
    id: 's2-29', section: '읽기',
    box_ko: '아르바이트를 시작할 때는 꼭 근로계약서를 써야 합니다. 계약서에는 근무 시간, 임금, 쉬는 날을 적습니다. 계약서는 한 장씩 나누어 가지고 있어야 합니다.',
    stem_ko: '근로계약서에 꼭 적어야 하는 것은 무엇입니까?',
    options: ['근무 시간과 임금', '친구의 이름', '회사의 주소만', '병원 기록'],
    answer: 0, points: 1.5, b: -0.3,
    explain_uz: '«근무 시간, 임금, 쉬는 날» — ish vaqti, maosh va dam olish kunlari.',
  },
  {
    id: 's2-30', section: '읽기',
    box_ko: '아르바이트를 시작할 때는 꼭 근로계약서를 써야 합니다. 계약서에는 근무 시간, 임금, 쉬는 날을 적습니다. 계약서는 한 장씩 나누어 가지고 있어야 합니다.',
    stem_ko: '계약서는 어떻게 보관해야 합니까?',
    options: ['회사에만 둔다', '한 장씩 나누어 가진다', '버린다', '경찰서에 낸다'],
    answer: 1, points: 1.5, b: 0.4,
    explain_uz: '«한 장씩 나누어 가지고 있어야 합니다» — har tomonda bir nusxa qolishi kerak.',
  },
  {
    id: 's2-31', section: '읽기',
    box_ko: '이사를 하면 15일 안에 새 주소지의 주민센터에 가서 전입신고를 하세요. 외국인은 외국인등록증을 가지고 가야 합니다. 주민센터에서는 외국인등록 사실증명도 발급할 수 있습니다.',
    stem_ko: '이사를 한 뒤에 해야 하는 일은 무엇입니까?',
    options: ['15일 안에 전입신고를 한다', '30일 안에 비자를 바꾼다', '바로 은행에 간다', '집주인에게 열쇠를 준다'],
    answer: 0, points: 1.5, b: 0.0,
    explain_uz: '«15일 안에 … 전입신고를 하세요» — ko‘chgandan keyin 15 kun ichida manzil ro‘yxati.',
  },
  {
    id: 's2-32', section: '읽기',
    box_ko: '이사를 하면 15일 안에 새 주소지의 주민센터에 가서 전입신고를 하세요. 외국인은 외국인등록증을 가지고 가야 합니다. 주민센터에서는 외국인등록 사실증명도 발급할 수 있습니다.',
    stem_ko: '외국인등록 사실증명은 어디에서 받을 수 있습니까?',
    options: ['경찰서', '도서관', '주민센터', '세무서'], answer: 2, points: 1.5, b: -0.5,
    explain_uz: '«주민센터에서는 … 발급할 수 있습니다» — bu hujjat ham mahalla markazida beriladi.',
  },
  {
    id: 's2-33', section: '읽기',
    box_ko: '팀장님, 다음 주 월요일에 병원에 가야 해서 연차를 신청하고 싶습니다. 제가 맡은 업무는 김민수 씨에게 미리 전달해 두겠습니다. 확인 부탁드립니다.',
    stem_ko: '이 사람이 연차를 신청하는 이유는 무엇입니까?',
    options: ['병원에 가야 해서', '여행을 가야 해서', '집을 사야 해서', '시험을 봐야 해서'],
    answer: 0, points: 1.5, b: 0.1,
    explain_uz: '«병원에 가야 해서» — shifokorga borishi kerakligi uchun.',
  },
  {
    id: 's2-34', section: '읽기',
    box_ko: '팀장님, 다음 주 월요일에 병원에 가야 해서 연차를 신청하고 싶습니다. 제가 맡은 업무는 김민수 씨에게 미리 전달해 두겠습니다. 확인 부탁드립니다.',
    stem_ko: '이 사람이 쉬는 동안 업무는 누가 합니까?',
    options: ['팀장님', '김민수 씨', '아무도 하지 않는다', '새 직원'], answer: 1, points: 1.5, b: 0.5,
    explain_uz: '«김민수 씨에게 미리 전달해 두겠습니다» — ishni Kim Minsu ga topshiradi.',
  },
  {
    id: 's2-35', section: '읽기',
    box_ko: '음식물 쓰레기는 전용 용기에 버려 주세요. 종량제 봉투는 관리사무소에서 살 수 있습니다. 큰 가구를 버릴 때는 스티커를 사서 붙여야 합니다.',
    stem_ko: '큰 가구를 버릴 때는 어떻게 해야 합니까?',
    options: ['스티커를 사서 붙인다', '종량제 봉투에 넣는다', '음식물 용기에 버린다', '아무 때나 내놓는다'],
    answer: 0, points: 1.5, b: 0.3,
    explain_uz: '«스티커를 사서 붙여야 합니다» — katta mebel uchun maxsus stiker kerak.',
  },
  {
    id: 's2-36', section: '읽기',
    box_ko: '음식물 쓰레기는 전용 용기에 버려 주세요. 종량제 봉투는 관리사무소에서 살 수 있습니다. 큰 가구를 버릴 때는 스티커를 사서 붙여야 합니다.',
    stem_ko: '종량제 봉투는 어디에서 삽니까?',
    options: ['은행', '관리사무소', '약국', '주민센터'], answer: 1, points: 1.5, b: -0.4,
    explain_uz: '«종량제 봉투는 관리사무소에서 살 수 있습니다» — bino boshqarmasida.',
  },
  {
    id: 's2-37', section: '읽기',
    box_ko: '외국인 근로자도 근로기준법의 보호를 받습니다. 임금을 받지 못하면 고용노동부(1350)에 상담할 수 있습니다. 한국 생활이 궁금하면 외국인종합안내센터(1345)에 물어보세요.',
    stem_ko: '임금을 받지 못했을 때 상담할 곳은 어디입니까?',
    options: ['고용노동부', '주민센터', '은행', '경찰서'], answer: 0, points: 1.5, b: 0.2,
    explain_uz: '«고용노동부(1350)» — ish haqi to‘lanmasa, 1350 ga qo‘ng‘iroq qilinadi.',
  },
  {
    id: 's2-38', section: '읽기',
    box_ko: '외국인 근로자도 근로기준법의 보호를 받습니다. 임금을 받지 못하면 고용노동부(1350)에 상담할 수 있습니다. 한국 생활이 궁금하면 외국인종합안내센터(1345)에 물어보세요.',
    stem_ko: '1345는 무엇을 도와주는 곳입니까?',
    options: ['은행 대출', '외국인의 한국 생활 안내', '병원 수술', '택시 예약'], answer: 1, points: 1.5, b: 0.6,
    explain_uz: '1345 — 외국인종합안내센터: viza, ish, uy-joy bo‘yicha maslahat (o‘zbek tilida ham).',
  },

  // ── 한국사회 4 ──────────────────────────────────────────────────────────
  {
    id: 's2-39', section: '한국사회', stem_ko: '처음 은행 계좌를 만들 때 필요한 서류로 가장 알맞은 것은?',
    options: ['외국인등록증', '졸업증명서', '건강보험증', '재학증명서'], answer: 0, points: 1, b: 0.1,
    explain_uz: 'Bank hisob ochish uchun ARC (외국인등록증) yoki pasport kerak.',
  },
  {
    id: 's2-40', section: '한국사회', stem_ko: '전세나 월세 계약 후 보증금을 지키려면 주민센터에서 무엇을 받아야 합니까?',
    options: ['확정일자', '영수증', '인감증명', '등기부등본'], answer: 0, points: 1, b: 0.7,
    explain_uz: '«확정일자» — shartnomaga sana muhri; uy egasi bankrot bo‘lsa, pulni birinchi olish huquqini beradi.',
  },
  {
    id: 's2-41', section: '한국사회', stem_ko: '아르바이트를 시작할 때 꼭 써야 하는 서류는 무엇입니까?',
    options: ['근로계약서', '이력서', '성적증명서', '추천서'], answer: 0, points: 1, b: -0.3,
    explain_uz: '«근로계약서» — mehnat shartnomasi; ish vaqti, maosh, dam olish yoziladi.',
  },
  {
    id: 's2-42', section: '한국사회', stem_ko: '주민센터에서 발급받을 수 있는 것은 무엇입니까?',
    options: ['주민등록등본', '처방전', '통장', '운전면허증'], answer: 0, points: 1, b: -0.2,
    explain_uz: '«주민등록등본» — ro‘yxatdan o‘tganlik hujjati. Chet elliklar uchun «외국인등록 사실증명».',
  },

  // ── 한국문화 2 ──────────────────────────────────────────────────────────
  {
    id: 's2-43', section: '한국문화', stem_ko: '6월 6일 현충일에 대한 설명으로 맞는 것은?',
    options: ['공휴일이지만 국경일은 아니다', '국경일이지만 공휴일은 아니다', '국경일이고 공휴일이다', '공휴일도 국경일도 아니다'],
    answer: 0, points: 1, b: 0.9,
    explain_uz: '현충일 — dam olish kuni (공휴일), lekin 5 ta 국경일 ro‘yxatida yo‘q. 제헌절 esa aksi.',
  },
  {
    id: 's2-44', section: '한국문화', stem_ko: '설날에 어른께 하는 인사로 맞는 것은?',
    options: ['새해 복 많이 받으세요', '생일 축하합니다', '잘 먹겠습니다', '수고하셨습니다'],
    answer: 0, points: 1, b: -0.6,
    explain_uz: '«새해 복 많이 받으세요» — Yangi yil tabrigi; Sollalda kattalarga aytiladi.',
  },

  // ── 법·제도 4 ───────────────────────────────────────────────────────────
  {
    id: 's2-45', section: '법·제도', stem_ko: '근로기준법에 따르면 임금은 언제 지급해야 합니까?',
    options: ['매월 1회 이상 일정한 날', '1년에 한 번', '3개월마다', '일이 끝날 때 한 번'],
    answer: 0, points: 1, b: 0.8,
    explain_uz: '근로기준법 §43 — «매월 1회 이상 일정한 날»: maosh har oy bir marta, belgilangan kunda.',
  },
  {
    id: 's2-46', section: '법·제도', stem_ko: '1년 동안 80% 이상 출근한 근로자가 받는 연차 유급휴가는 며칠입니까?',
    options: ['15일', '5일', '10일', '30일'], answer: 0, points: 1, b: 1.0,
    explain_uz: '근로기준법 §60① — 1년에 80% dan ko‘p kelgan bo‘lsa, 15 kunlik haq to‘lanadigan ta’til.',
  },
  {
    id: 's2-47', section: '법·제도', stem_ko: '외국인등록증을 잃어버리면 어떻게 해야 합니까?',
    options: ['출입국·외국인청에 재발급을 신청한다', '새로 입국해야 한다', '경찰서에만 알리면 된다', '그냥 사용하면 된다'],
    answer: 0, points: 1, b: 0.4,
    explain_uz: 'Yo‘qolsa — 출입국·외국인청 yoki HiKorea orqali 재발급 (qayta berish) uchun ariza.',
  },
  {
    id: 's2-48', section: '법·제도', stem_ko: '이사를 해서 주소가 바뀌면 며칠 안에 체류지 변경 신고를 해야 합니까?',
    options: ['15일', '30일', '60일', '90일'], answer: 0, points: 1, b: 0.6,
    explain_uz: '출입국관리법 §36① — ko‘chib o‘tilgan kundan 15 kun ichida. Kechiksa jarima.',
  },

  // ── 쓰기 2 (주관식) ─────────────────────────────────────────────────────
  {
    id: 's2-49', section: '쓰기',
    stem_ko: '가: 회사에 어떻게 다녀요?  나: 집에서 회사까지 지하철로 30분쯤 ______ . 아침에는 사람이 많아서 ______ .',
    blanks: [['걸려요', '걸립니다'], ['불편해요', '불편합니다', '힘들어요', '힘듭니다']], points: 4, b: 0.7,
    explain_uz: '«걸려요» (vaqt oladi) + «불편해요/힘들어요» (noqulay): «지하철로 30분쯤 걸려요. 아침에는 불편해요».',
  },
  {
    id: 's2-50', section: '쓰기',
    stem_ko: '가: 집을 어떻게 구했어요?  나: 부동산에 가서 ______ . 계약서를 쓸 때 보증금과 월세를 꼭 ______ .',
    blanks: [['알아봤어요', '알아봤습니다'], ['확인했어요', '확인했습니다', '확인해야 해요', '확인해야 합니다']], points: 4, b: 1.2,
    explain_uz: '«알아봤어요» (surishtirdim) + «확인했어요» (tekshirdim): «부동산에 가서 알아봤어요 … 꼭 확인했어요».',
  },
]

export const EXAM2_TOTAL = EXAM2.reduce((s, i) => s + i.points, 0) // 75
