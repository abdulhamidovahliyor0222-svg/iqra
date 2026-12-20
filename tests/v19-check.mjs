#!/usr/bin/env node
/**
 * v19 checks — KIIP & TOPIK newsletter:
 *   1. Verified 2027 schedule registry (KIIP 2026-12-18 notice #187/#188, TOPIK MOE notice 2026-11-06)
 *   2. Live KST D-day formatting and phases (upcoming, open, last day, closed, exam day)
 *   3. Track / stage / language book recommendations (authors, publishers, levels)
 *   4. /news message, /news handler, 📰 button inside ⏱️ KIIP Sinov, unsubscribe/subscribe callbacks
 *   5. Daily 09:00 KST cron: opening day, closing-tomorrow, Monday digest, combined alerts, D1 dedupe
 *      and retry after a failed Telegram send.
 *
 *   node tests/v19-check.mjs
 */
import { buildSync } from 'esbuild'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

function bundle(entry, name = 'v19-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"VITE_API_URL":""}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v19-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

const worker = await bundle(
  `
export * from './worker/src/newsletter.ts'
export {
  BOT_COMMANDS, botCommands, examKeyboard, newsKeyboard, cronNewsletterKeyboard,
  handleMessage, handleCallback, runNewsletterCron,
} from './worker/src/telegramBot.ts'
`,
  'v19-worker-entry.ts',
)

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const read = (rel) => readFileSync(join(root, rel), 'utf8')
const at = (iso) => Date.parse(iso)

/* ── Telegram API stub ───────────────────────────────────────────────────── */
let tgCalls = []
let failSend = false
globalThis.fetch = async (url, init = {}) => {
  const method = String(url).split('/').pop()
  let body = {}
  try {
    body = init.body ? JSON.parse(init.body) : {}
  } catch {
    body = {}
  }
  tgCalls.push({ method, url: String(url), body })
  if (method === 'sendMessage' && failSend) {
    return new Response(JSON.stringify({ ok: false, error_code: 500, description: 'stub failure' }), { status: 200 })
  }
  return new Response(JSON.stringify({ ok: true, result: { message_id: 101 } }), { status: 200 })
}
const sentMessages = () => tgCalls.filter((c) => c.method === 'sendMessage')

/* ── in-memory D1 mock ───────────────────────────────────────────────────── */
function makeEnv({ users = [], stateByUser = {}, placementByUser = {}, statsByUser = {}, sends = [] } = {}) {
  const rows = users.map((u) => ({ ...u }))
  const sentSet = new Set(sends)
  const sqlLog = []
  const db = {
    prepare(sql) {
      sqlLog.push(sql)
      let args = []
      const s = {
        bind(...a) {
          args = a
          return s
        },
        async first() {
          if (/SELECT id, telegram_notify FROM users WHERE telegram_chat_id/.test(sql)) {
            const u = rows.find((x) => String(x.telegram_chat_id) === String(args[0]))
            return u ? { id: u.id, telegram_notify: u.telegram_notify ?? 0 } : null
          }
          if (/SELECT id FROM users WHERE telegram_chat_id/.test(sql)) {
            const u = rows.find((x) => String(x.telegram_chat_id) === String(args[0]))
            return u ? { id: u.id } : null
          }
          if (/SELECT telegram_notify FROM users WHERE id/.test(sql)) {
            const u = rows.find((x) => String(x.id) === String(args[0]))
            return u ? { telegram_notify: u.telegram_notify ?? 0 } : null
          }
          if (/SELECT name, created_at FROM users WHERE id/.test(sql)) {
            const u = rows.find((x) => String(x.id) === String(args[0]))
            return { name: u?.name ?? 'Learner', created_at: 1766000000000 }
          }
          if (/SELECT state_json FROM user_state WHERE user_id/.test(sql)) {
            const st = stateByUser[String(args[0])]
            return st ? { state_json: typeof st === 'string' ? st : JSON.stringify(st) } : null
          }
          if (/SELECT stage, tier FROM placements WHERE user_id/.test(sql)) {
            const p = placementByUser[String(args[0])]
            return p ? { stage: p.stage === undefined ? 3 : p.stage, tier: p.tier ?? 'standard' } : null
          }
          if (/SELECT streak, speak_minutes, xp, due_words_json FROM user_stats WHERE user_id/.test(sql)) {
            return statsByUser[String(args[0])] ?? { streak: 0, speak_minutes: 0, xp: 0, due_words_json: '[]' }
          }
          return null
        },
        async all() {
          if (/FROM users u/.test(sql)) {
            return {
              results: rows
                .filter(
                  (u) => Number(u.telegram_notify ?? 0) === 1 && u.telegram_chat_id != null && String(u.telegram_chat_id).trim() !== '',
                )
                .map((u) => ({
                  ...u,
                  state_json: stateByUser[u.id]
                    ? typeof stateByUser[u.id] === 'string'
                      ? stateByUser[u.id]
                      : JSON.stringify(stateByUser[u.id])
                    : null,
                  stage: placementByUser[u.id]?.stage ?? null,
                })),
            }
          }
          if (/SELECT edition_key FROM newsletter_sends WHERE user_id/.test(sql)) {
            const uid = String(args[0])
            return {
              results: [...sentSet]
                .filter((k) => k.startsWith(`${uid}|`))
                .map((k) => ({ edition_key: k.slice(uid.length + 1) })),
            }
          }
          return { results: [] }
        },
        async run() {
          if (/INSERT OR IGNORE INTO newsletter_sends/.test(sql)) {
            const [userId, editionKey] = args
            const key = `${userId}|${editionKey}`
            if (sentSet.has(key)) return { meta: { changes: 0 } }
            sentSet.add(key)
            return { meta: { changes: 1 } }
          }
          if (/DELETE FROM newsletter_sends WHERE user_id = \?1 AND edition_key = \?2/.test(sql)) {
            const key = `${args[0]}|${args[1]}`
            if (sentSet.has(key)) {
              sentSet.delete(key)
              return { meta: { changes: 1 } }
            }
            return { meta: { changes: 0 } }
          }
          if (/UPDATE users SET telegram_notify = 0 WHERE id = \?1/.test(sql)) {
            const u = rows.find((x) => String(x.id) === String(args[0]))
            if (u) u.telegram_notify = 0
            return { meta: { changes: 1 } }
          }
          if (/UPDATE users SET telegram_notify = 1 WHERE id = \?1/.test(sql)) {
            const u = rows.find((x) => String(x.id) === String(args[0]))
            if (u) u.telegram_notify = 1
            return { meta: { changes: 1 } }
          }
          return { meta: { changes: 0 } }
        },
      }
      return s
    },
  }
  return {
    TELEGRAM_BOT_TOKEN: 'test-bot-token',
    SESSION_SECRET: 'test-secret',
    DB: db,
    __rows: rows,
    __sent: sentSet,
    __sql: sqlLog,
  }
}

const rounds = worker.ALL_ROUNDS ?? []
const roundOf = (id) => rounds.find((r) => r.id === id)

/* 1 ── Verified 2027 schedule registry ─────────────────────────────────────── */
console.log('\n1. Verified KIIP & TOPIK 2027 schedule registry')
{
  const kiip = worker.KIIP_ROUNDS
  const topik = worker.TOPIK_ROUNDS
  ok('KIIP registry has 18 rounds (7 pre-evaluation, 5 mid-evaluation, 6 comprehensive)', kiip.length === 18 &&
    kiip.filter((r) => r.kind === 'kiip-pre').length === 7 &&
    kiip.filter((r) => r.kind === 'kiip-mid').length === 5 &&
    kiip.filter((r) => r.kind === 'kiip-comp').length === 6)
  ok('TOPIK registry has 15 rounds (6 PBT, 6 IBT, 3 speaking)', topik.length === 15 &&
    topik.filter((r) => r.kind === 'topik-pbt').length === 6 &&
    topik.filter((r) => r.kind === 'topik-ibt').length === 6 &&
    topik.filter((r) => r.kind === 'topik-speaking').length === 3)
  ok('every round id is unique and every date is YYYY-MM-DD', new Set(rounds.map((r) => r.id)).size === rounds.length &&
    rounds.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.regOpenDate) && /^\d{4}-\d{2}-\d{2}$/.test(r.regCloseDate) && /^\d{4}-\d{2}-\d{2}$/.test(r.examDate)))

  const p1 = roundOf('kiip-pre-1')
  ok('KIIP pre #1: 2026-12-22 09:00 – 2026-12-26 24:00, exam 2027-01-09, results 2027-01-22',
    p1.regOpenDate === '2026-12-22' && p1.regCloseDate === '2026-12-26' && p1.examDate === '2027-01-09' &&
    p1.resultDate === '2027-01-22' && p1.openTime === '09:00' && p1.closeTime === '24:00' &&
    p1.noticeUrl === 'https://www.kiiptest.org/service/notice/188')

  const expectedKiipPre = [
    ['2026-12-22', '2026-12-26', '2027-01-09', '2027-01-22'],
    ['2027-02-16', '2027-02-20', '2027-03-06', '2027-03-19'],
    ['2027-04-06', '2027-04-10', '2027-04-24', '2027-05-11'],
    ['2027-06-01', '2027-06-05', '2027-06-19', '2027-07-02'],
    ['2027-07-13', '2027-07-17', '2027-07-31', '2027-08-13'],
    ['2027-09-28', '2027-10-02', '2027-10-16', '2027-10-29'],
    ['2027-10-26', '2027-10-30', '2027-11-13', '2027-11-26'],
  ]
  ok('KIIP pre-evaluation rounds 1–7 match kiiptest.org notice #187 exactly',
    expectedKiipPre.every(([o, c, e, r], i) => {
      const x = roundOf(`kiip-pre-${i + 1}`)
      return x.regOpenDate === o && x.regCloseDate === c && x.examDate === e && x.resultDate === r
    }))

  const expectedKiipMid = [
    ['2027-02-02', '2027-02-06', '2027-02-20', '2027-02-26'],
    ['2027-05-04', '2027-05-08', '2027-05-22', '2027-05-28'],
    ['2027-06-22', '2027-06-26', '2027-07-10', '2027-07-16'],
    ['2027-08-10', '2027-08-14', '2027-08-28', '2027-09-03'],
    ['2027-12-21', '2027-12-25', '2028-01-08', '2028-01-14'],
  ]
  ok('KIIP mid-evaluation rounds 1–5 match notice #187 exactly',
    expectedKiipMid.every(([o, c, e, r], i) => {
      const x = roundOf(`kiip-mid-${i + 1}`)
      return x.regOpenDate === o && x.regCloseDate === c && x.examDate === e && x.resultDate === r
    }))

  const expectedKiipComp = [
    ['2027-01-12', '2027-01-16', '2027-01-30', '2027-02-05'],
    ['2027-03-09', '2027-03-13', '2027-03-27', '2027-04-02'],
    ['2027-05-18', '2027-05-22', '2027-06-05', '2027-06-11'],
    ['2027-09-07', '2027-09-11', '2027-09-25', '2027-10-01'],
    ['2027-10-12', '2027-10-16', '2027-10-30', '2027-11-05'],
    ['2027-11-09', '2027-11-13', '2027-11-27', '2027-12-03'],
  ]
  ok('KIIP comprehensive rounds 1–6 match notice #187 exactly',
    expectedKiipComp.every(([o, c, e, r], i) => {
      const x = roundOf(`kiip-comp-${i + 1}`)
      return x.regOpenDate === o && x.regCloseDate === c && x.examDate === e && x.resultDate === r
    }))

  const expectedTopikPbt = [
    [110, '2026-12-08', '2026-12-14', '2027-01-10', '2027-02-04'],
    [111, '2027-01-26', '2027-02-01', '2027-04-11', '2027-05-31'],
    [112, '2027-03-09', '2027-03-15', '2027-05-16', '2027-06-24'],
    [113, '2027-04-20', '2027-04-26', '2027-07-04', '2027-08-12'],
    [114, '2027-08-03', '2027-08-09', '2027-10-17', '2027-12-09'],
    [115, '2027-08-31', '2027-09-06', '2027-11-14', '2027-12-23'],
  ]
  ok('TOPIK PBT rounds 110–115 match the MOE 2026-11-06 notice exactly (Korea dates)',
    expectedTopikPbt.every(([n, o, c, e, r]) => {
      const x = roundOf(`topik-pbt-${n}`)
      return x.regOpenDate === o && x.regCloseDate === c && x.examDate === e && x.resultDate === r
    }))

  const expectedTopikIbt = [
    [17, '2026-12-15', '2026-12-21', '2027-02-20', '2027-03-12'],
    [18, '2027-01-12', '2027-01-18', '2027-03-20', '2027-04-09'],
    [19, '2027-04-06', '2027-04-12', '2027-06-12', '2027-07-02'],
    [20, '2027-07-06', '2027-07-12', '2027-08-28', '2027-09-17'],
    [21, '2027-08-17', '2027-08-23', '2027-10-23', '2027-11-12'],
    [22, '2027-09-21', '2027-09-27', '2027-11-27', '2027-12-17'],
  ]
  ok('TOPIK IBT rounds 17–22 match the MOE notice exactly',
    expectedTopikIbt.every(([n, o, c, e, r]) => {
      const x = roundOf(`topik-ibt-${n}`)
      return x.regOpenDate === o && x.regCloseDate === c && x.examDate === e && x.resultDate === r
    }))

  const expectedTopikSpeaking = [
    [13, '2027-01-12', '2027-01-18', '2027-03-20', '2027-04-12'],
    [14, '2027-04-06', '2027-04-12', '2027-06-12', '2027-07-05'],
    [15, '2027-08-17', '2027-08-23', '2027-10-23', '2027-11-15'],
  ]
  ok('TOPIK Speaking rounds 13–15 match the MOE notice exactly',
    expectedTopikSpeaking.every(([n, o, c, e, r]) => {
      const x = roundOf(`topik-speaking-${n}`)
      return x.regOpenDate === o && x.regCloseDate === c && x.examDate === e && x.resultDate === r
    }))

  ok('registry cites the official notices (KIIP 2026-12-18 #187 · TOPIK 2026-11-06)',
    worker.SCHEDULE_NOTICES.kiip.date === '2026-12-18' && worker.SCHEDULE_NOTICES.kiip.url.includes('/notice/187') &&
    worker.SCHEDULE_NOTICES.kiipRound1.url.includes('/notice/188') && worker.SCHEDULE_NOTICES.topik.date === '2026-11-06')
  ok('only KIIP pre #1 claims an exact opening/closing time (09:00–24:00 KST verified)',
    rounds.filter((r) => r.openTime || r.closeTime).length === 1 && p1.openTime === '09:00' && p1.closeTime === '24:00')
}

/* 2 ── Live KST D-day formatting & phases ─────────────────────────────────── */
console.log('\n2. Live KST D-day formatting and status phases')
{
  const now = at('2026-12-20T13:55:00+09:00')
  const p1 = roundOf('kiip-pre-1')
  ok('kstDateOf gives the KST calendar date', worker.kstDateOf(now) === '2026-12-20' && worker.kstDateOf(at('2026-12-20T23:59:00+09:00')) === '2026-12-20' && worker.kstDateOf(at('2026-12-21T00:01:00+09:00')) === '2026-12-21')
  ok('dayDiff / addDays work on KST dates', worker.dayDiff('2027-01-09', now) === 20 && worker.addDays('2026-12-26', 1) === '2026-12-27')

  ok('date formatting UZ / EN', worker.formatNewsDate('2027-01-09', 'uz') === '9-yan 2027' && worker.formatNewsDate('2027-01-09', 'en') === '9 Jan 2027' &&
    worker.formatNewsRange('2026-12-22', '2026-12-26', 'uz') === '22–26-dek 2026' && worker.formatNewsRange('2026-12-22', '2026-12-26', 'en') === '22–26 Dec 2026' &&
    worker.formatNewsRange('2026-12-28', '2027-01-02', 'uz') === '28-dek 2026 – 2-yan 2027')
  ok('registrationWindow shows 09:00–24:00 KST only for verified KIIP pre #1',
    worker.registrationWindow(p1, 'uz') === '22–26-dek 2026 (09:00–24:00 KST)' && worker.registrationWindow(roundOf('kiip-pre-2'), 'uz') === '16–20-fev 2027')

  const sp1 = worker.roundStatus(p1, now)
  ok('KIIP pre #1 on 20 Dec: upcoming D-2, opens in 2 days, exam D-20', sp1.phase === 'upcoming' && sp1.openIn === 2 && sp1.closeIn === 6 && sp1.examIn === 20 && worker.roundBadge(sp1, 'uz') === 'D-2')
  const l1 = worker.roundNewsLine(sp1, 'uz')
  ok('KIIP pre #1 line: D-2, 22–26-dek 2026 (09:00–24:00 KST), imtihon 9-yan 2027 (D-20)',
    l1.includes('D-2') && l1.includes('22–26-dek 2026 (09:00–24:00 KST)') && l1.includes('imtihon 9-yan 2027 (D-20)') && l1.includes('KIIP 1-차 사전평가'))
  const l1en = worker.roundNewsLine(sp1, 'en')
  ok('KIIP pre #1 line EN: KIIP Pre-evaluation (1), registration D-2, exam 9 Jan 2027 (D-20)',
    l1en.includes('KIIP Pre-evaluation (1)') && l1en.includes('registration <b>D-2</b>') && l1en.includes('exam 9 Jan 2027 (D-20)'))

  const early = worker.roundStatus(p1, at('2026-12-22T08:00:00+09:00'))
  ok('before 09:00 KST on opening day: still upcoming, badge BUGUN 09:00 and line says opens today 09:00 KST',
    early.phase === 'upcoming' && early.openIn === 0 && worker.roundBadge(early, 'uz') === 'BUGUN 09:00' &&
    worker.roundNewsLine(early, 'uz').includes('bugun <b>09:00 KST</b> da ochiladi'))
  const opened = worker.roundStatus(p1, at('2026-12-22T09:00:00+09:00'))
  ok('at 09:00 KST on 22 Dec: OPEN with 4 days left', opened.phase === 'open' && opened.closeIn === 4 && worker.roundBadge(opened, 'uz') === 'OCHIQ · 4 kun qoldi')
  const openLine = worker.roundNewsLine(worker.roundStatus(p1, at('2026-12-23T10:00:00+09:00')), 'uz')
  ok('during the window: 🟢 OCHIQ · 3 kun qoldi · imtihon D-17', openLine.includes('OCHIQ') && openLine.includes('3 kun qoldi') && openLine.includes('D-17'))
  const lastDay = worker.roundStatus(p1, at('2026-12-26T23:00:00+09:00'))
  ok('on 26 Dec 23:00 KST: still open, last day', lastDay.phase === 'open' && lastDay.closeIn === 0 && lastDay.openIn === -4 && worker.roundBadge(lastDay, 'uz') === 'OCHIQ · oxirgi kun')
  const closed = worker.roundStatus(p1, at('2026-12-27T01:00:00+09:00'))
  ok('after 24:00 KST on 26 Dec: closed, exam D-13', closed.phase === 'closed' && closed.examIn === 13 && worker.roundBadge(closed, 'uz') === 'YOPILGAN')
  ok('exam day 9 Jan 2027: exam-day · BUGUN', worker.roundStatus(p1, at('2027-01-09T08:00:00+09:00')).phase === 'exam-day' && worker.roundBadge(worker.roundStatus(p1, at('2027-01-09T08:00:00+09:00')), 'uz') === 'IMTIHON BUGUN')
  ok('day after exam: done', worker.roundStatus(p1, at('2027-01-10T08:00:00+09:00')).phase === 'done')

  const ibt17 = worker.roundStatus(roundOf('topik-ibt-17'), now)
  ok('TOPIK IBT #17 on 20 Dec: OPEN, closes tomorrow (1 day left)', ibt17.phase === 'open' && ibt17.closeIn === 1 && worker.roundBadge(ibt17, 'uz') === 'OCHIQ · 1 kun qoldi' && worker.roundNewsLine(ibt17, 'uz').includes('TOPIK IBT 제17회'))

  const { kiip, topik } = worker.nextRoundsByBody(now, 2)
  ok('next 2 KIIP: pre #1 (D-2) then comp #1 (opens 12 Jan, D-23)',
    kiip.length === 2 && kiip[0].round.id === 'kiip-pre-1' && kiip[1].round.id === 'kiip-comp-1' && kiip[1].openIn === 23)
  ok('next 2 TOPIK: IBT #17 (open) then IBT #18 (opens 12 Jan, D-23)',
    topik.length === 2 && topik[0].round.id === 'topik-ibt-17' && topik[0].phase === 'open' && topik[1].round.id === 'topik-ibt-18' && topik[1].openIn === 23)

  const nk = worker.nearestExam('kiip', now)
  const nt = worker.nearestExam('topik', now)
  ok('nearest KIIP exam: 9 Jan 2027 D-20; nearest TOPIK exam: PBT 110 on 10 Jan 2027 D-21',
    nk.round.id === 'kiip-pre-1' && nk.examIn === 20 && nt.round.id === 'topik-pbt-110' && nt.examIn === 21)
  const nlNearest = worker.nearestExamLine(nk, 'uz')
  ok('nearest exam line shows label, date, D-day and results 22-yan 2027',
    nlNearest.includes('KIIP 1-차 사전평가') && nlNearest.includes('9-yan 2027') && nlNearest.includes('D-20') && nlNearest.includes('22-yan 2027'))
}

/* 3 ── Book recommendations ───────────────────────────────────────────────── */
console.log('\n3. Track / stage / language book recommendations')
{
  const books = (track, lang = 'uz', stage = null) => worker.bookRecommendations(track, lang, stage)
  ok('every book has title, author, publisher, year, level and UZ+EN why', rounds.length > 0 &&
    ['kiip', 'topik', 'general'].every((t) => books(t).length === 3 && books(t).every((b) => b.title && b.author && b.publisher && /^\d{4}$/.test(b.year) && b.levelUz && b.levelEn && b.whyUz.length > 20 && b.whyEn.length > 20)))

  const k3 = books('kiip', 'uz', 3)
  ok('KIIP stage 3 → 중급 1 (국립국어원 · 이미혜 외, 도서출판 하우, 2020), next 중급 2, plus 종합평가 prep',
    k3[0].title.includes('중급 1') && k3[0].author.includes('국립국어원') && k3[0].author.includes('이미혜') && k3[0].publisher === '도서출판 하우' && k3[0].year === '2020' && k3[0].levelUz === 'KIIP 3-daraja' &&
    k3[1].title.includes('중급 2') && k3[2].id === 'kiip-comprehensive-prep' && k3[2].publisher === '책과상상' && k3[2].author === '대한민국귀화시험연구회')
  ok('KIIP stage 0 → 기초 book; stage 5 → 한국사회 이해 (박영스토리, 설규주 외) + 종합평가 + 중급 2',
    books('kiip', 'en', 0)[0].title.includes('기초') && books('kiip', 'en', 0)[0].levelEn === 'KIIP Stage 0' &&
    books('kiip', 'en', 5)[0].title.includes('한국사회 이해') && books('kiip', 'en', 5)[0].publisher === '박영스토리' && books('kiip', 'en', 5)[0].author.includes('설규주'))
  ok('KIIP without a stage → 초급 1, 중급 1, 종합평가', books('kiip', 'uz', null).map((b) => b.title).join('|').includes('초급 1') && books('kiip', 'uz', null)[1].title.includes('중급 1'))

  const t = books('topik', 'en')
  ok('TOPIK → 쓰기의 모든 것 (박미경·권제은, 박이정), HOT TOPIK 2 쓰기 (현빈·최재찬, 한글파크), Hot TOPIK 1 읽기 (김순례 외, 한글파크, 2024)',
    t[0].title.includes('쓰기의 모든 것') && t[0].author === '박미경 · 권제은' && t[0].publisher === '도서출판 박이정' &&
    t[1].title.includes('HOT TOPIK 2: 쓰기') && t[1].author === '현빈 · 최재찬' && t[1].publisher === '한글파크' &&
    t[2].title.includes('Hot TOPIK 1: 읽기') && t[2].author.includes('김순례') && t[2].year === '2024')

  const g = books('general', 'uz')
  ok('General → 새 이화 한국어 1-1 (이화여자대학교출판문화원, 2023), 세종한국어 1 (국립국어원, 하우, 2019), KIIP 초급 1',
    g[0].title.includes('새 이화 한국어') && g[0].publisher === '이화여자대학교출판문화원' &&
    g[1].title.includes('세종한국어 1') && g[1].publisher === '도서출판 하우' &&
    g[2].title.includes('초급 1'))

  const line = worker.formatBookLine(k3[0], 'uz', 1)
  ok('formatBookLine prints title, author · publisher (year) · level and why', line.startsWith('1. <b>') && line.includes('국립국어원 기획 · 이미혜 외 집필 · 도서출판 하우 (2020) · KIIP 3-daraja') && line.includes('<i>'))

  const w1 = worker.featuredBook('topik', 'en', null, at('2026-12-21T09:00:00+09:00'))
  const w1again = worker.featuredBook('topik', 'en', null, at('2026-12-24T09:00:00+09:00'))
  const w2 = worker.featuredBook('topik', 'en', null, at('2026-12-28T09:00:00+09:00'))
  ok('featuredBook is stable within a week and rotates next week', w1.id === w1again.id && w1.id !== w2.id && books('topik', 'en').some((b) => b.id === w1.id))
}

/* 4 ── /news message, handlers, exam button, unsubscribe ──────────────────── */
console.log('\n4. /news message, bot handlers and unsubscribe callbacks')
{
  const now = at('2026-12-20T13:55:00+09:00')
  const uz = worker.newsMessage({ name: 'Aziza', track: 'kiip', lang: 'uz', stage: 3, notify: true }, now)
  ok('/news UZ: header, KIIP D-2 + TOPIK IBT OPEN, nearest exam, stage-matched books, official links, subscription state',
    uz.includes('📰 <b>KIIP &amp; TOPIK yangiliklari</b>'))
  ok('/news UZ content: D-2, OCHIQ, Stage accessories and books',
    uz.includes('D-2') && uz.includes('OCHIQ') && uz.includes('22–26-dek 2026 (09:00–24:00 KST)') &&
    uz.includes('Eng yaqin imtihon') && uz.includes('9-yan 2027 · <b>D-20</b>') &&
    uz.includes('Kitob tavsiyalari') && uz.includes('3-bosqich') && uz.includes('중급 1') && uz.includes('국립국어원') &&
    uz.includes('kiiptest.org') && uz.includes('socinet.go.kr') && uz.includes('topik.go.kr') && uz.includes('yoqilgan'))
  const en = worker.newsMessage({ name: 'Jasur', track: 'topik', lang: 'en', stage: null, notify: false }, now)
  ok('/news EN: English copy, TOPIK track nearest exam D-21, TOPIK writing/reading books, alerts off',
    en.includes('KIIP &amp; TOPIK news') && en.includes('Upcoming registration') && en.includes('22–26 Dec 2026 (09:00–24:00 KST)') &&
    en.includes('Nearest exam') && en.includes('10 Jan 2027 · <b>D-21</b>') && en.includes('Book picks') && en.includes('TOPIK I &amp; II') &&
    en.includes('쓰기의 모든 것') && en.includes('Hot TOPIK 1: 읽기') && en.includes('Automatic alerts: <b>off</b>'))

  const env = makeEnv({
    users: [{ id: 'u1', name: 'Aziza', telegram_chat_id: '500', telegram_notify: 1, telegram_id: '77' }],
    stateByUser: { u1: { uiLang: 'uz', track: 'kiip', days: {}, xpDays: {} } },
    placementByUser: { u1: { stage: 3, tier: 'standard' } },
    statsByUser: { u1: { streak: 2, speak_minutes: 0, xp: 80, due_words_json: '[]' } },
  })
  tgCalls = []
  await worker.handleMessage(env, { chat: { id: 500 }, from: { id: 77 }, text: '/news' })
  const newsSent = sentMessages()
  ok('/news handler sends one message built from the learner profile (stage 3 KIIP)', newsSent.length === 1 && newsSent[0].body.chat_id === '500' &&
    newsSent[0].body.text.includes('KIIP &amp; TOPIK yangiliklari') && newsSent[0].body.text.includes('중급 1') &&
    newsSent[0].body.text.includes('OCHIQ') && newsSent[0].body.text.includes('3-bosqich'))
  const nk = newsSent[0]?.body?.reply_markup?.inline_keyboard?.flat() ?? []
  ok('/news keyboard: KIIP Sinov (exam), Open Iqra, Unsubscribe (unsub) — notify=1 shows unsubscribe',
    nk.some((b) => b.callback_data === 'exam') && nk.some((b) => b.callback_data === 'unsub') && nk.some((b) => b.url === 'https://iqra.useclasspilot.com'))

  tgCalls = []
  await worker.handleMessage(env, { chat: { id: 500 }, from: { id: 77 }, text: '/exam' })
  const examSent = sentMessages()
  const ek = examSent[0]?.body?.reply_markup?.inline_keyboard?.flat() ?? []
  ok('/exam reply carries the 📰 Yangiliklar & Kitoblar button (callback news) under ⏱️ KIIP Sinov',
    examSent.length === 1 && ek.some((b) => b.text === '📰 Yangiliklar & Kitoblar' && b.callback_data === 'news') &&
    examSent[0].body.text.includes('KIIP Sinov') && ek.some((b) => b.text === "🚀 Iqra'ni ochish"))

  tgCalls = []
  await worker.handleCallback(env, { id: 'cb1', data: 'news', message: { chat: { id: 500 }, message_id: 10 } })
  const edited = tgCalls.find((c) => c.method === 'editMessageText')
  ok('callback news edits the message into /news output', Boolean(edited) && edited.body.text.includes('Kitob tavsiyalari') && edited.body.text.includes('중급 1') &&
    (edited.body.reply_markup?.inline_keyboard?.flat() ?? []).some((b) => b.callback_data === 'unsub'))

  tgCalls = []
  await worker.handleCallback(env, { id: 'cb2', data: 'unsub', message: { chat: { id: 500 }, message_id: 11 } })
  const unsubEdit = tgCalls.find((c) => c.method === 'editMessageText')
  const unsubAns = tgCalls.find((c) => c.method === 'answerCallbackQuery')
  ok('callback unsub sets telegram_notify=0, confirms, and offers Subscribe again (sub)',
    env.__rows[0].telegram_notify === 0 && Boolean(unsubAns) && Boolean(unsubEdit) &&
    unsubEdit.body.text.includes('Obuna to‘xtatildi') &&
    (unsubEdit.body.reply_markup?.inline_keyboard?.flat() ?? []).some((b) => b.callback_data === 'sub'))

  tgCalls = []
  await worker.handleCallback(env, { id: 'cb3', data: 'sub', message: { chat: { id: 500 }, message_id: 12 } })
  const subEdit = tgCalls.find((c) => c.method === 'editMessageText')
  ok('callback sub turns telegram_notify back to 1 and confirms', env.__rows[0].telegram_notify === 1 && Boolean(subEdit) &&
    subEdit.body.text.includes('Obuna yoqildi'))

  ok('setMyCommands includes /news (UZ + EN) after /exam', worker.BOT_COMMANDS.some((c) => c.command === 'news') &&
    worker.botCommands('en').some((c) => c.command === 'news' && c.description === 'KIIP & TOPIK news and books'))
  const cfg = read('worker/wrangler.toml')
  const idx = read('worker/src/index.ts')
  const botSrc = read('worker/src/telegramBot.ts')
  const mig = read('worker/migrations/0017_newsletter.sql')
  ok('wrangler.toml registers the daily 00:00 UTC (09:00 KST) cron trigger', /\[triggers\]/.test(cfg) && /crons\s*=\s*\["0 0 \* \* \*"\]/.test(cfg))
  ok('worker default export has scheduled() calling runNewsletterCron', /async scheduled\(/.test(idx) && idx.includes('runNewsletterCron(env,'))
  ok('migration 0017 creates newsletter_sends with UNIQUE(user_id, edition_key)', /CREATE TABLE IF NOT EXISTS newsletter_sends/.test(mig) && /UNIQUE\s*\(user_id, edition_key\)/.test(mig) && /idx_newsletter_sends_user/.test(mig))
  ok('account deletion wipes newsletter_sends too', read('worker/src/account.ts').includes("'newsletter_sends'"))
  ok('bot source wires /news, examKeyboard, callbacks news/unsub/sub and cronNewsletterKeyboard', botSrc.includes("cmd === '/news'") && botSrc.includes('examKeyboard(lang)') && botSrc.includes("data === 'unsub'") && botSrc.includes("data === 'sub'") && botSrc.includes('cronNewsletterKeyboard(lang)'))
}

/* 5 ── Scheduled cron editions, delivery, dedupe and retry ────────────────── */
console.log('\n5. Scheduled cron: editions, delivery, dedupe and retry')
{
  const edOpen = worker.cronEditions(at('2026-12-22T09:00:00+09:00'))
  ok('22 Dec 2026 09:00 KST (Tue): opening alert for KIIP pre #1', edOpen.length === 1 && edOpen[0].kind === 'opening' && edOpen[0].key === 'open:kiip-pre-1:2026-12-22' && edOpen[0].round.id === 'kiip-pre-1')

  const edClose = worker.cronEditions(at('2026-12-20T09:00:00+09:00'))
  ok('20 Dec 2026 09:00 KST (Sun): closing-tomorrow alert for TOPIK IBT #17', edClose.length === 1 && edClose[0].kind === 'closing-tomorrow' && edClose[0].key === 'close:topik-ibt-17:2026-12-21')

  const edMon = worker.cronEditions(at('2026-12-21T09:00:00+09:00'))
  ok('21 Dec 2026 09:00 KST (Mon): weekly digest', edMon.length === 1 && edMon[0].kind === 'weekly' && edMon[0].key === 'weekly:2026-12-21')

  const edCloseKiip = worker.cronEditions(at('2026-12-25T09:00:00+09:00'))
  ok('25 Dec 2026 09:00 KST (Fri): closing-tomorrow alert for KIIP pre #1', edCloseKiip.length === 1 && edCloseKiip[0].kind === 'closing-tomorrow' && edCloseKiip[0].key === 'close:kiip-pre-1:2026-12-26')

  const edNone = worker.cronEditions(at('2026-12-23T09:00:00+09:00'))
  ok('23 Dec 2026 09:00 KST (Wed): no event, no digest', edNone.length === 0)

  const edMulti = worker.cronEditions(at('2027-01-12T09:00:00+09:00'))
  ok('12 Jan 2027 09:00 KST (Tue): 3 opening alerts combined (KIIP comp #1, TOPIK IBT #18, TOPIK Speaking #13)',
    edMulti.length === 3 && edMulti.every((e) => e.kind === 'opening') &&
    ['open:kiip-comp-1:2027-01-12', 'open:topik-ibt-18:2027-01-12', 'open:topik-speaking-13:2027-01-12'].every((k) => edMulti.some((e) => e.key === k)))

  const weeklyStr = worker.buildCronNewsletterText(
    { name: 'Aziza', track: 'kiip', lang: 'uz', stage: 3 },
    at('2026-12-21T09:00:00+09:00'),
    [{ key: 'weekly:2026-12-21', kind: 'weekly' }],
  )
  ok('weekly digest has dates, 1 featured book, study nudge and app link',
    weeklyStr.includes('Iqra haftalik dayjesti') && weeklyStr.includes('Yaqin sanalar') && weeklyStr.includes('Haftaning kitobi') &&
    weeklyStr.includes('Hafta maslahati') && weeklyStr.includes('Iqra → Bugungi reja') && weeklyStr.includes('kiiptest.org'))

  const openingStr = worker.buildCronNewsletterText(
    { name: 'Aziza', track: 'kiip', lang: 'uz', stage: 3 },
    at('2026-12-22T09:00:00+09:00'),
    worker.cronEditions(at('2026-12-22T09:00:00+09:00')),
  )
  ok('opening alert has BUGUN ochiladi, 09:00–24:00 KST, exam D-18 (9 Jan) and kiiptest.org link',
    openingStr.includes('BUGUN ochiladi') && openingStr.includes('22–26-dek 2026 (09:00–24:00 KST)') &&
    openingStr.includes('9-yan 2027') && openingStr.includes('D-18') && openingStr.includes('kiiptest.org'))

  const closingStr = worker.buildCronNewsletterText(
    { name: 'Olim', track: 'topik', lang: 'en', stage: null },
    at('2026-12-20T09:00:00+09:00'),
    worker.cronEditions(at('2026-12-20T09:00:00+09:00')),
  )
  ok('closing-tomorrow alert EN: Last chance — closes tomorrow!, TOPIK IBT #17, exam 20 Feb 2027',
    closingStr.includes('Last chance — closes tomorrow!') && closingStr.includes('TOPIK IBT #17') &&
    closingStr.includes('closes tomorrow') && closingStr.includes('20 Feb 2027'))

  const multiStr = worker.buildCronNewsletterText(
    { name: 'Aziza', track: 'kiip', lang: 'uz', stage: 3 },
    at('2027-01-12T09:00:00+09:00'),
    edMulti,
  )
  ok('multiple opening alerts on one day combine into one message with all 3 rounds',
    multiStr.includes('KIIP 1-차 종합평가') && multiStr.includes('TOPIK IBT 제18회') && multiStr.includes('TOPIK 말하기 제13회') &&
    (multiStr.match(/BUGUN ochiladi/g) || []).length === 3)

  const users = [
    { id: 'u1', name: 'Aziza', telegram_chat_id: '500', telegram_notify: 1 },
    { id: 'u2', name: 'Bobur', telegram_chat_id: '501', telegram_notify: 0 },
    { id: 'u3', name: 'Nodira', telegram_chat_id: null, telegram_notify: 1 },
    { id: 'u4', name: 'Olim', telegram_chat_id: '504', telegram_notify: 1 },
  ]
  const stateByUser = {
    u1: { uiLang: 'uz', track: 'kiip' },
    u2: { uiLang: 'uz', track: 'kiip' },
    u3: { uiLang: 'en', track: 'general' },
    u4: { uiLang: 'en', track: 'topik' },
  }
  const placementByUser = { u1: { stage: 3, tier: 'standard' }, u4: { stage: null, tier: 'core' } }

  const env = makeEnv({ users, stateByUser, placementByUser })
  tgCalls = []
  const r1 = await worker.runNewsletterCron(env, at('2026-12-21T09:00:00+09:00'))
  const m1 = sentMessages()
  ok('Monday 21 Dec run: 2 opted-in linked users get the digest; notify=0 and no-chat users excluded',
    r1.ok && r1.users === 2 && r1.sent === 2 && r1.failed === 0 && m1.length === 2 &&
    m1.map((m) => m.body.chat_id).sort().join(',') === '500,504')
  ok('digest message carries 🔕 Obunani to\'xtatish (unsub) button and EN copy for the topik/en learner',
    m1.every((m) => (m.body.reply_markup?.inline_keyboard?.flat() ?? []).some((b) => b.callback_data === 'unsub')) &&
    m1.find((m) => m.body.chat_id === '504').body.text.includes('Iqra weekly digest') &&
    m1.find((m) => m.body.chat_id === '500').body.text.includes('Iqra haftalik dayjesti') &&
    ['국립국어원', '책과상상'].some((s) => m1.find((m) => m.body.chat_id === '500').body.text.includes(s)))

  tgCalls = []
  const r2 = await worker.runNewsletterCron(env, at('2026-12-21T09:00:00+09:00'))
  ok('second run on the same Monday sends 0 (D1 newsletter_sends dedupe)', r2.sent === 0 && r2.skipped === 2 && sentMessages().length === 0)

  tgCalls = []
  const r3 = await worker.runNewsletterCron(env, at('2026-12-22T09:00:00+09:00'))
  ok('next day 22 Dec: opening alert delivered once to both users', r3.sent === 2 && sentMessages().length === 2 &&
    sentMessages()[0].body.text.includes('BUGUN ochiladi'))
  tgCalls = []
  const r4 = await worker.runNewsletterCron(env, at('2026-12-22T09:00:00+09:00'))
  ok('opening alert is not sent twice', r4.sent === 0 && sentMessages().length === 0)

  tgCalls = []
  failSend = true
  const r5 = await worker.runNewsletterCron(env, at('2026-12-25T09:00:00+09:00'))
  const failedReleasesAll = [...env.__sent].every((k) => !k.includes('close:kiip-pre-1:2026-12-26'))
  ok('failed Telegram send: failed=2 and the claims are released for a retry', r5.failed === 2 && r5.sent === 0 && failedReleasesAll)
  failSend = false
  tgCalls = []
  const r6 = await worker.runNewsletterCron(env, at('2026-12-25T09:00:00+09:00'))
  ok('retry after failure delivers the closing-tomorrow alert once', r6.sent === 2 && r6.failed === 0 &&
    sentMessages()[0].body.text.includes('Ertaga oxirgi kun!'))
  tgCalls = []
  const r7 = await worker.runNewsletterCron(env, at('2026-12-25T09:00:00+09:00'))
  ok('after successful retry, another run sends 0', r7.sent === 0 && sentMessages().length === 0)

  tgCalls = []
  const r8 = await worker.runNewsletterCron(env, at('2027-01-12T09:00:00+09:00'))
  ok('combined 12 Jan run: 2 messages (one per user) covering all 3 rounds and marking all 3 edition keys',
    r8.sent === 2 && sentMessages().length === 2 && sentMessages()[0].body.text.includes('TOPIK 말하기 제13회') &&
    ['u1|open:kiip-comp-1:2027-01-12', 'u1|open:topik-ibt-18:2027-01-12', 'u1|open:topik-speaking-13:2027-01-12'].every((k) => env.__sent.has(k)))
  tgCalls = []
  const r9 = await worker.runNewsletterCron(env, at('2027-01-12T09:00:00+09:00'))
  ok('combined alerts are not repeated on a second run', r9.sent === 0 && sentMessages().length === 0)

  tgCalls = []
  const rNone = await worker.runNewsletterCron(env, at('2026-12-23T09:00:00+09:00'))
  ok('a day with no edition returns early and sends nothing', rNone.editions.length === 0 && rNone.sent === 0 && sentMessages().length === 0)
}

console.log(failures === 0 ? '\nAll v19 checks passed' : `\n${failures} v19 check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
