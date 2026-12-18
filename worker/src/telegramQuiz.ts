/**
 * A compact pool of real Korean multiple-choice questions for the Telegram bot's «Tez Quiz».
 * Written for Iqra from the same KIIP 초급2 / TOPIK I–II themes as the app.
 */
export interface TelegramQuizItem {
  id: string
  /** the question, shown in Telegram */
  q: string
  options: string[]
  answer: number
  explain_uz: string
  explain_en: string
}

export const TELEGRAM_QUIZ: TelegramQuizItem[] = [
  { id: 'q1', q: '«사과» nimani anglatadi?', options: ['olma', 'dengiz', 'daraxt', 'sumka'], answer: 0, explain_uz: '사과 — olma. Undosh va unli: 사 + 과.', explain_en: '사과 means apple.' },
  { id: 'q2', q: '«물» qaysi so‘z?', options: ['suv', 'uy', 'guruch', 'olma'], answer: 0, explain_uz: '물 — suv, oxirida ㄹ 받침.', explain_en: '물 means water.' },
  { id: 'q3', q: '«감사합니다» nimani bildiradi?', options: ['Rahmat', 'Salom', 'Xayr', 'Kechirasiz'], answer: 0, explain_uz: '감사합니다 — rasmiy «rahmat».', explain_en: '감사합니다 means thank you.' },
  { id: 'q4', q: '«하나, 둘, 셋» — bu qanday sonlar?', options: ['1, 2, 3', '2, 3, 4', '1, 3, 5', '10, 20, 30'], answer: 0, explain_uz: '하나=1, 둘=2, 셋=3 — koreyscha sanash.', explain_en: '하나=1, 둘=2, 셋=3 — native Korean numbers.' },
  { id: 'q5', q: '«학교 앞에 있는 식당» — oshxona qayerda?', options: ['Maktab ro‘parasida', 'Uyda', 'Kutubxonada', 'Bankda'], answer: 0, explain_uz: '앞에 = oldida / ro‘parasida.', explain_en: '앞에 = in front of.' },
  { id: 'q6', q: 'Buyurtma berganda qaysi gap tabiiy?', options: ['비빔밥을 먹을게요.', '어제 공부했어요.', '날씨가 좋아요.', '내일 만나요.'], answer: 0, explain_uz: '«-을게요» — hozir qaror qilib aytilgan niyat.', explain_en: '«-을게요» states a decision made right now.' },
  { id: 'q7', q: '«목이 아파요» nimani anglatadi?', options: ['Tomoq og‘riyapti', 'Bosh og‘riyapti', 'Qornim og‘riyapti', 'Isitmam bor'], answer: 0, explain_uz: '목 = tomoq, 아프다 = og‘rimoq.', explain_en: '목이 아파요 = my throat hurts.' },
  { id: 'q8', q: '«여권» nima?', options: ['Pasport', 'Chipta', 'Rasm', 'Hamyon'], answer: 0, explain_uz: '여권 — pasport.', explain_en: '여권 means passport.' },
  { id: 'q9', q: '«오후 세 시 십 분» — soat necha?', options: ['15:10', '3:00', '10:03', '13:30'], answer: 0, explain_uz: '오후 세 시 = tushdan keyin 3, 십 분 = 10 daqiqa.', explain_en: '3:10 p.m.' },
  { id: 'q10', q: '«은행은 오전 아홉 시부터 문을 엽니다» — bank qachon ochiladi?', options: ['Ertalab 9:00', 'Kechqurun 9:00', 'Tush 12:00', 'Ertalab 8:00'], answer: 0, explain_uz: '오전 아홉 시 = ertalab 9:00, «-부터» = … dan boshlab.', explain_en: '오전 아홉 시 = 9 a.m.' },
  { id: 'q11', q: '«-는데» va «-지만» farqi nimada?', options: ['-는데 — fon/davom, -지만 — lekin', '-는데 — lekin, -지만 — sabab', 'Ikkisi ham faqat o‘tgan zamon', 'Ikkisi ham savol',], answer: 0, explain_uz: '«-는데» — fon yoki davom; «-지만» — qarama-qarshilik («lekin»).', explain_en: '«-는데» sets the scene; «-지만» means but.' },
  { id: 'q12', q: '«주말에 뭐 할 거예요?» ga eng mos javob:', options: ['친구랑 등산을 가려고 해요.', '어제 비가 왔어요.', '감사합니다.', '네, 맞아요.'], answer: 0, explain_uz: '«-(으)려고 해요» — kelajak rejasini aytadi.', explain_en: '«-(으)려고 해요» answers a plan question.' },
  { id: 'q13', q: 'Qaysi so‘z «tez-tez» degani?', options: ['자주', '가끔', '절대', '아직'], answer: 0, explain_uz: '자주 = tez-tez, 가끔 = ba’zan.', explain_en: '자주 = often.' },
  { id: 'q14', q: '«포장해 주세요» ni qachon aytamiz?', options: ['Olib ketish uchun paketlaganda', 'Do‘konda narx so‘raganda', 'Shifokorga borganda', 'Kutubxonada kitob olganda'], answer: 0, explain_uz: '포장 = paket / olib ketish.', explain_en: '포장해 주세요 = please pack it to go.' },
  { id: 'q15', q: 'KIIP bo‘yicha rasmiy sayt qaysi?', options: ['socinet.go.kr', 'topik.go.kr', 'naver.com', 'youtube.com'], answer: 0, explain_uz: 'KIIP — socinet.go.kr; TOPIK — topik.go.kr.', explain_en: 'KIIP is on socinet.go.kr.' },
  { id: 'q16', q: '«-시-» qo‘shimchasi nima uchun ishlatiladi?', options: ['Hurmat', 'O‘tgan zamon', 'Ko‘plik', 'Inkor'], answer: 0, explain_uz: '«-시-» — hurmat qo‘shimchasi: 주문하시겠어요?', explain_en: '«-시-» adds respect.' },
]

export const quizById = (id: string): TelegramQuizItem | undefined => TELEGRAM_QUIZ.find((q) => q.id === id)
