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
      '안녕하세요? 저는 우즈베키스탄에서 온 아흘리요르입니다.',
      '지금 부산에서 대학교를 다니고 있습니다.',
      '한국어를 더 잘하고 싶어서 매일 한 시간씩 공부합니다.',
      '주말에는 친구들과 같이 바다에 갑니다.',
    ],
    points: 5,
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
  },
]

/** The four signals, as weights in the rubric. */
export const RUBRIC = [
  { key: 'task', label_uz: 'Vazifa', weight: 40, hint_uz: 'savolga javoban to‘liq va mavzuga mos' },
  { key: 'fluency', label_uz: 'Ravonlik', weight: 20, hint_uz: 'to‘xtamasdan, tabiiy temp' },
  { key: 'pron', label_uz: 'Talaffuz', weight: 25, hint_uz: 'taxminiy — aniqlik, urg‘u emas' },
  { key: 'content', label_uz: 'To‘liqlik · odob', weight: 15, hint_uz: 'grammatika, -시- va to‘g‘ri yakun' },
] as const
