/**
 * KIIP 구술 rubric coach — what a 3/5 (adequate) answer and a 5/5 (near-native) answer look like
 * for each prompt in `data/oral.ts`, and the exact levers that move one to the other.
 *
 * The scoring pattern comes from the official rubric and from what examinees report: a fluent,
 * correct but short answer earns about 3/5; the top band goes to answers that use indirect speech
 * (간접화법: -다고 합니다 / -ㄴ다고 하니), connect sentences (-는데요, -며서, -아/어서) and carry
 * concrete vocabulary. Every Korean line below was written for this app.
 */

export interface RubricBand {
  /** What the examinee says — the 3/5 model answer. */
  adequate_ko: string
  adequate_uz: string
  adequate_en: string
  /** The 5/5 model answer: the same content lifted with indirect speech and connectors. */
  native_ko: string
  native_uz: string
  native_en: string
  /** Concrete levers that lift an answer from 3 to 5. */
  checklist: { uz: string; en: string }[]
}

export const ORAL_RUBRIC: Record<string, RubricBand> = {
  'read:oralA': {
    adequate_ko: '',
    adequate_uz:
      "3/5 — matnni oxirigacha o‘qib bo‘ldi, lekin sekin, 2–3 joyda to‘xtab qoldi; talaffuz tushunarli.",
    adequate_en:
      '3/5 — the passage is finished but slowly, with two or three stops; pronunciation is still clear.',
    native_ko: '',
    native_uz:
      "5/5 — tabiiy tezlikda, gap oxirida ohangni tushirib, vergul joylarida to‘g‘ri pauza qilib o‘qiydi.",
    native_en:
      '5/5 — natural pace, falling intonation at the end of sentences and proper pauses at commas.',
    checklist: [
      { uz: 'Matnni 3 marta ovoz chiqarib o‘qing — so‘zni emas, gapni butun o‘qing.', en: 'Read the passage aloud three times — read whole sentences, not word by word.' },
      { uz: 'Pauzani vergulda qiling; gap oxirini tushirib tugating.', en: 'Pause at commas; let your voice fall at the end of a sentence.' },
      { uz: 'Sezaish qiyin bo‘lsa ham sekin va aniq o‘qish 4 ballga yetadi — urg‘u emas, tushunarlilik baholanadi.', en: 'Slow but clear earns 4 — the examiner scores clarity, not accent.' },
    ],
  },
  a2: {
    adequate_ko: '도서관은 월요일에 문을 닫습니다. 책은 2주 안에 반납해야 합니다.',
    adequate_uz:
      "3/5 — ikkala savolga to‘g‘ri va tugal gap bilan javob berdi. Xato yo‘q, lekin matndagi tafsilot qo‘shilmadi.",
    adequate_en:
      '3/5 — both questions answered with correct, complete sentences. No errors, but no detail from the notice.',
    native_ko:
      '안내문에 따르면 시립도서관은 매주 월요일에 문을 닫고, 화요일부터 일요일까지 오전 9시부터 오후 6시까지 운영한다고 합니다. 그리고 빌린 책은 2주 안에 반납해야 하며, 한 번만 연장할 수 있다고 하니 참고하시면 좋을 것 같습니다.',
    native_uz:
      "5/5 — «안내문에 따르면 … -다고 합니다» bilan boshladi, ikki savolni bog‘ladi va e’londagi tafsilotni (9–6, bir marta uzaytirish) qo‘shdi.",
    native_en:
      '5/5 — opens with «안내문에 따르면 … -다고 합니다», links both answers and adds detail from the notice (9–6, one renewal).',
    checklist: [
      { uz: 'Ikki savolga alohida javob bering — birini tashlab ketmang.', en: 'Answer both questions separately — never leave one out.' },
      { uz: '«안내문에 따르면 … -다고 합니다» (간접화법) bilan boshlang.', en: 'Start with «안내문에 따르면 … -다고 합니다» (indirect speech).' },
      { uz: 'E’londan bitta qo‘shimcha tafsilot qo‘shing: vaqt, shart yoki istisno.', en: 'Add one detail from the notice: a time, a condition or an exception.' },
    ],
  },
  a3: {
    adequate_ko:
      '안녕하십니까? 저는 우즈베키스탄에서 온 아지자입니다. 안산에 살고 있습니다. 한국어를 공부하고 있습니다. 한국 회사에서 일하고 싶습니다.',
    adequate_uz:
      "3/5 — to‘rt punkt to‘g‘ri ayting, gaplar tugal. Lekin gaplar bir-biriga bog‘lanmagan va sabab yo‘q.",
    adequate_en:
      '3/5 — the four points are all there in complete sentences. But the sentences are not linked and there is no reason.',
    native_ko:
      '안녕하십니까? 저는 우즈베키스탄에서 온 아지자라고 합니다. 지금 안산에 살면서 한국어 학원에서 공부하고 있는데요, 내년까지 한국어 시험에 합격해서 한국 회사에서 일하는 것이 제 목표입니다. 사람들과 이야기하는 것을 좋아해서 마케팅 분야에서 일하고 싶다고 생각하고 있습니다.',
    native_uz:
      "5/5 — «-고 있는데요», «-는 것이 제 목표입니다» va «-아서 … -고 싶다고 생각하고 있습니다» bilan gaplarni bog‘lab, o‘z sababini qo‘shdi.",
    native_en:
      '5/5 — links the sentences with «-고 있는데요», «-는 것이 제 목표입니다» and «-아서 … -고 싶다고 생각하고 있습니다», and adds a reason.',
    checklist: [
      { uz: 'To‘rt punktni tartib bilan ayting: ism → joy → o‘qish → maqsad.', en: 'Say the four points in order: name → place → study → goal.' },
      { uz: '«-고 있는데요» bilan keyingi gapga ulang.', en: 'Link to the next sentence with «-고 있는데요».' },
      { uz: 'Oxirida sabab qo‘shing: «…을/를 좋아해서 …고 싶습니다».', en: 'Add a reason at the end: «…을/를 좋아해서 …고 싶습니다».' },
    ],
  },
  a4: {
    adequate_ko:
      '비가 오는 날입니다. 두 사람이 버스 정류장에서 버스를 기다리고 있습니다. 한 사람은 우산을 쓰고 있습니다.',
    adequate_uz:
      "3/5 — rasm to‘g‘ri tasvirlandi: holat, odamlar, bitta tafsilot. Taxmin va ikkinchi tafsilot yo‘q.",
    adequate_en:
      '3/5 — the picture is described correctly: the scene, the people and one detail. No guess and no second detail.',
    native_ko:
      '비가 내리는 날입니다. 두 사람이 버스 정류장에서 버스를 기다리고 있는데, 한 사람은 우산을 쓰고 있고 다른 사람은 가방을 들고 있습니다. 버스가 곧 도착할 것 같아서 다들 버스 쪽을 바라보고 있습니다.',
    native_uz:
      "5/5 — «-고 있는데», «-고 있고» bilan ikki odamni solishtirdi va oxirida «-을 것 같아서» bilan taxmin qo‘shdi.",
    native_en:
      '5/5 — compares the two people with «-고 있는데» / «-고 있고» and ends with a guess using «-을 것 같아서».',
    checklist: [
      { uz: 'Uch qadam: holat → kim nima qilyapti → tafsilot.', en: 'Three steps: scene → who is doing what → a detail.' },
      { uz: 'Ikki odamni «-고 있고» bilan solishtiring.', en: 'Compare the two people with «-고 있고».' },
      { uz: 'Oxirida taxmin qiling: «…을/ㄹ 것 같습니다».', en: 'Guess at the end: «…을/ㄹ 것 같습니다».' },
    ],
  },
  a5: {
    adequate_ko: '설날은 음력 1월 1일입니다. 가족이 모여서 세배를 합니다. 그리고 떡국을 먹습니다.',
    adequate_uz:
      "3/5 — kartadagi uch fakt ham aytildi, gaplar to‘g‘ri. Lekin faktlar bir-biriga bog‘lanmagan va shaxsiy fikr yo‘q.",
    adequate_en:
      '3/5 — all three facts are said correctly. But they are not linked and there is no personal view.',
    native_ko:
      '설날은 음력 1월 1일로, 새해 첫날에 가족이 모두 모여 어른께 세배를 한다고 합니다. 그리고 떡국을 먹으면서 새해 인사를 나누는데요, 저는 설날마다 고향에 계신 부모님이 더 생각이 납니다. 그래서 다음 설날에는 꼭 고향에 가고 싶습니다.',
    native_uz:
      "5/5 — «-다고 합니다», «-으면서», «-는데요» bilan faktlarni bog‘ladi va oxirida o‘z hissiyotini qo‘shdi.",
    native_en:
      '5/5 — links the facts with «-다고 합니다», «-으면서» and «-는데요», then closes with a personal feeling.',
    checklist: [
      { uz: 'Kartadagi uch faktni bitta umumiy gap bilan bog‘lang.', en: 'Tie the three card facts into one linked answer.' },
      { uz: '«-다고 합니다» va «-으면서» ishlatib, gaplarni uzaytiring.', en: 'Lengthen the sentences with «-다고 합니다» and «-으면서».' },
      { uz: 'Oxirida o‘z fikringizni qo‘shing: «저는 …고 싶습니다».', en: 'End with your own view: «저는 …고 싶습니다».' },
    ],
  },
  'read:oralB': {
    adequate_ko: '',
    adequate_uz:
      "3/5 — e’lon oxirigacha o‘qildi, lekin sekin va ikki-uch joyda to‘xtash bor; mazmun tushunarli.",
    adequate_en:
      '3/5 — the notice is read to the end but slowly, with two or three stops; the meaning is clear.',
    native_ko: '',
    native_uz:
      "5/5 — rasmiy e’lon ohangida, «보내 주십시오» kabi buyruq gaplarni to‘g‘ri urg‘u bilan, tabiiy tempda o‘qiydi.",
    native_en:
      '5/5 — reads in a formal notice tone, stressing imperatives such as «보내 주십시오», at a natural pace.',
    checklist: [
      { uz: '«-아/어 주십시오» gaplarida ohangni biroz ko‘tarib, talabni ajratib o‘qing.', en: 'Lift the tone slightly on «-아/어 주십시오» so the instruction stands out.' },
      { uz: 'Bir nafasda bir gap — vergulda qisqa pauza.', en: 'One breath per sentence — a short pause at each comma.' },
      { uz: 'Raqamlarni (9시, 전날) aniq va sekinroq ayting.', en: 'Say numbers (9시, 전날) clearly and a little slower.' },
    ],
  },
  b2: {
    adequate_ko:
      '회의실은 사내 앱으로 예약합니다. 하루 전까지 예약해야 합니다. 회의가 끝나면 불을 끄고 문을 닫아야 합니다.',
    adequate_uz:
      "3/5 — savollarga to‘g‘ri javob berdi, «-아/어야 합니다» to‘g‘ri ishlatildi. Tafsilot va rasmiy bog‘lovlar yo‘q.",
    adequate_en:
      '3/5 — both answers are right and «-아/어야 합니다» is used correctly. No detail and no formal linking.',
    native_ko:
      '공지문에 따르면 회의실 예약은 사내 앱으로 하며, 하루 전까지 예약해야 한다고 합니다. 그리고 회의가 끝난 뒤에는 불을 끄고 문을 닫아야 합니다. 회의 자료도 전날까지 팀장님께 보내야 한다고 하니 잊지 않는 것이 좋겠습니다.',
    native_uz:
      "5/5 — «공지문에 따르면», «-하며», «-는다고 하니» bilan rasmiy uslubda bog‘ladi va uchinchi talabni ham qo‘shdi.",
    native_en:
      '5/5 — links formally with «공지문에 따르면», «-하며» and «-는다고 하니», and adds the third requirement (materials).',
    checklist: [
      { uz: 'Ikki savolga alohida javob bering va «-아/어야 합니다» bilan majburiyatni ayting.', en: 'Answer each question and state the obligation with «-아/어야 합니다».' },
      { uz: '«공지문에 따르면 … -는다고 합니다» bilan boshlang.', en: 'Open with «공지문에 따르면 … -는다고 합니다».' },
      { uz: 'E’londagi uchinchi talabni ham eslatib o‘ting.', en: 'Mention the third requirement from the notice as well.' },
    ],
  },
  b3: {
    adequate_ko:
      '안녕하십니까? 저는 대학교에서 경영학을 공부하고 있는 아지자입니다. 저는 사람들과 이야기하는 것을 잘합니다. 앞으로 한국 회사에서 마케팅 업무를 하고 싶습니다.',
    adequate_uz:
      "3/5 — ish joyidagi tanishuv to‘g‘ri qurildi: kim, nima qiladi, maqsad. Misol va sabab yo‘q.",
    adequate_en:
      '3/5 — the workplace introduction is built correctly: who, what, goal. No example and no reason.',
    native_ko:
      '안녕하십니까? 저는 대학교에서 경영학을 공부하고 있는 아지자라고 합니다. 사람들과 이야기하는 일을 좋아하고 새로운 것을 빨리 배우는 편이라서, 앞으로 한국 회사에서 마케팅 업무를 하면서 경험을 쌓고 싶습니다. 특히 고객의 이야기를 듣고 제품을 소개하는 일을 잘할 수 있다고 생각합니다.',
    native_uz:
      "5/5 — «-라고 합니다», «-는 편이라서», «-면서» va «-할 수 있다고 생각합니다» bilan kuchli tomonini misol bilan ko‘rsatdi.",
    native_en:
      '5/5 — uses «-라고 합니다», «-는 편이라서», «-면서» and «-할 수 있다고 생각합니다» to back a strength with an example.',
    checklist: [
      { uz: 'Uch punkt: nima qilasiz → nimani yaxshi bilasiz → maqsad.', en: 'Three points: what you do → what you are good at → your aim.' },
      { uz: 'Kuchli tomonni sabab bilan ayting: «…을 좋아하고 …이라서».', en: 'Give a reason for the strength: «…을 좋아하고 …이라서».' },
      { uz: 'Aniq bir misol qo‘shing: «특히 …을 잘할 수 있다고 생각합니다».', en: 'Add a concrete example: «특히 …을 잘할 수 있다고 생각합니다».' },
    ],
  },
  b4: {
    adequate_ko:
      '점심시간입니다. 사람들이 사무실에서 도시락을 먹고 있습니다. 한 사람은 커피를 마시고 있습니다.',
    adequate_uz:
      "3/5 — rasm to‘g‘ri tasvirlandi, lekin atigi ikkita tafsilot bor va taxmin yo‘q.",
    adequate_en:
      '3/5 — the picture is described correctly, but with only two details and no guess.',
    native_ko:
      '지금은 점심시간이라서 사무실에 사람들이 모여 도시락을 먹고 있는데, 한 사람은 커피를 마시고 있고 두 사람은 이야기를 나누고 있습니다. 점심시간이 짧아서 조금 바쁘게 먹고 있는 것 같습니다.',
    native_uz:
      "5/5 — «-이라서», «-고 있는데», «-고 있고» bilan sahnani bog‘lab, barcha odamlarni qamrab oldi va taxmin qo‘shdi.",
    native_en:
      '5/5 — links the scene with «-이라서», «-고 있는데», «-고 있고», covers everyone and adds a guess.',
    checklist: [
      { uz: 'Joy va vaqtni ayting: «지금은 점심시간이라서 사무실입니다».', en: 'Name the place and time: «지금은 점심시간이라서 사무실입니다».' },
      { uz: 'Har bir odamni sanang: 한 사람은 …, 두 사람은 …', en: 'Account for everyone: 한 사람은 …, 두 사람은 …' },
      { uz: 'Oxirida sabab + taxmin: «…아서/어서 …것 같습니다».', en: 'End with reason + guess: «…아서/어서 …것 같습니다».' },
    ],
  },
  b5: {
    adequate_ko:
      '한국 회사에서는 직함으로 부릅니다. 예를 들어 김 과장님, 이 대리님처럼 부릅니다. 나이가 많아도 직함을 먼저 생각합니다.',
    adequate_uz:
      "3/5 — kartadagi uch fakt va bitta yaxshi misol aytildi. Amaliy maslahat va rasmiy uslub yo‘q.",
    adequate_en:
      '3/5 — the three facts and one good example are there. No practical advice and no formal register.',
    native_ko:
      '한국 회사에서는 보통 직함으로 부르는데, 예를 들어 김 과장님, 이 대리님처럼 부른다고 합니다. 나이가 많더라도 회사에서는 직함을 먼저 생각하는 분위기라서, 새로 온 사람은 직함을 빨리 외우는 것이 좋습니다. 회식 자리에서도 직함을 그대로 쓴다고 하니 기억해 두면 도움이 될 것 같습니다.',
    native_uz:
      "5/5 — «-다고 합니다», «-더라도», «-는 것이 좋습니다» va «-해 두면 도움이 될 것 같습니다» bilan maslahat berdi.",
    native_en:
      '5/5 — gives advice with «-다고 합니다», «-더라도», «-는 것이 좋습니다» and «-해 두면 도움이 될 것 같습니다».',
    checklist: [
      { uz: 'Faktlarni misol bilan ayting: «예를 들어 김 과장님처럼 …».', en: 'Give the facts with an example: «예를 들어 김 과장님처럼 …».' },
      { uz: '«-다고 합니다» bilan kartadagi ma’lumotni uzating.', en: 'Report the card facts with «-다고 합니다».' },
      { uz: 'Amaliy maslahat bilan tugating: «새로 온 사람은 …는 것이 좋습니다».', en: 'Finish with practical advice: «새로 온 사람은 …는 것이 좋습니다».' },
    ],
  },
}

/** The general rubric: what each band means on the 0–5 scale the examiner uses. */
export const RUBRIC_BANDS: { score: number; label_uz: string; label_en: string; note_uz: string; note_en: string }[] = [
  {
    score: 3,
    label_uz: '3/5 · yetarli (adequate)',
    label_en: '3/5 · adequate',
    note_uz: "To‘g‘ri, tugal, xatosiz javob — imtihonchilar ko‘pchilikka shu bahoni beradi.",
    note_en: 'A correct, complete answer with no errors — the usual score for a solid response.',
  },
  {
    score: 5,
    label_uz: '5/5 · tabiiy (near-native)',
    label_en: '5/5 · near-native',
    note_uz: 'Deyarli ona tilida so‘zlashuvchi kabi: 간접화법, bog‘lovchilar, aniq so‘z boyligi.',
    note_en: 'Almost like a native speaker: indirect speech, connectors, concrete vocabulary.',
  },
]

/** Read the rubric for any oral prompt by its id (e.g. «a2», «b5»). */
export const rubricOf = (taskId: string): RubricBand | null => ORAL_RUBRIC[taskId] ?? null
export const readRubricOf = (setId: 'oralA' | 'oralB'): RubricBand | null => ORAL_RUBRIC[`read:${setId}`] ?? null
