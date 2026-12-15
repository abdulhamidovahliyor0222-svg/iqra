import type { OralSet } from './types'

/**
 * KIIP 구술 (25 points) — the five task types the real interview uses:
 *   1 소리 내어 읽기   2 질의응답   3 자기소개   4 그림 보고 말하기   5 문화 카드 설명
 * 5 points each. Two interviews: A at 사전평가 level, B at 중간·종합평가 level
 * (workplace, housing, rights). Every passage, question, model answer and Uzbek
 * line was written for this app — nothing is copied from a textbook or an item bank.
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
    tasks: [
      {
        id: 'a2',
        kind: 'qa',
        label_ko: '질의응답',
        label_uz: 'Matn bo‘yicha savol-javob',
        prompt_ko: '안내문을 읽고 두 질문에 답하세요. 도서관은 언제 문을 닫습니까? 책은 언제까지 반납해야 합니까?',
        prompt_uz: 'E’lonni o‘qib, ikki savolga javob bering: kutubxona qachon yopiladi? Kitobni qachongacha qaytarish kerak?',
        text_ko:
          '시립도서관 안내\n시립도서관은 월요일에 문을 닫습니다. 화요일부터 일요일까지 오전 9시부터 오후 6시까지 이용할 수 있습니다. 빌린 책은 2주 안에 반납해야 하고, 한 번만 연장할 수 있습니다.',
        text_uz:
          'Shahar kutubxonasi e’loni: dushanba kuni yopiq. Seshanbadan yakshanbagacha ertalab 9 dan kechki 6 gacha ishlaydi. Olingan kitobni 2 hafta ichida qaytarish kerak, faqat bir marta uzaytirish mumkin.',
        tip_uz:
          'Ikkala savolga ham javob bering: «월요일에 문을 닫습니다» va «2주 안에 반납해야 합니다». «안내문에 따르면» bilan boshlash rasmiy eshitiladi.',
        model_ko:
          '안내문에 따르면 시립도서관은 월요일에 문을 닫습니다. 그리고 빌린 책은 2주 안에 반납해야 합니다. 한 번만 연장할 수 있습니다.',
        model_uz:
          'E’longa ko‘ra, kutubxona dushanba kuni yopiladi. Kitobni 2 hafta ichida qaytarish kerak, faqat bir marta uzaytirish mumkin.',
        seconds: 60,
      },
      {
        id: 'a3',
        kind: 'intro',
        label_ko: '자기소개',
        label_uz: 'O‘zini tanishtirish',
        prompt_ko: '자기소개를 해 보세요. 이름, 사는 곳, 공부하는 것, 앞으로의 목표를 말하세요.',
        prompt_uz: 'O‘zingizni tanishtiring: ismingiz, yashaydigan joyingiz, o‘qishingiz va kelajak maqsadingiz.',
        bullets_ko: ['이름과 나이', '사는 곳 (부산 대연동)', '공부하는 것 (국제경영)', '앞으로의 목표 (한국 회사에서 일하기)'],
        bullets_uz: ['Ism va yosh', 'Yashash joyi (Pusan, Daeyeon-dong)', 'O‘qish (xalqaro biznes)', 'Kelajak maqsadi (Koreya kompaniyasida ishlash)'],
        tip_uz: 'To‘rt punktni tartib bilan ayting: «저는 …입니다» → «…에 살고 있습니다» → «…을/를 공부하고 있습니다» → «…고 싶습니다».',
        model_ko:
          '안녕하십니까? 저는 우즈베키스탄에서 온 아흘리요르입니다. 부산 대연동에 살고 있습니다. 지금 경성대학교에서 국제경영을 공부하고 있습니다. 내년까지 한국어 시험에 합격해서 한국 회사에서 일하고 싶습니다.',
        model_uz:
          'Assalomu alaykum! Men O‘zbekistondan kelgan Ahliyorman. Pusanda, Daeyeon-dongda yashayman. Hozir Kyungsung universitetida xalqaro biznesni o‘qiyman. Kelasi yilgacha koreys tili imtihonidan o‘tib, Koreya kompaniyasida ishlamoqchiman.',
        seconds: 60,
      },
      {
        id: 'a4',
        kind: 'picture',
        label_ko: '그림 보고 말하기',
        label_uz: 'Rasmga qarab gapirish',
        prompt_ko: '그림을 보고, 사람들이 무엇을 하고 있는지 말해 보세요.',
        prompt_uz: 'Rasmga qarab, odamlar nima qilayotganini ayting.',
        scene: 'bus_stop',
        keywords: [
          { ko: '버스 정류장', uz: 'avtobus bekati' },
          { ko: '버스를 기다리다', uz: 'avtobus kutmoq' },
          { ko: '우산을 쓰다', uz: 'soyabon tutmoq' },
          { ko: '비가 오다', uz: 'yomg‘ir yog‘moq' },
        ],
        tip_uz:
          'Uch qadam: (1) umumiy holat — «비가 오는 날입니다», (2) kim nima qilyapti — «두 사람이 버스를 기다리고 있습니다», (3) tafsilot — «한 사람은 우산을 쓰고 있습니다».',
        model_ko:
          '비가 오는 날입니다. 두 사람이 버스 정류장에서 버스를 기다리고 있습니다. 한 사람은 우산을 쓰고 있고, 다른 사람은 가방을 들고 있습니다. 버스가 곧 도착할 것 같습니다.',
        model_uz:
          'Yomg‘irli kun. Ikki kishi avtobus bekatida avtobus kutmoqda. Biri soyabon tutgan, ikkinchisi sumka ko‘targan. Avtobus tez orada keladiganga o‘xshaydi.',
        seconds: 60,
      },
      {
        id: 'a5',
        kind: 'culture',
        label_ko: '문화 카드 설명',
        label_uz: 'Madaniyat kartasini tushuntirish',
        prompt_ko: '문화 카드를 보고, 설날에 대해 설명해 보세요.',
        prompt_uz: 'Madaniyat kartasini ko‘rib, 설날 (Koreys yangi yili) haqida tushuntiring.',
        facts_ko: ['음력 1월 1일', '가족이 모여서 세배를 한다', '떡국을 먹는다'],
        facts_uz: ['Qamariy 1-oyning 1-kuni', 'Oila yig‘ilib ta’zim qiladi (세배)', 'Tteokguk oshini yeydi'],
        tip_uz:
          'Kartadagi uch faktni o‘z gapingiz bilan bog‘lang: «설날은 …입니다. 그래서 가족이 …». Oxirida o‘z fikringizni qo‘shing: «저는 설날에 고향에 가고 싶습니다».',
        model_ko:
          '설날은 음력 1월 1일입니다. 그래서 가족이 모두 모여서 어른께 세배를 합니다. 그리고 떡국을 먹으면서 새해 인사를 나눕니다. 저는 설날에 고향에 계신 부모님을 만나고 싶습니다.',
        model_uz:
          '설날 — qamariy 1-oyning 1-kuni. Shuning uchun butun oila yig‘ilib oqsoqollarga ta’zim qiladi. Tteokguk yeb, yangi yil tilaklarini aytishadi. Men 설날da vatanimdagi ota-onamni ko‘rishni xohlayman.',
        seconds: 60,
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
    tasks: [
      {
        id: 'b2',
        kind: 'qa',
        label_ko: '질의응답',
        label_uz: 'Matn bo‘yicha savol-javob',
        prompt_ko: '공지문을 읽고 두 질문에 답하세요. 회의실은 어떻게 예약합니까? 회의가 끝나면 무엇을 해야 합니까?',
        prompt_uz: 'E’lonni o‘qib ikki savolga javob bering: yig‘ilish xonasi qanday band qilinadi? Yig‘ilishdan keyin nima qilish kerak?',
        text_ko:
          '회사 공지\n다음 주부터 회의실 예약은 사내 앱으로 합니다. 예약은 하루 전까지 해야 하고, 회의가 끝나면 불을 끄고 문을 닫아야 합니다. 회의 자료는 회의 전날까지 팀장님께 보내 주십시오.',
        text_uz:
          'Kompaniya e’loni: kelasi haftadan yig‘ilish xonasi kompaniya ilovasi orqali band qilinadi. Band qilish bir kun oldin qilinishi kerak, yig‘ilishdan keyin chiroqni o‘chirib, eshikni yopish kerak. Materiallarni yig‘ilishdan bir kun oldin bo‘lim boshlig‘iga yuboring.',
        tip_uz:
          'Ikkala savolga alohida javob bering va «-아/어야 합니다» bilan majburiyatni ayting: «앱으로 예약해야 합니다», «불을 꺼야 합니다».',
        model_ko:
          '공지문에 따르면 회의실은 사내 앱으로 예약합니다. 예약은 하루 전까지 해야 합니다. 그리고 회의가 끝나면 불을 끄고 문을 닫아야 합니다. 자료는 회의 전날까지 팀장님께 보내야 합니다.',
        model_uz:
          'E’longa ko‘ra yig‘ilish xonasi kompaniya ilovasi orqali band qilinadi. Bir kun oldin band qilish kerak. Yig‘ilishdan keyin chiroqni o‘chirib, eshikni yopish kerak. Materiallarni bir kun oldin bo‘lim boshlig‘iga yuborish kerak.',
        seconds: 60,
      },
      {
        id: 'b3',
        kind: 'intro',
        label_ko: '자기소개',
        label_uz: 'Ish bo‘yicha o‘zini tanishtirish',
        prompt_ko: '회사에서 자기소개를 해 보세요. 하는 일, 잘하는 것, 회사에서의 목표를 말하세요.',
        prompt_uz: 'Ish joyida o‘zingizni tanishtiring: nima qilasiz, nimani yaxshi bilasiz, kompaniyadagi maqsadingiz.',
        bullets_ko: ['하는 일 (공부 · 인턴 경험)', '잘하는 것 (사람들과 이야기하기, 빨리 배우기)', '회사에서의 목표 (마케팅 경험 쌓기)'],
        bullets_uz: ['Nima qilaman (o‘qish · stajirovka)', 'Nimani yaxshi bilaman (muloqot, tez o‘rganish)', 'Kompaniyadagi maqsad (marketing tajribasi)'],
        tip_uz: '«저는 …을/를 잘합니다», «앞으로 …고 싶습니다» — ikki shakl bilan kuchli va maqsadli javob chiqadi.',
        model_ko:
          '안녕하십니까? 저는 대학교에서 국제경영을 공부하고 있는 아흘리요르입니다. 사람들과 이야기하는 일을 잘하고, 새로운 것을 빨리 배웁니다. 앞으로 한국 회사에서 마케팅 업무를 하면서 경험을 쌓고 싶습니다.',
        model_uz:
          'Assalomu alaykum! Men universitetda xalqaro biznes o‘qiyotgan Ahliyorman. Odamlar bilan muloqot qilishni yaxshi bilaman va yangi narsalarni tez o‘rganaman. Kelajakda Koreya kompaniyasida marketing bilan shug‘ullanib tajriba orttirmoqchiman.',
        seconds: 60,
      },
      {
        id: 'b4',
        kind: 'picture',
        label_ko: '그림 보고 말하기',
        label_uz: 'Rasmga qarab gapirish',
        prompt_ko: '그림을 보고, 점심시간에 무슨 일이 일어나고 있는지 말해 보세요.',
        prompt_uz: 'Rasmga qarab, tushlik vaqtida nima bo‘layotganini ayting.',
        scene: 'office',
        keywords: [
          { ko: '사무실', uz: 'ofis' },
          { ko: '점심시간', uz: 'tushlik vaqti' },
          { ko: '도시락을 먹다', uz: 'tushlik qutisidan yemoq' },
          { ko: '이야기하다', uz: 'suhbatlashmoq' },
        ],
        tip_uz:
          'Joyni ayting, keyin odamlarni: «사무실입니다. 세 사람이 도시락을 먹고 있습니다». Oxirida taxmin qo‘shing: «점심시간이 짧아서 바쁘게 먹고 있습니다».',
        model_ko:
          '점심시간입니다. 사람들이 사무실에 모여서 도시락을 먹고 있습니다. 한 사람은 커피를 마시고, 두 사람은 이야기를 하고 있습니다. 점심시간이 짧아서 조금 바쁘게 먹고 있습니다.',
        model_uz:
          'Tushlik vaqti. Odamlar ofisda yig‘ilib tushlik qutilaridan yemoqda. Biri kofe ichyapti, ikki kishi suhbatlashyapti. Tushlik qisqa bo‘lgani uchun biroz shoshib yeyishyapti.',
        seconds: 60,
      },
      {
        id: 'b5',
        kind: 'culture',
        label_ko: '문화 카드 설명',
        label_uz: 'Madaniyat kartasini tushuntirish',
        prompt_ko: '문화 카드를 보고, 한국 회사의 직함과 호칭에 대해 설명해 보세요.',
        prompt_uz: 'Madaniyat kartasini ko‘rib, Koreya kompaniyalarida lavozim va murojaat haqida tushuntiring.',
        facts_ko: ['회사에서는 직함으로 부른다 (김 과장님, 이 대리님)', '나이가 많아도 직함을 먼저 생각한다', '회식 자리에서도 직함을 쓴다'],
        facts_uz: ['Ishda lavozim bilan chaqirishadi (Kim gwajang-nim)', 'Yoshi katta bo‘lsa ham avval lavozim', 'Kechki ovqatda ham lavozim ishlatiladi'],
        tip_uz:
          'Faktlarni misol bilan bering: «예를 들어 김 과장님처럼 부릅니다». Oxirida amaliy maslahat: «새로 온 사람은 직함을 빨리 외워야 합니다».',
        model_ko:
          '한국 회사에서는 보통 직함으로 부릅니다. 예를 들어 «김 과장님», «이 대리님»처럼 부릅니다. 나이가 많아도 회사에서는 직함을 먼저 생각합니다. 그래서 새로 온 사람은 직함을 빨리 외우는 것이 좋습니다.',
        model_uz:
          'Koreya kompaniyalarida odatda lavozim bilan murojaat qilishadi. Masalan, «Kim gwajang-nim», «Li daeri-nim». Yoshi katta bo‘lsa ham ishda avval lavozim hisobga olinadi. Shuning uchun yangi kelgan odam lavozimlarni tez yodlashi kerak.',
        seconds: 60,
      },
    ],
  },
]

export const oralOf = (id: 'oralA' | 'oralB'): OralSet =>
  ORAL_SETS.find((s) => s.id === id) ?? ORAL_SETS[0]

export const READ_POINTS = 5
export const TASK_POINTS = 5
/** five tasks × 5 points */
export const ORAL_TOTAL = 25
