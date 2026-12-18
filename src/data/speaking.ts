import type { SpeakingPrompt } from './types'

/**
 * KIIP 구술 (oral) practice. The real 사전평가 oral section is 5-point read-aloud +
 * 20-point follow-up; every screen that scores it is labelled «taxminiy» (approximate),
 * because examiners grade intelligibility, not accent.
 */
export const SPEAKING: SpeakingPrompt[] = [
  {
    id: 's1',
    kind: 'read',
    label_ko: '읽기 · 5점',
    label_uz: 'O‘qib berish · 5 ball',
    prompt_ko: '다음을 소리 내어 읽으세요.',
    prompt_uz: 'Quyidagi matnni ovoz chiqarib o‘qing.',
    lines: [
      '안녕하세요? 저는 우즈베키스탄에서 온 아지자입니다.',
      '지금 한국에서 대학교를 다니고 있습니다.',
      '한국어를 더 잘하고 싶어서 매일 한 시간씩 공부합니다.',
      '주말에는 친구들과 같이 공원에 갑니다.',
    ],
    points: 5,
    corrections: [
      {
        from_ko: '저는 우즈베키스탄에서 온 아지자입니다.',
        to_ko: '저는 우즈베키스탄에서 온 학생입니다.',
        why_uz: 'O‘z ismingizni aytsangiz: «…에서 온 [ism]입니다». «-에서 온» — «…dan kelgan».',
        why_en: 'State your own name with «…에서 온 [name]입니다»; «-에서 온» means «who came from».',
      },
      {
        from_ko: '한국어를 더 잘하고 싶어서 매일 한 시간씩 공부합니다.',
        to_ko: '한국어를 더 잘하고 싶어서 매일 한 시간씩 공부하고 있습니다.',
        why_uz: 'Davom etayotgan odat uchun «-고 있습니다» yanada tabiiy: «hozir ham har kuni o‘rganyapman».',
        why_en: 'For an ongoing habit «-고 있습니다» sounds more natural than the plain present.',
      },
    ],
    vocab: [
      { ko: '우즈베키스탄', uz: 'O‘zbekiston', en: 'Uzbekistan' },
      { ko: '대학교', uz: 'universitet', en: 'university' },
      { ko: '매일', uz: 'har kuni', en: 'every day' },
      { ko: '주말', uz: 'dam olish kuni', en: 'weekend' },
    ],
    complexity_uz: 'To‘rt gap: o‘zini tanishtirish → o‘qish → maqsad → dam olish kuni. «-고 싶어서», «-씩» kabi bog‘lovchilarni ishlating.',
    complexity_en: 'Four sentences: introduction → study → goal → weekend. Use connectors like «-고 싶어서» and «-씩».',
  },
  {
    id: 's2',
    kind: 'read',
    label_ko: '읽기 · 5점',
    label_uz: 'O‘qib berish · 5 ball',
    prompt_ko: '다음 안내문을 읽으세요.',
    prompt_uz: 'Quyidagi e’lonni o‘qing.',
    lines: [
      '도서관을 이용해 주셔서 감사합니다.',
      '도서관은 평일에는 밤 10시까지 문을 엽니다.',
      '책을 빌리려면 회원 등록이 필요합니다.',
      '등록은 무료이고, 한 번에 다섯 권까지 빌릴 수 있습니다.',
    ],
    points: 5,
    corrections: [
      {
        from_ko: '도서관은 평일에는 밤 10시까지 문을 엽니다.',
        to_ko: '도서관은 평일에는 밤 10시까지 문을 열고 있습니다.',
        why_uz: 'Doimiy jadval uchun «-고 있습니다» (ochiq turadi) yoki «10시까지 합니다» deyish tabiiyroq.',
        why_en: 'For a regular schedule «열고 있습니다» (stays open) or «10시까지 합니다» sounds more natural.',
      },
      {
        from_ko: '한 번에 다섯 권까지 빌릴 수 있습니다.',
        to_ko: '한 번에 다섯 권까지 빌릴 수 있어요.',
        why_uz: 'E’lon ohangida «-습니다» yaxshi, lekin og‘zaki tushuntirishda «-아/어요» iliqroq eshitiladi.',
        why_en: '«-습니다» suits a written notice, but «-아/어요» sounds warmer when explaining aloud.',
      },
    ],
    vocab: [
      { ko: '도서관', uz: 'kutubxona', en: 'library' },
      { ko: '평일', uz: 'ish kunlari', en: 'weekdays' },
      { ko: '회원 등록', uz: 'a’zolik ro‘yxati', en: 'membership registration' },
      { ko: '무료', uz: 'bepul', en: 'free' },
    ],
    complexity_uz: 'Raqam va shartlarni aniq ayting: «-까지», «-려면», «-을 수 있습니다».',
    complexity_en: 'Say numbers and conditions clearly: «-까지», «-려면», «-을 수 있습니다».',
  },
  {
    id: 's3',
    kind: 'follow',
    label_ko: '질문 답하기 · 20점',
    label_uz: 'Savollarga javob · 20 ball',
    prompt_ko: '질문을 듣고 대답하세요.',
    prompt_uz: 'Savolni eshitib, javob bering.',
    lines: [
      '한국에서 가장 힘든 점이 무엇입니까?',
      '그것을 어떻게 해결했습니까?',
      '이웃 사람과 마지막으로 무슨 이야기를 했습니까?',
    ],
    points: 20,
    corrections: [
      {
        from_ko: '한국에서 가장 힘든 점은 언어예요.',
        to_ko: '한국에서 가장 힘든 점은 한국어를 잘하지 못한다는 거예요.',
        why_uz: '«-은 …이라는 거예요» qolipi savolga to‘liqroq javob beradi va fikrni aniqlashtiradi.',
        why_en: 'The «-은 …이라는 거예요» pattern answers the question more fully and precisely.',
      },
      {
        from_ko: '그것을 어떻게 해결했습니까?',
        to_ko: '그 문제를 어떻게 해결했어요?',
        why_uz: '«그것» o‘rniga «그 문제» (o‘sha muammo) aniqroq; javobda «-아/어서» bilan sabab qo‘shing.',
        why_en: '«그 문제» (that problem) is clearer than «그것»; add a reason with «-아/어서» in your answer.',
      },
    ],
    vocab: [
      { ko: '힘들다', uz: 'qiyin / charchatadi', en: 'hard / tiring' },
      { ko: '해결하다', uz: 'hal qilmoq', en: 'to solve' },
      { ko: '이웃', uz: 'qo‘shni', en: 'neighbor' },
      { ko: '이야기하다', uz: 'suhbatlashmoq', en: 'to talk' },
    ],
    complexity_uz: 'Javobni «왜냐하면 … -아/어서», «…-는데» bilan ikki-uch gapga cho‘zing — bir so‘zli javob past ball oladi.',
    complexity_en: 'Stretch the answer to two or three sentences with «왜냐하면 … -아/어서» and «-는데»; one-word answers score low.',
  },
  {
    id: 's4',
    kind: 'follow',
    label_ko: '질문 답하기 · 20점',
    label_uz: 'Savollarga javob · 20 ball',
    prompt_ko: '질문을 듣고 대답하세요.',
    prompt_uz: 'Savolni eshitib, javob bering.',
    lines: [
      '설날에는 보통 무엇을 합니까?',
      '한국의 문화 중에서 좋아하는 것은 무엇입니까?',
      '그 이유를 이야기해 보세요.',
    ],
    points: 20,
    corrections: [
      {
        from_ko: '설날에는 보통 떡국을 먹고 세배를 합니다.',
        to_ko: '설날에는 보통 떡국을 먹고 윗사람에게 세배를 해요.',
        why_uz: '«세배를 하다» kimga qilinganini aytsa (윗사람에게 — kattalarga) javob to‘liq bo‘ladi.',
        why_en: 'Saying who receives the bow («윗사람에게») makes the answer complete.',
      },
      {
        from_ko: '한국의 문화 중에서 좋아하는 것은 설날입니다.',
        to_ko: '한국의 문화 중에서 설날처럼 가족이 모이는 명절이 좋아요.',
        why_uz: '«-처럼 …-이 좋아요» bilan sabab yoki o‘xshatma qo‘shsangiz, javob boyroq eshitiladi.',
        why_en: 'Adding a comparison or reason with «-처럼 …-이 좋아요» enriches the answer.',
      },
    ],
    vocab: [
      { ko: '설날', uz: 'Sollal (Koreys yangi yili)', en: 'Seollal (Korean New Year)' },
      { ko: '떡국', uz: 'tteokguk (guruch kekli sho‘rva)', en: 'tteokguk (rice-cake soup)' },
      { ko: '명절', uz: 'bayram / an’anaviy kun', en: 'traditional holiday' },
      { ko: '문화', uz: 'madaniyat', en: 'culture' },
    ],
    complexity_uz: '«-중에서», «-처럼», «그 이유는 …이기 때문입니다» qoliplari bilan fikrni kengaytiring.',
    complexity_en: 'Expand with «-중에서», «-처럼» and «그 이유는 …이기 때문입니다».',
  },
]

/** The four signals, as weights in the rubric. */
export const RUBRIC = [
  { key: 'task', label_uz: 'Vazifa', weight: 40, hint_uz: 'savolga javoban to‘liq va mavzuga mos' },
  { key: 'fluency', label_uz: 'Ravonlik', weight: 20, hint_uz: 'to‘xtamasdan, tabiiy temp' },
  { key: 'pron', label_uz: 'Talaffuz', weight: 25, hint_uz: 'taxminiy — aniqlik, urg‘u emas' },
  { key: 'content', label_uz: 'To‘liqlik · odob', weight: 15, hint_uz: 'grammatika, -시- va to‘g‘ri yakun' },
] as const
