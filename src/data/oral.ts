import type { OralSet } from './types'

/**
 * KIIP 구술 (25 points): 5-point read-aloud + 4 questions × 5 points.
 * Two interviews — A for 응시자 at the 사전평가 level, B for the 중간·종합평가
 * level (workplace, banking, rights). Every answer is graded by the learner
 * against the same rubric an examiner uses; nothing here claims to be an
 * official score.
 */
export const ORAL_SETS: OralSet[] = [
  {
    id: 'oralA',
    pair: 'set1',
    label_ko: '구술 A · 자기소개',
    label_uz: 'Og‘zaki A · O‘zim haqimda',
    topic_uz: 'Tanishuv, kundalik hayot, maqsad — 사전평가 uslubi',
    read_ko:
      '안녕하세요? 저는 우즈베키스탄에서 온 아흘리요르입니다. 지금 부산에서 대학교를 다니고 있습니다. 한국어를 더 잘하고 싶어서 매일 한 시간씩 공부합니다. 주말에는 친구들과 같이 바다에 갑니다.',
    read_uz:
      'Assalomu alaykum! Men O‘zbekistondan kelgan Ahliyorman. Hozir Pusanda universitetda o‘qiyman. Koreyschani yaxshiroq bilish uchun har kuni bir soat mashq qilaman. Dam olish kunlari do‘stlarim bilan dengizga boraman.',
    readSeconds: 45,
    questions: [
      {
        id: 'a1',
        q_ko: '한국에서 살면서 가장 힘든 점은 무엇입니까?',
        q_uz: 'Koreyada yashayotganingizda eng qiyin narsa nima?',
        tip_uz: '«처음에는 … 힘들었습니다» bilan boshlang, keyin sababini ayting. 2–3 gap yetarli.',
        model_ko:
          '처음에는 말이 빨라서 사람들 이야기를 이해하기 힘들었습니다. 그래서 매일 드라마를 보면서 듣기 연습을 했습니다. 지금은 많이 편해졌습니다.',
        model_uz:
          'Avval gaplashish tez bo‘lgani uchun odamlarni tushunish qiyin edi. Shuning uchun har kuni drama ko‘rib, tinglashni mashq qildim. Endi ancha oson.',
      },
      {
        id: 'a2',
        q_ko: '그 문제를 어떻게 해결하고 있습니까?',
        q_uz: 'Bu muammoni qanday hal qilyapsiz?',
        tip_uz: '«-아서/어서», «-(으)면서» kabi bog‘lovchilar bilan ikki harakatni bog‘lang.',
        model_ko:
          '친구들과 매일 30분씩 한국어로 이야기하고 있습니다. 모르는 단어는 수첩에 적어서 외웁니다. 요즘은 전보다 훨씬 잘 들립니다.',
        model_uz:
          'Do‘stlarim bilan har kuni 30 daqiqa koreyscha gaplashaman. Notanish so‘zlarni daftarga yozib yodlayman. Hozir avvalgidan ancha yaxshi eshitaman.',
      },
      {
        id: 'a3',
        q_ko: '이웃 사람과 마지막으로 무슨 이야기를 했습니까?',
        q_uz: 'Qo‘shnilaringiz bilan oxirgi marta nima haqida gaplashdingiz?',
        tip_uz: 'O‘tgan zamon «-았/었-» va «-아/어서» ishlatib, qisqa voqeani aytib bering.',
        model_ko:
          '지난주에 옆집 아주머니를 만나서 인사를 했습니다. 아주머니가 김치를 조금 주셔서 저는 우즈베키스탄 차를 드렸습니다. 아주머니가 아주 좋아하셨습니다.',
        model_uz:
          'O‘tgan hafta qo‘shni ayolni uchratib salomlashdim. U menga kimchi berdi, men unga o‘zbek choyini berdim. U juda xursand bo‘ldi.',
      },
      {
        id: 'a4',
        q_ko: '한국에서 이루고 싶은 목표는 무엇입니까?',
        q_uz: 'Koreyada qanday maqsadga erishmoqchisiz?',
        tip_uz: '«-(으)ㄹ 거예요» yoki «-고 싶습니다» bilan rejani aniq ayting — imtihonchi aniq javobni yaxshi ko‘radi.',
        model_ko:
          '내년까지 한국어 시험에 합격하고 싶습니다. 그리고 대학교를 졸업한 뒤에 한국 회사에서 일하면서 경험을 쌓고 싶습니다.',
        model_uz:
          'Kelasi yilga qadar koreys tili imtihonidan o‘tmoqchiman. Universitetni tugatgach, Koreya kompaniyasida ishlab tajriba orttirmoqchiman.',
      },
    ],
  },
  {
    id: 'oralB',
    pair: 'set2',
    label_ko: '구술 B · 회사 생활',
    label_uz: 'Og‘zaki B · Ish hayoti',
    topic_uz: 'Ishxona, maosh, huquqlar — 중간·종합평가 uslubi',
    read_ko:
      '우리 회사는 다음 주부터 아침 회의를 9시에 시작합니다. 회의에 늦으면 하루 업무 계획을 혼자 세워야 합니다. 회의 자료는 전날 퇴근 전까지 팀장님께 보내 주십시오. 회의가 끝난 뒤에는 반드시 회의실 불을 꺼 주세요.',
    read_uz:
      'Kompaniyamiz kelasi haftadan ertalabki yig‘ilishni 9 da boshlaydi. Yig‘ilishga kech qolsangiz, kunlik ish rejasini o‘zingiz tuzishingiz kerak. Yig‘ilish materiallarini oldingi kun ish tugashidan oldin bo‘lim boshlig‘iga yuboring. Yig‘ilishdan keyin yig‘ilish xonasining chirog‘ini albatta o‘chiring.',
    readSeconds: 45,
    questions: [
      {
        id: 'b1',
        q_ko: '회사에서 일할 때 가장 중요한 것이 무엇이라고 생각합니까?',
        q_uz: 'Sizningcha, ishda eng muhim narsa nima?',
        tip_uz: '«-(ㄴ/는)다고 생각합니다» bilan fikringizni ayting va «왜냐하면» yoki «-기 때문에» bilan sabab qo‘shing.',
        model_ko:
          '저는 약속을 지키는 것이 가장 중요하다고 생각합니다. 회사에서는 여러 사람이 함께 일하기 때문에 시간을 잘 지키고 연락을 자주 해야 합니다.',
        model_uz:
          'Menimcha, va’daga vafo qilish eng muhim. Kompaniyada ko‘p odam birga ishlaydi, shuning uchun vaqtga rioya qilib, tez-tez aloqada bo‘lish kerak.',
      },
      {
        id: 'b2',
        q_ko: '한국 회사와 자기 나라 회사의 다른 점은 무엇입니까?',
        q_uz: 'Koreya kompaniyasi bilan o‘z yurtingiz kompaniyasining farqi nima?',
        tip_uz: '«-지만», «반면에» bilan ikki tomonni qiyoslang. Bitta aniq misol bering.',
        model_ko:
          '제 나라에서는 나이가 많은 사람을 이름으로 부르지만, 한국에서는 직함을 붙여서 부릅니다. 또 한국 회사는 회의 시간을 정확하게 지키는 편입니다.',
        model_uz:
          'Mening yurtimda kattalarni ismi bilan chaqirishadi, Koreyada esa lavozim nomi bilan. Koreya kompaniyalari yig‘ilish vaqtiga aniq rioya qiladi.',
      },
      {
        id: 'b3',
        q_ko: '월급을 받으면 어떻게 사용합니까?',
        q_uz: 'Maosh olganingizda uni qanday ishlatasiz?',
        tip_uz: 'Tartibni «먼저 … 그리고 …» bilan ayting. Raqam yoki foiz qo‘shsangiz, javob boyroq ko‘rinadi.',
        model_ko:
          '월급을 받으면 먼저 월세와 공과금을 냅니다. 그리고 남은 돈의 절반은 저축하고, 조금은 고향에 계신 부모님께 보내 드립니다.',
        model_uz:
          'Maosh olgach, avval uy ijarasi va kommunal to‘lovlarni to‘layman. Qolgan pulning yarmini jamg‘arib, ozgina qismini vatanimdagi ota-onamga yuboraman.',
      },
      {
        id: 'b4',
        q_ko: '외국인 근로자가 꼭 알아야 할 권리는 무엇이라고 생각합니까?',
        q_uz: 'Sizningcha, chet ellik ishchi qanday huquqlarni albatta bilishi kerak?',
        tip_uz: 'Aniq huquq nomini ayting (임금, 연차, 산재보험) — imtihonchi bilimni shu yerda tekshiradi.',
        model_ko:
          '임금을 매달 정해진 날에 받을 권리와 쉬는 날에 대한 권리를 꼭 알아야 합니다. 그리고 일하다가 다치면 산재보험으로 치료를 받을 수 있다는 것도 알아야 합니다.',
        model_uz:
          'Har oy belgilangan kunda maosh olish va dam olish huquqini bilish shart. Ishlab turib jarohatlansa, 산재보험 hisobidan davolanish mumkinligini ham bilish kerak.',
      },
    ],
  },
]

export const oralOf = (id: 'oralA' | 'oralB'): OralSet =>
  ORAL_SETS.find((s) => s.id === id) ?? ORAL_SETS[0]

export const READ_POINTS = 5
export const QUESTION_POINTS = 5
export const ORAL_TOTAL = 25
