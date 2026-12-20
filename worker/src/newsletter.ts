/**
 * Iqra — KIIP & TOPIK newsletter, verified 2027 schedule and track/level-matched book picks.
 *
 *   · Official schedule registry — every date below is copied from an official notice, never guessed:
 *       KIIP  — 「2027년 사회통합프로그램 평가 일정」 (법무부 이민통합과, 2026-12-18, kiiptest.org notice #187)
 *               and 「2027년 사회통합프로그램 1차 사전평가 접수 안내」 (#188, 2026-12-18: 22 Dec 09:00 –
 *               26 Dec 24:00 KST, 9 Jan exam, 22 Jan 16:00 results, 4,175 seats / 15 sites).
 *       TOPIK — 교육부 공고 제2026-419호 「2027년 한국어능력시험 토픽Ⅰ, 토픽Ⅱ, 토픽 말하기 평가
 *               시행계획 공고」 (2026-11-06, niied.go.kr / topik.go.kr), Korea registration windows.
 *     Opening times are shown only where the official notice states them (KIIP Round 1: 09:00–24:00 KST);
 *     other rounds are date-level, and the year-end notice warns that dates may change.
 *   · Live KST D-day status per round: opening soon (D-N), open now, closing today, closed, exam day.
 *   · Book recommendations matched to the learner's Iqra track (kiip · topik · general), stage and
 *     interface language (uz · en). Titles, authors and publishers were verified against bookstore
 *     and publisher records.
 *   · Pure functions only (no DB/network) so the Telegram bot, the cron digest and the unit tests share
 *     exactly the same logic.
 */

export type NewsLang = 'uz' | 'en'
export type NewsTrack = 'kiip' | 'topik' | 'general'
export type ExamBody = 'kiip' | 'topik'
export type ExamKind = 'kiip-pre' | 'kiip-mid' | 'kiip-comp' | 'topik-pbt' | 'topik-ibt' | 'topik-speaking'

export const IQRA_APP_URL = 'https://iqra.useclasspilot.com'
export const KIIP_SITE_URL = 'https://www.kiiptest.org'
export const KIIP_SOCINET_URL = 'https://www.socinet.go.kr'
export const TOPIK_SITE_URL = 'https://www.topik.go.kr'

export const SCHEDULE_NOTICES = {
  kiip: {
    title: '2027년 사회통합프로그램 평가 일정',
    publisher: '법무부 이민통합과 · 한국이민재단',
    date: '2026-12-18',
    url: 'https://www.kiiptest.org/service/notice/187',
  },
  kiipRound1: {
    title: '2027년 사회통합프로그램 1차 사전평가 접수 안내',
    date: '2026-12-18',
    url: 'https://www.kiiptest.org/service/notice/188',
  },
  topik: {
    title: '2027년 한국어능력시험 토픽Ⅰ, 토픽Ⅱ, 토픽 말하기 평가 시행계획 공고',
    publisher: '교육부 · 국립국제교육원',
    date: '2026-11-06',
    url: 'https://www.topik.go.kr',
  },
} as const

export interface ExamRound {
  id: string
  body: ExamBody
  kind: ExamKind
  round: number
  /** First day of registration (YYYY-MM-DD, KST). */
  regOpenDate: string
  /** Final day of registration (YYYY-MM-DD, KST, inclusive). */
  regCloseDate: string
  /** Exam day (YYYY-MM-DD, KST). */
  examDate: string
  /** Results day (YYYY-MM-DD, KST), where the notice gives one. */
  resultDate?: string
  /** Verified opening time, only where the notice states it (e.g. KIIP Round 1 '09:00'). */
  openTime?: string
  /** Verified closing time on the final day (e.g. KIIP Round 1 '24:00'). */
  closeTime?: string
  url: string
  noticeUrl?: string
}

const kiipRound = (
  kind: 'kiip-pre' | 'kiip-mid' | 'kiip-comp',
  round: number,
  regOpenDate: string,
  regCloseDate: string,
  examDate: string,
  resultDate: string,
  extra: Partial<ExamRound> = {},
): ExamRound => ({
  id: `${kind}-${round}`,
  body: 'kiip',
  kind,
  round,
  regOpenDate,
  regCloseDate,
  examDate,
  resultDate,
  url: KIIP_SITE_URL,
  noticeUrl: SCHEDULE_NOTICES.kiip.url,
  ...extra,
})

const topikRound = (
  kind: 'topik-pbt' | 'topik-ibt' | 'topik-speaking',
  round: number,
  regOpenDate: string,
  regCloseDate: string,
  examDate: string,
  resultDate: string,
): ExamRound => ({
  id: `${kind}-${round}`,
  body: 'topik',
  kind,
  round,
  regOpenDate,
  regCloseDate,
  examDate,
  resultDate,
  url: TOPIK_SITE_URL,
  noticeUrl: SCHEDULE_NOTICES.topik.url,
})

/** KIIP 2027 — 사전평가 7회, 중간평가 5회, 종합평가 6회 (kiiptest.org notice #187, 2026-12-18). */
export const KIIP_ROUNDS: ExamRound[] = [
  // 사전평가 (pre-evaluation / placement test)
  kiipRound('kiip-pre', 1, '2026-12-22', '2026-12-26', '2027-01-09', '2027-01-22', {
    openTime: '09:00',
    closeTime: '24:00',
    noticeUrl: SCHEDULE_NOTICES.kiipRound1.url,
  }),
  kiipRound('kiip-pre', 2, '2027-02-16', '2027-02-20', '2027-03-06', '2027-03-19'),
  kiipRound('kiip-pre', 3, '2027-04-06', '2027-04-10', '2027-04-24', '2027-05-11'),
  kiipRound('kiip-pre', 4, '2027-06-01', '2027-06-05', '2027-06-19', '2027-07-02'),
  kiipRound('kiip-pre', 5, '2027-07-13', '2027-07-17', '2027-07-31', '2027-08-13'),
  kiipRound('kiip-pre', 6, '2027-09-28', '2027-10-02', '2027-10-16', '2027-10-29'),
  kiipRound('kiip-pre', 7, '2027-10-26', '2027-10-30', '2027-11-13', '2027-11-26'),
  // 중간평가 (mid-evaluation, after Stage 4)
  kiipRound('kiip-mid', 1, '2027-02-02', '2027-02-06', '2027-02-20', '2027-02-26'),
  kiipRound('kiip-mid', 2, '2027-05-04', '2027-05-08', '2027-05-22', '2027-05-28'),
  kiipRound('kiip-mid', 3, '2027-06-22', '2027-06-26', '2027-07-10', '2027-07-16'),
  kiipRound('kiip-mid', 4, '2027-08-10', '2027-08-14', '2027-08-28', '2027-09-03'),
  kiipRound('kiip-mid', 5, '2027-12-21', '2027-12-25', '2028-01-08', '2028-01-14'),
  // 종합평가 (comprehensive evaluation — 영주용 / 귀화용)
  kiipRound('kiip-comp', 1, '2027-01-12', '2027-01-16', '2027-01-30', '2027-02-05'),
  kiipRound('kiip-comp', 2, '2027-03-09', '2027-03-13', '2027-03-27', '2027-04-02'),
  kiipRound('kiip-comp', 3, '2027-05-18', '2027-05-22', '2027-06-05', '2027-06-11'),
  kiipRound('kiip-comp', 4, '2027-09-07', '2027-09-11', '2027-09-25', '2027-10-01'),
  kiipRound('kiip-comp', 5, '2027-10-12', '2027-10-16', '2027-10-30', '2027-11-05'),
  kiipRound('kiip-comp', 6, '2027-11-09', '2027-11-13', '2027-11-27', '2027-12-03'),
]

/** TOPIK 2027 — PBT 6회, IBT 6회, 말하기 3회 (교육부 공고 제2026-419호, 2026-11-06; Korea dates). */
export const TOPIK_ROUNDS: ExamRound[] = [
  // TOPIK I·II PBT
  topikRound('topik-pbt', 110, '2026-12-08', '2026-12-14', '2027-01-10', '2027-02-04'),
  topikRound('topik-pbt', 111, '2027-01-26', '2027-02-01', '2027-04-11', '2027-05-31'),
  topikRound('topik-pbt', 112, '2027-03-09', '2027-03-15', '2027-05-16', '2027-06-24'),
  topikRound('topik-pbt', 113, '2027-04-20', '2027-04-26', '2027-07-04', '2027-08-12'),
  topikRound('topik-pbt', 114, '2027-08-03', '2027-08-09', '2027-10-17', '2027-12-09'),
  topikRound('topik-pbt', 115, '2027-08-31', '2027-09-06', '2027-11-14', '2027-12-23'),
  // TOPIK I·II IBT
  topikRound('topik-ibt', 17, '2026-12-15', '2026-12-21', '2027-02-20', '2027-03-12'),
  topikRound('topik-ibt', 18, '2027-01-12', '2027-01-18', '2027-03-20', '2027-04-09'),
  topikRound('topik-ibt', 19, '2027-04-06', '2027-04-12', '2027-06-12', '2027-07-02'),
  topikRound('topik-ibt', 20, '2027-07-06', '2027-07-12', '2027-08-28', '2027-09-17'),
  topikRound('topik-ibt', 21, '2027-08-17', '2027-08-23', '2027-10-23', '2027-11-12'),
  topikRound('topik-ibt', 22, '2027-09-21', '2027-09-27', '2027-11-27', '2027-12-17'),
  // TOPIK 말하기 평가
  topikRound('topik-speaking', 13, '2027-01-12', '2027-01-18', '2027-03-20', '2027-04-12'),
  topikRound('topik-speaking', 14, '2027-04-06', '2027-04-12', '2027-06-12', '2027-07-05'),
  topikRound('topik-speaking', 15, '2027-08-17', '2027-08-23', '2027-10-23', '2027-11-15'),
]

export const ALL_ROUNDS: ExamRound[] = [...KIIP_ROUNDS, ...TOPIK_ROUNDS]

/* ── KST time helpers ─────────────────────────────────────────────────────── */

const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

const nl = (lang: NewsLang, uz: string, en: string): string => (lang === 'en' ? en : uz)
const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

/** Calendar date in KST as YYYY-MM-DD. */
export function kstDateOf(ms: number): string {
  return new Date(ms + 9 * HOUR_MS).toISOString().slice(0, 10)
}

/** Days since 1970-01-01 on the KST calendar. */
export function kstDayNumber(ms: number): number {
  return Math.floor((ms + 9 * HOUR_MS) / DAY_MS)
}

/** Weekday in KST: 0 = Sunday … 6 = Saturday. */
export function kstWeekday(ms: number): number {
  return new Date(ms + 9 * HOUR_MS).getUTCDay()
}

function dateDayNumber(dateStr: string): number {
  return Math.floor((Date.parse(`${dateStr}T00:00:00+09:00`) + 9 * HOUR_MS) / DAY_MS)
}

/** Whole KST calendar days from today until `dateStr` (positive = future, 0 = today). */
export function dayDiff(dateStr: string, nowMs: number): number {
  return dateDayNumber(dateStr) - kstDayNumber(nowMs)
}

/** Add calendar days to a YYYY-MM-DD date string. */
export function addDays(dateStr: string, n: number): string {
  return new Date((dateDayNumber(dateStr) + n) * DAY_MS).toISOString().slice(0, 10)
}

const UZ_MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek']
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** 2027-01-09 → «9-yan 2027» (UZ) / «9 Jan 2027» (EN). */
export function formatNewsDate(dateStr: string, lang: NewsLang = 'uz', withYear = true): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return dateStr
  const month = (lang === 'en' ? EN_MONTHS : UZ_MONTHS)[m - 1] ?? String(m)
  const day = lang === 'en' ? `${d} ${month}` : `${d}-${month}`
  return withYear ? `${day} ${y}` : day
}

/** 2026-12-22 + 2026-12-26 → «22–26-dek 2026» / «22–26 Dec 2026». */
export function formatNewsRange(openDate: string, closeDate: string, lang: NewsLang = 'uz'): string {
  const [oy, om, od] = openDate.split('-').map(Number)
  const [cy, cm, cd] = closeDate.split('-').map(Number)
  if (oy && cy && om === cm && oy === cy) {
    const month = (lang === 'en' ? EN_MONTHS : UZ_MONTHS)[om - 1] ?? String(om)
    return lang === 'en' ? `${od}–${cd} ${month} ${cy}` : `${od}–${cd}-${month} ${cy}`
  }
  return `${formatNewsDate(openDate, lang)} – ${formatNewsDate(closeDate, lang)}`
}

/** Exact KST opening instant of registration (00:00 when the notice gives dates only). */
export function roundOpenAtMs(round: ExamRound): number {
  return Date.parse(`${round.regOpenDate}T${round.openTime || '00:00'}:00+09:00`)
}

/** Exact KST closing instant of registration (23:59:59 on the final day unless stated otherwise). */
export function roundCloseAtMs(round: ExamRound): number {
  if (round.closeTime === '24:00') return Date.parse(`${round.regCloseDate}T00:00:00+09:00`) + DAY_MS
  return Date.parse(`${round.regCloseDate}T${round.closeTime || '23:59'}:59+09:00`)
}

/** Registration window text: «22–26-dek 2026 (09:00–24:00 KST)» when the exact time is verified. */
export function registrationWindow(round: ExamRound, lang: NewsLang = 'uz'): string {
  const base = formatNewsRange(round.regOpenDate, round.regCloseDate, lang)
  if (round.openTime && round.closeTime) return `${base} (${round.openTime}–${round.closeTime} KST)`
  return base
}

/* ── round labels and live status ─────────────────────────────────────────── */

export function roundLabel(round: ExamRound, lang: NewsLang = 'uz'): string {
  switch (round.kind) {
    case 'kiip-pre':
      return nl(lang, `KIIP ${round.round}-차 사전평가`, `KIIP Pre-evaluation (${round.round})`)
    case 'kiip-mid':
      return nl(lang, `KIIP ${round.round}-차 중간평가`, `KIIP Mid-evaluation (${round.round})`)
    case 'kiip-comp':
      return nl(lang, `KIIP ${round.round}-차 종합평가`, `KIIP Comprehensive (${round.round})`)
    case 'topik-pbt':
      return nl(lang, `TOPIK I·II PBT 제${round.round}회`, `TOPIK I·II PBT #${round.round}`)
    case 'topik-ibt':
      return nl(lang, `TOPIK IBT 제${round.round}회`, `TOPIK IBT #${round.round}`)
    case 'topik-speaking':
      return nl(lang, `TOPIK 말하기 제${round.round}회`, `TOPIK Speaking #${round.round}`)
  }
}

export type RoundPhase = 'upcoming' | 'open' | 'closed' | 'exam-day' | 'done'

export interface RoundStatus {
  round: ExamRound
  phase: RoundPhase
  /** KST calendar days until registration opens (negative once open). */
  openIn: number
  /** KST calendar days until the final registration day (0 = closes today). */
  closeIn: number
  /** KST calendar days until the exam (0 = exam today). */
  examIn: number
  /** KST calendar days until results, when the notice lists them. */
  resultIn: number | null
}

/** Where one round stands right now, using exact KST times where verified and dates elsewhere. */
export function roundStatus(round: ExamRound, nowMs: number): RoundStatus {
  const openIn = dayDiff(round.regOpenDate, nowMs)
  const closeIn = dayDiff(round.regCloseDate, nowMs)
  const examIn = dayDiff(round.examDate, nowMs)
  const resultIn = round.resultDate ? dayDiff(round.resultDate, nowMs) : null
  const openAt = roundOpenAtMs(round)
  const closeAt = roundCloseAtMs(round)
  let phase: RoundPhase
  if (nowMs < openAt) phase = 'upcoming'
  else if (nowMs <= closeAt) phase = 'open'
  else if (examIn > 0) phase = 'closed'
  else if (examIn === 0) phase = 'exam-day'
  else phase = 'done'
  return { round, phase, openIn, closeIn, examIn, resultIn }
}

/** Compact badge: D-2 · BUGUN 09:00 · OCHIQ · oxirgi kun · YOPILGAN · IMTIHON BUGUN. */
export function roundBadge(status: RoundStatus, lang: NewsLang = 'uz'): string {
  const { round, phase, openIn, closeIn } = status
  if (phase === 'upcoming') {
    if (openIn > 0) return `D-${openIn}`
    return round.openTime ? nl(lang, `BUGUN ${round.openTime}`, `TODAY ${round.openTime}`) : nl(lang, 'BUGUN', 'TODAY')
  }
  if (phase === 'open') {
    if (closeIn <= 0) return nl(lang, 'OCHIQ · oxirgi kun', 'OPEN · last day')
    return nl(lang, `OCHIQ · ${closeIn} kun qoldi`, `OPEN · ${closeIn} day(s) left`)
  }
  if (phase === 'closed') return nl(lang, 'YOPILGAN', 'CLOSED')
  if (phase === 'exam-day') return nl(lang, 'IMTIHON BUGUN', 'EXAM TODAY')
  return nl(lang, 'YAKUNLANGAN', 'FINISHED')
}

/** One status line for a round in /news, the bot button and the weekly digest. */
export function roundNewsLine(status: RoundStatus, lang: NewsLang = 'uz'): string {
  const { round, phase, openIn, closeIn, examIn } = status
  const label = roundLabel(round, lang)
  const exam = formatNewsDate(round.examDate, lang)
  const examTail = examIn >= 0 ? nl(lang, `imtihon ${exam} (D-${examIn})`, `exam ${exam} (D-${examIn})`) : nl(lang, `imtihon ${exam}`, `exam ${exam}`)
  const window = registrationWindow(round, lang)
  if (phase === 'open') {
    const tail =
      closeIn <= 0
        ? nl(lang, 'bugun oxirgi kun', 'last day today')
        : nl(lang, `${closeIn} kun qoldi`, `${closeIn} day(s) left`)
    return nl(
      lang,
      `🟢 <b>${label}</b> — ro‘yxatdan o‘tish <b>OCHIQ</b> (${window} · ${tail}) · ${examTail}`,
      `🟢 <b>${label}</b> — registration <b>OPEN</b> (${window} · ${tail}) · ${examTail}`,
    )
  }
  if (openIn > 0) {
    return nl(
      lang,
      `⏳ <b>${label}</b> — ro‘yxatdan o‘tish <b>D-${openIn}</b> (${window}) · ${examTail}`,
      `⏳ <b>${label}</b> — registration <b>D-${openIn}</b> (${window}) · ${examTail}`,
    )
  }
  const time = round.openTime || '09:00'
  return nl(
    lang,
    `⏳ <b>${label}</b> — ro‘yxatdan o‘tish bugun <b>${time} KST</b> da ochiladi (${window}) · ${examTail}`,
    `⏳ <b>${label}</b> — registration opens today at <b>${time} KST</b> (${window}) · ${examTail}`,
  )
}

/** Open-now first (soonest closing first), then opening soon (soonest opening first). */
export function upcomingRoundStatuses(nowMs: number): RoundStatus[] {
  return ALL_ROUNDS.map((r) => roundStatus(r, nowMs)).filter((st) => st.phase === 'open' || st.phase === 'upcoming')
}

export function nextRoundsByBody(nowMs: number, perBody = 2): { kiip: RoundStatus[]; topik: RoundStatus[] } {
  const kindRank: Record<ExamKind, number> = {
    'kiip-pre': 0,
    'topik-pbt': 1,
    'topik-ibt': 2,
    'kiip-mid': 3,
    'kiip-comp': 4,
    'topik-speaking': 5,
  }
  const all = upcomingRoundStatuses(nowMs)
  const pick = (body: ExamBody): RoundStatus[] => {
    const list = all.filter((st) => st.round.body === body)
    const open = list.filter((st) => st.phase === 'open').sort((a, b) => a.closeIn - b.closeIn)
    const upcoming = list
      .filter((st) => st.phase === 'upcoming')
      .sort(
        (a, b) =>
          a.openIn - b.openIn ||
          kindRank[a.round.kind] - kindRank[b.round.kind] ||
          a.examIn - b.examIn ||
          a.round.round - b.round.round,
      )
    return [...open, ...upcoming].slice(0, perBody)
  }
  return { kiip: pick('kiip'), topik: pick('topik') }
}

/** Nearest exam day that is today or still ahead (even if its registration has closed). */
export function nearestExam(body: ExamBody, nowMs: number): RoundStatus | null {
  const list = ALL_ROUNDS.filter((r) => r.body === body)
    .map((r) => roundStatus(r, nowMs))
    .filter((st) => st.examIn >= 0)
    .sort((a, b) => a.examIn - b.examIn || a.openIn - b.openIn)
  return list[0] ?? null
}

export function nearestExamLine(status: RoundStatus, lang: NewsLang = 'uz'): string {
  const r = status.round
  const badge = status.examIn === 0 ? nl(lang, 'BUGUN', 'TODAY') : `D-${status.examIn}`
  const result = r.resultDate ? ` · ${nl(lang, 'natija', 'results')} ${formatNewsDate(r.resultDate, lang)}` : ''
  return nl(
    lang,
    `🎯 Eng yaqin imtihon: <b>${roundLabel(r, lang)}</b> — ${formatNewsDate(r.examDate, lang)} · <b>${badge}</b>${result}`,
    `🎯 Nearest exam: <b>${roundLabel(r, lang)}</b> — ${formatNewsDate(r.examDate, lang)} · <b>${badge}</b>${result}`,
  )
}

/* ── book recommendations (verified titles, authors, publishers) ──────────── */

export interface BookPick {
  id: string
  title: string
  author: string
  publisher: string
  year: string
  levelUz: string
  levelEn: string
  whyUz: string
  whyEn: string
  track: NewsTrack
  /** KIIP stage (0–5) the volume belongs to, where it maps to one. */
  stage?: number
}

const KIIP_TEXTBOOK_AUTHOR = '국립국어원 기획 · 이미혜 외 집필'
const KIIP_TEXTBOOK_PUBLISHER = '도서출판 하우'

const kiipBook = (
  stage: number,
  title: string,
  whyUz: string,
  whyEn: string,
): BookPick => ({
  id: `kiip-${stage}`,
  title,
  author: KIIP_TEXTBOOK_AUTHOR,
  publisher: KIIP_TEXTBOOK_PUBLISHER,
  year: '2020',
  levelUz: stage === 0 ? 'KIIP 0-daraja' : `KIIP ${stage}-daraja`,
  levelEn: stage === 0 ? 'KIIP Stage 0' : `KIIP Stage ${stage}`,
  whyUz,
  whyEn,
  track: 'kiip',
  stage,
})

const KIIP_BOOKS: Record<number, BookPick> = {
  0: kiipBook(
    0,
    '사회통합프로그램 한국어와 한국문화 기초',
    'KIIP 0-daraja rasmiy darsligi: hangul, talaffuz va juda oddiy suhbatlar.',
    'The official KIIP Stage 0 textbook: Hangul, pronunciation and very simple conversations.',
  ),
  1: kiipBook(
    1,
    '사회통합프로그램 한국어와 한국문화 초급 1',
    'KIIP 1-daraja rasmiy darsligi — xarid, transport, uchrashuv kabi kundalik mavzular.',
    'Official KIIP Stage 1 textbook — daily topics such as shopping, transport and appointments.',
  ),
  2: kiipBook(
    2,
    '사회통합프로그램 한국어와 한국문화 초급 2',
    'KIIP 2-daraja rasmiy darsligi — bank, shifoxona, uy-joy va o‘qish-yozish ko‘proq.',
    'Official KIIP Stage 2 textbook — bank, hospital, housing, with more reading and writing.',
  ),
  3: kiipBook(
    3,
    '사회통합프로그램 한국어와 한국문화 중급 1',
    'KIIP 3-daraja rasmiy darsligi — ish, qo‘shnilar, bilvosita nutq va fikr bildirish.',
    'Official KIIP Stage 3 textbook — work, neighbours, indirect speech and giving opinions.',
  ),
  4: kiipBook(
    4,
    '사회통합프로그램 한국어와 한국문화 중급 2',
    'KIIP 4-daraja rasmiy darsligi — jamiyat, huquq, munozara va rasmiy hujjatlar.',
    'Official KIIP Stage 4 textbook — society, rights, debate and official documents.',
  ),
}

export const KIIP_SOCIETY_BOOK: BookPick = {
  id: 'kiip-society-basic',
  title: '사회통합프로그램(KIIP) 한국사회 이해 — 기본',
  author: '설규주 외 · 법무부 출입국·외국인정책본부 기획',
  publisher: '박영스토리',
  year: '2020',
  levelUz: 'KIIP 5-daraja (영주용 asosi)',
  levelEn: 'KIIP Stage 5 (residence-test base)',
  whyUz: 'KIIP 5-daraja asosiy darsligi: Koreya tarixi, huquq, iqtisod va jamiyati. 귀화용 uchun 심화 nashri ham bor.',
  whyEn: 'The core KIIP Stage 5 textbook: Korean history, law, economy and society. A 심화 edition exists for naturalization.',
  track: 'kiip',
  stage: 5,
}

export const KIIP_COMPREHENSIVE_BOOK: BookPick = {
  id: 'kiip-comprehensive-prep',
  title: '2026 사회통합프로그램 종합평가 (귀화시험 대비)',
  author: '대한민국귀화시험연구회',
  publisher: '책과상상',
  year: '2026',
  levelUz: 'KIIP 종합평가 (영주·귀화)',
  levelEn: 'KIIP comprehensive test (residence & naturalization)',
  whyUz: 'Yozma va og‘zaki 종합평가 uchun savol-javob, namuna javoblar va 3 ta mock test.',
  whyEn: 'Questions, model answers and 3 mock tests for the written and oral comprehensive evaluation.',
  track: 'kiip',
}

const topikBook = (
  id: string,
  title: string,
  author: string,
  publisher: string,
  year: string,
  levelUz: string,
  levelEn: string,
  whyUz: string,
  whyEn: string,
): BookPick => ({ id, title, author, publisher, year, levelUz, levelEn, whyUz, whyEn, track: 'topik' })

export const TOPIK_WRITING_BOOK = topikBook(
  'topik-writing-all',
  'TOPIK(토픽) 쓰기의 모든 것',
  '박미경 · 권제은',
  '도서출판 박이정',
  '2019',
  'TOPIK II · 쓰기',
  'TOPIK II · Writing',
  '51–54 yozish savollari: tuzilish, iboralar va namuna javoblar bilan bosqichma-bosqich mashq.',
  'Writing questions 51–54: structure, expressions and model answers with step-by-step practice.',
)

export const HOT_TOPIK_2_WRITING_BOOK = topikBook(
  'hot-topik-2-writing',
  '한국어능력시험 HOT TOPIK 2: 쓰기 (개정판)',
  '현빈 · 최재찬',
  '한글파크',
  '2018',
  'TOPIK II · 쓰기',
  'TOPIK II · Writing',
  'TOPIK II 쓰기 so‘nggi tendensiyalari, 53-savol strategiyasi va 2 ta to‘liq mock imtihon.',
  'Latest TOPIK II writing trends, a strategy for question 53 and 2 full mock tests.',
)

export const HOT_TOPIK_1_READING_BOOK = topikBook(
  'hot-topik-1-reading',
  'Hot TOPIK 1: 읽기',
  '김순례 · 김애라 · 김종숙',
  '한글파크',
  '2024',
  'TOPIK I · 읽기',
  'TOPIK I · Reading',
  'TOPIK I o‘qish: tur va mavzu bo‘yicha strategiya, 2 ta mock va grammatika qo‘shimchasi.',
  'TOPIK I reading: strategies by question type and topic, 2 mocks and a grammar appendix.',
)

export const TOPIK_1_MOCK_BOOK = topikBook(
  'topik-1-mock',
  '한국어능력시험 TOPIK I 실전 모의고사',
  '정은화',
  '시대고시기획',
  '2026',
  'TOPIK I · 모의고사',
  'TOPIK I · Mock tests',
  '5 ta PBT + 2 ta IBT online mock, tez-tez chiqadigan so‘zlar (EN/CN/JP) va grammatika ro‘yxati.',
  '5 paper + 2 online IBT mocks, high-frequency vocabulary (EN/CN/JP) and a grammar list.',
)

export const EWHA_BOOK: BookPick = {
  id: 'ewha-korean-1-1',
  title: '새 이화 한국어 1-1 (영어판)',
  author: '이화여자대학교 언어교육원',
  publisher: '이화여자대학교출판문화원',
  year: '2023',
  levelUz: '1-daraja (boshlang‘ich)',
  levelEn: 'Level 1 (beginner)',
  whyUz: 'Ewha universitetining zamonaviy muloqotga yo‘naltirilgan darsligi (inglizcha izohli nashri bor); 1–6 seriya.',
  whyEn: 'Ewha’s modern communicative textbook (with an English-explained edition); a 1–6 series.',
  track: 'general',
}

export const SEJONG_BOOK: BookPick = {
  id: 'sejong-1',
  title: '세종한국어 1 (증보판)',
  author: '국립국어원',
  publisher: '도서출판 하우',
  year: '2019',
  levelUz: '1-daraja (boshlang‘ich)',
  levelEn: 'Level 1 (beginner)',
  whyUz: 'King Sejong Institute standart darsligi — 1–8 daraja, bepul audio bilan.',
  whyEn: 'The King Sejong Institute standard textbook — levels 1–8 with free audio.',
  track: 'general',
}

export const normalizeTrack = (track: unknown): NewsTrack =>
  track === 'kiip' || track === 'topik' || track === 'general' ? track : 'general'

export function newsTrackLabel(track: NewsTrack, lang: NewsLang = 'uz'): string {
  if (track === 'kiip') return 'KIIP'
  if (track === 'topik') return 'TOPIK I &amp; II'
  return nl(lang, 'Umumiy koreys tili', 'General Korean')
}

/** Book picks matched to the learner's Iqra track, KIIP stage and interface language. */
export function bookRecommendations(track: string, lang: NewsLang = 'uz', stage?: number | null): BookPick[] {
  const t = normalizeTrack(track)
  const s = stage !== undefined && stage !== null && Number.isFinite(Number(stage)) ? Math.round(Number(stage)) : null
  if (t === 'kiip') {
    if (s === null || s < 0) return [KIIP_BOOKS[1]!, KIIP_BOOKS[3]!, KIIP_COMPREHENSIVE_BOOK]
    if (s >= 5) return [KIIP_SOCIETY_BOOK, KIIP_COMPREHENSIVE_BOOK, KIIP_BOOKS[4]!]
    if (s === 4) return [KIIP_BOOKS[4]!, KIIP_SOCIETY_BOOK, KIIP_COMPREHENSIVE_BOOK]
    return [KIIP_BOOKS[s]!, KIIP_BOOKS[s + 1]!, KIIP_COMPREHENSIVE_BOOK]
  }
  if (t === 'topik') return [TOPIK_WRITING_BOOK, HOT_TOPIK_2_WRITING_BOOK, HOT_TOPIK_1_READING_BOOK]
  void lang
  return [EWHA_BOOK, SEJONG_BOOK, KIIP_BOOKS[1]!]
}

/** One deterministic featured pick per week for the Monday digest (weeks start on Monday KST). */
export function featuredBook(track: string, lang: NewsLang = 'uz', stage: number | null = null, nowMs = Date.now()): BookPick {
  const picks = bookRecommendations(track, lang, stage)
  // 1970-01-01 was a Thursday (day 0), so day 4 is a Monday — shifting by 4 aligns weeks to Monday.
  const week = Math.floor((kstDayNumber(nowMs) - 4) / 7)
  return picks[((week % picks.length) + picks.length) % picks.length]!
}

export function formatBookLine(book: BookPick, lang: NewsLang = 'uz', index?: number): string {
  const level = lang === 'en' ? book.levelEn : book.levelUz
  const why = lang === 'en' ? book.whyEn : book.whyUz
  const head = `${index !== undefined ? `${index}. ` : '📖 '}<b>${esc(book.title)}</b>`
  return [
    head,
    `   ${esc(book.author)} · ${esc(book.publisher)} (${book.year}) · ${esc(level)}`,
    `   <i>${esc(why)}</i>`,
  ].join('\n')
}

/* ── newsletter messages ──────────────────────────────────────────────────── */

export interface NewsletterProfile {
  name?: string
  track?: string
  lang?: string
  stage?: number | null
  notify?: boolean
}

interface NormalizedProfile {
  name: string
  lang: NewsLang
  track: NewsTrack
  stage: number | null
  notify: boolean
}

function normalizeProfile(p: NewsletterProfile = {}): NormalizedProfile {
  const lang: NewsLang = p.lang === 'en' ? 'en' : 'uz'
  const track = normalizeTrack(p.track)
  const stage =
    p.stage !== undefined && p.stage !== null && Number.isFinite(Number(p.stage)) ? Math.round(Number(p.stage)) : null
  const name = String(p.name || '').trim()
  return { name, lang, track, stage, notify: p.notify !== false }
}

function studyNudge(track: NewsTrack, lang: NewsLang, nearest: RoundStatus | null): string {
  const days = nearest ? nearest.examIn : null
  if (days !== null && days >= 0 && days <= 7) {
    return nl(
      lang,
      `Imtihongacha <b>D-${days}</b> kun. Har kuni bitta to‘liq mock toping va har bir xatoni tahlil qiling — vaqtni sekundomer bilan o‘lchang.`,
      `<b>D-${days}</b> days to the exam. Do one full mock each day and review every mistake — time yourself.`,
    )
  }
  if (track === 'kiip') {
    return nl(
      lang,
      'Har kuni 15 daqiqa KIIP yozma mashq va 10 ta so‘z takrori. 3/5 javobni 5/5 ga ko‘tarish uchun 간접화법 («-다고 합니다») bilan 3 ta gap tuzing.',
      '15 minutes of KIIP written practice and 10 review words daily. Lift a 3/5 answer to 5/5 by writing 3 sentences with indirect speech (“-다고 합니다”).',
    )
  }
  if (track === 'topik') {
    return nl(
      lang,
      'TOPIK II 쓰기 51–54: har kuni bitta savolni vaqt bilan yozing; 53–54 uchun 서론–본론–결론 tuzilishini yodda tuting.',
      'TOPIK II Writing 51–54: write one timed answer a day; keep the 서론–본론–결론 structure in mind for 53–54.',
    )
  }
  return nl(
    lang,
    'Bugun 15 daqiqa tinglash, 10 ta yangi so‘z va bitta grammatika mashqi — seriyani saqlab turing.',
    '15 minutes of listening, 10 new words and one grammar drill today — keep the streak alive.',
  )
}

/** On-demand /news message — dates + live D-day + track/stage-matched book picks. */
export function newsMessage(profile: NewsletterProfile = {}, nowMs = Date.now()): string {
  const { name, lang, track, stage, notify } = normalizeProfile(profile)
  const today = kstDateOf(nowMs)
  const lines: string[] = []
  lines.push(`📰 <b>${nl(lang, 'KIIP &amp; TOPIK yangiliklari', 'KIIP &amp; TOPIK news')}</b> · ${formatNewsDate(today, lang)}`)
  if (name) lines.push(nl(lang, `Assalomu alaykum, <b>${esc(name)}</b>!`, `Hi <b>${esc(name)}</b>!`))
  lines.push('')
  lines.push(`📌 <b>${nl(lang, 'Yaqin ro‘yxatdan o‘tishlar', 'Upcoming registration')}</b>`)
  const { kiip, topik } = nextRoundsByBody(nowMs, 2)
  if (kiip.length === 0 && topik.length === 0) {
    lines.push(nl(lang, 'Hozircha e’lon qilingan yangi sanalar yo‘q — kiiptest.org va topik.go.kr ni kuzatib turing.', 'No newly announced dates right now — watch kiiptest.org and topik.go.kr.'))
  }
  for (const st of kiip) lines.push(roundNewsLine(st, lang))
  for (const st of topik) lines.push(roundNewsLine(st, lang))
  const body: ExamBody | null = track === 'topik' ? 'topik' : track === 'kiip' ? 'kiip' : null
  const nearest = body ? nearestExam(body, nowMs) : null
  if (nearest) {
    lines.push('')
    lines.push(nearestExamLine(nearest, lang))
  }
  lines.push('')
  const stageTag = stage !== null && track === 'kiip' ? ` · ${nl(lang, `${stage}-bosqich`, `Stage ${stage}`)}` : ''
  lines.push(`📚 <b>${nl(lang, 'Kitob tavsiyalari', 'Book picks')}</b> · ${newsTrackLabel(track, lang)}${stageTag}`)
  bookRecommendations(track, lang, stage).forEach((b, i) => lines.push(formatBookLine(b, lang, i + 1)))
  lines.push('')
  lines.push(
    `🔗 ${nl(lang, 'Rasmiy manbalar', 'Official sources')}: <a href="${KIIP_SITE_URL}">kiiptest.org</a> · <a href="${KIIP_SOCINET_URL}">socinet.go.kr</a> · <a href="${TOPIK_SITE_URL}">topik.go.kr</a>`,
  )
  lines.push(
    `ℹ️ <i>${nl(
      lang,
      'Sanalar rasmiy e’lonlardan: KIIP 2026-12-18 · TOPIK 2026-11-06. O‘zgarishi mumkin — ro‘yxatdan o‘tishdan oldin havolalarni tekshiring.',
      'Dates come from official notices: KIIP 2026-12-18 · TOPIK 2026-11-06. They may change — confirm on the official pages before registering.',
    )}</i>`,
  )
  lines.push(
    notify
      ? nl(
          lang,
          '🔔 Avtomatik obuna: <b>yoqilgan</b> — har dushanba 09:00 KST dayjest va muhim sanalar eslatmasi.',
          '🔔 Automatic alerts: <b>on</b> — Monday 09:00 KST digest plus key date reminders.',
        )
      : nl(
          lang,
          '🔕 Avtomatik obuna: <b>o‘chirilgan</b> — yoqish uchun tugmani bosing.',
          '🔕 Automatic alerts: <b>off</b> — tap the button below to turn them on.',
        ),
  )
  return lines.join('\n')
}

export type NewsletterEditionKind = 'opening' | 'closing-tomorrow' | 'weekly'

export interface NewsletterEdition {
  key: string
  kind: NewsletterEditionKind
  round?: ExamRound
}

const EDITION_ORDER: Record<NewsletterEditionKind, number> = { opening: 0, 'closing-tomorrow': 1, weekly: 2 }

/**
 * What today's 09:00 KST cron run should deliver:
 *   · opening — a round whose registration opens today (KST)
 *   · closing-tomorrow — a round whose final registration day is tomorrow (KST)
 *   · weekly — every Monday (09:00 KST)
 */
export function cronEditions(nowMs: number): NewsletterEdition[] {
  const today = kstDateOf(nowMs)
  const out: NewsletterEdition[] = []
  for (const r of ALL_ROUNDS) {
    if (r.regOpenDate === today) out.push({ key: `open:${r.id}:${r.regOpenDate}`, kind: 'opening', round: r })
    if (dayDiff(r.regCloseDate, nowMs) === 1) {
      out.push({ key: `close:${r.id}:${r.regCloseDate}`, kind: 'closing-tomorrow', round: r })
    }
  }
  if (kstWeekday(nowMs) === 1) out.push({ key: `weekly:${today}`, kind: 'weekly' })
  out.sort((a, b) => EDITION_ORDER[a.kind] - EDITION_ORDER[b.kind])
  return out
}

/** The cron message: time-sensitive alerts first, then (on Mondays) the weekly digest + one book + a nudge. */
export function buildCronNewsletterText(
  profile: NewsletterProfile,
  nowMs: number,
  editions: NewsletterEdition[],
): string {
  const { name, lang, track, stage } = normalizeProfile(profile)
  const today = kstDateOf(nowMs)
  const sections: string[] = []

  for (const ed of editions) {
    if (!ed.round || ed.kind === 'weekly') continue
    const r = ed.round
    const st = roundStatus(r, nowMs)
    const examDday = st.examIn >= 0 ? ` (D-${st.examIn})` : ''
    const examLine = `📝 ${nl(lang, 'Imtihon', 'Exam')}: <b>${formatNewsDate(r.examDate, lang)}</b>${examDday}${
      r.resultDate ? ` · ${nl(lang, 'Natija', 'Results')}: ${formatNewsDate(r.resultDate, lang)}` : ''
    }`
    const link = `<a href="${r.url}">${r.body === 'kiip' ? 'kiiptest.org' : 'topik.go.kr'}</a>`
    if (ed.kind === 'opening') {
      sections.push(
        [
          `🎉 <b>${nl(lang, 'Ro‘yxatdan o‘tish BUGUN ochiladi!', 'Registration opens TODAY!')}</b>`,
          `<b>${roundLabel(r, lang)}</b>`,
          `🗓 ${nl(lang, 'Ro‘yxatdan o‘tish', 'Registration')}: <b>${registrationWindow(r, lang)}</b>`,
          examLine,
          `🔗 ${link}`,
          nl(
            lang,
            'Birinchi kelgan-birinchi oladi — joylar tez tugaydi. Hoziroq band qiling!',
            'First come, first served — seats go fast. Book now!',
          ),
        ].join('\n'),
      )
    } else {
      sections.push(
        [
          `⏰ <b>${nl(lang, 'Ertaga oxirgi kun!', 'Last chance — closes tomorrow!')}</b>`,
          `<b>${roundLabel(r, lang)}</b>`,
          `🗓 ${nl(lang, 'Ro‘yxatdan o‘tish', 'Registration')}: <b>${registrationWindow(r, lang)}</b> — ${nl(lang, 'ertaga tugaydi', 'closes tomorrow')}`,
          examLine,
          `🔗 ${link}`,
          nl(
            lang,
            'Hali band qilmagan bo‘lsangiz — bugun oxirgi imkoniyat.',
            'If you have not booked yet, today is the last day to do it.',
          ),
        ].join('\n'),
      )
    }
  }

  if (editions.some((e) => e.kind === 'weekly')) {
    const lines: string[] = []
    lines.push(`📰 <b>${nl(lang, 'Iqra haftalik dayjesti', 'Iqra weekly digest')}</b> · ${formatNewsDate(today, lang)}`)
    if (name) {
      lines.push(
        nl(
          lang,
          `Assalomu alaykum, <b>${esc(name)}</b>! Bu hafta uchun eng muhim sanalar va bitta kitob tavsiyasi.`,
          `Hi <b>${esc(name)}</b>! The key dates for this week and one book pick.`,
        ),
      )
    }
    lines.push('')
    lines.push(`📌 <b>${nl(lang, 'Yaqin sanalar', 'Upcoming dates')}</b>`)
    const { kiip, topik } = nextRoundsByBody(nowMs, 2)
    if (kiip.length === 0 && topik.length === 0) {
      lines.push(
        nl(
          lang,
          'Hozircha yangi sanalar yo‘q — kiiptest.org va topik.go.kr ni kuzatib turing.',
          'No new dates right now — watch kiiptest.org and topik.go.kr.',
        ),
      )
    }
    for (const st of kiip) lines.push(roundNewsLine(st, lang))
    for (const st of topik) lines.push(roundNewsLine(st, lang))
    const body: ExamBody | null = track === 'topik' ? 'topik' : track === 'kiip' ? 'kiip' : null
    const nearest = body ? nearestExam(body, nowMs) : null
    if (nearest) lines.push(nearestExamLine(nearest, lang))
    lines.push('')
    const pick = featuredBook(track, lang, stage, nowMs)
    lines.push(`📚 <b>${nl(lang, 'Haftaning kitobi', 'Book of the week')}</b>`)
    lines.push(formatBookLine(pick, lang))
    lines.push('')
    lines.push(`🎯 <b>${nl(lang, 'Hafta maslahati', 'This week’s nudge')}</b>`)
    lines.push(studyNudge(track, lang, nearest))
    lines.push('')
    lines.push(
      `<a href="${IQRA_APP_URL}">${nl(lang, 'Iqra → Bugungi reja', 'Iqra → Today’s plan')}</a> · <a href="${KIIP_SITE_URL}">kiiptest.org</a> · <a href="${TOPIK_SITE_URL}">topik.go.kr</a>`,
    )
    sections.push(lines.join('\n'))
  }

  return sections.join('\n\n')
}

export function unsubscribedText(lang: NewsLang = 'uz'): string {
  return nl(
    lang,
    '🔕 <b>Obuna to‘xtatildi.</b>\nAvtomatik yangilik xatlari endi kelmaydi. Qayta yoqmoqchi bo‘lsangiz — pastdagi tugma yoki /news.',
    '🔕 <b>You are unsubscribed.</b>\nAutomatic newsletter messages will stop. To turn them back on, use the button below or /news.',
  )
}

export function subscribedText(lang: NewsLang = 'uz'): string {
  return nl(
    lang,
    '🔔 <b>Obuna yoqildi.</b>\nHar dushanba 09:00 KST da haftalik dayjest va muhim sanalar eslatmasini olasiz.',
    '🔔 <b>Subscribed.</b>\nYou will get the weekly digest every Monday 09:00 KST plus reminders for key dates.',
  )
}
