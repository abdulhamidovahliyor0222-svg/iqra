#!/usr/bin/env node
/**
 * v14 checks — Palette, Telegram/Kakao, Public Chat, Audio Studio, Speaking Analyzer,
 * Hick's Law, Retention, SRS ladder, Tap-word dictionary, Writing correction, Micro-tracks.
 *
 *   node tests/v14-check.mjs
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

function bundle(entry, name = 'v14-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"VITE_API_URL":""}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v14-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

const app = await bundle(`
export * from './src/data/audioLessons.ts'
export * from './src/data/microTracks.ts'
export * from './src/lib/speakingReport.ts'
export * from './src/lib/retention.ts'
export * from './src/lib/srs.ts'
export * from './src/lib/dict.ts'
export * from './src/lib/store.ts'
export { audioStudioMeta } from './src/lib/audioStudio.ts'
export { SPEAKING } from './src/data/speaking.ts'
`)
const worker = await bundle(
  `
export { verifyTelegramAuth, telegramDataCheckString, buildKakaoAuthUrl, KAKAO_CLIENT_ID, KAKAO_REDIRECT_URI, KAKAO_SCOPES } from './worker/src/auth.ts'
export { PUBLIC_CHAT_DAILY_LIMIT, PUBLIC_CHAT_MAX_CHARS, publicChatDay, reservePublicChat } from './worker/src/publicChat.ts'
export { normaliseWriting, WRITING_SYSTEM } from './worker/src/writing.ts'
export { PUBLIC_CONCIERGE_SYSTEM } from './worker/src/knowledge.ts'
`,
  'v14-worker-entry.ts',
)

const { verifyTelegramAuth, telegramDataCheckString, buildKakaoAuthUrl, KAKAO_CLIENT_ID, KAKAO_REDIRECT_URI, KAKAO_SCOPES } = worker
const { PUBLIC_CHAT_DAILY_LIMIT, publicChatDay, reservePublicChat } = worker

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/* 1 ── Telegram HMAC ─────────────────────────────────────────────────────── */
console.log('\n1. Telegram Login Widget HMAC-SHA256')
{
  const enc = new TextEncoder()
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  const BOT = '123456:TEST-bot-token-for-iqra'
  const now = 1_797_500_000_000
  const payload = { id: 987654321, first_name: 'Aziza', last_name: 'K', username: 'aziza_k', auth_date: Math.floor(now / 1000), photo_url: '' }
  const dcs = telegramDataCheckString(payload)
  const secret = await crypto.subtle.digest('SHA-256', enc.encode(BOT))
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = hex(await crypto.subtle.sign('HMAC', key, enc.encode(dcs)))
  const good = await verifyTelegramAuth({ ...payload, hash: sig }, BOT, now)
  ok('valid payload verifies', good.ok && good.user.id === '987654321' && good.user.name === 'Aziza K')
  const tampered = await verifyTelegramAuth({ ...payload, first_name: 'Mallory', hash: sig }, BOT, now)
  ok('tampered payload is refused', !tampered.ok && tampered.error === 'bad_hash')
  const expired = await verifyTelegramAuth({ ...payload, hash: sig }, BOT, now + 25 * 3600_000)
  ok('old auth_date is refused as expired', !expired.ok && expired.error === 'expired')
  const missing = await verifyTelegramAuth({ first_name: 'X' }, BOT, now)
  ok('missing id/hash is refused', !missing.ok && missing.error === 'missing_fields')
  ok('data-check-string is sorted key=value lines', dcs.split('\n')[0].startsWith('auth_date=') && dcs.split('\n').length === 5)
}

/* 2 ── Kakao OAuth config ────────────────────────────────────────────────── */
console.log('\n2. KakaoTalk OAuth 2.0 config')
{
  ok('client id is Iqra app 1700603', KAKAO_CLIENT_ID === 'fb042a7c9e549f335592166f3e253153')
  ok('redirect uri is the Iqra domain callback (never workers.dev)', KAKAO_REDIRECT_URI === 'https://iqra.useclasspilot.com/api/auth/kakao/callback' && !KAKAO_REDIRECT_URI.includes('workers.dev'))
  const u = new URL(buildKakaoAuthUrl({ state: 'abc123' }))
  ok('authorize url host', u.origin === 'https://kauth.kakao.com' && u.pathname === '/oauth/authorize')
  ok('client_id, redirect_uri, response_type=code', u.searchParams.get('client_id') === KAKAO_CLIENT_ID && u.searchParams.get('redirect_uri') === KAKAO_REDIRECT_URI && u.searchParams.get('response_type') === 'code')
  ok('scope is profile_nickname profile_image', u.searchParams.get('scope') === 'profile_nickname profile_image' && KAKAO_SCOPES.join(' ') === 'profile_nickname profile_image')
  ok('state travels in the url', u.searchParams.get('state') === 'abc123')
  const indexSrc = readFileSync(resolve(root, 'worker/src/index.ts'), 'utf8')
  ok('config exposes telegramBotUsername & kakaoEnabled', indexSrc.includes("telegramBotUsername: 'iqra_uz_bot'") && indexSrc.includes('kakaoEnabled: true'))
  ok('telegram + kakao routes exist', indexSrc.includes("'/api/auth/telegram'") && indexSrc.includes("'/api/auth/kakao'") && indexSrc.includes("'/api/auth/kakao/callback'"))
}

/* 3 ── Public chat rate limit ────────────────────────────────────────────── */
console.log('\n3. Public concierge per-IP rate limit')
{
  ok('limit is 12 per day', PUBLIC_CHAT_DAILY_LIMIT === 12)
  const rows = new Map()
  const fakeDb = {
    prepare(sql) {
      let args = []
      const stmt = {
        bind(...a) {
          args = a
          return stmt
        },
        async run() {
          const [ip, day, , limit] = args
          const k = `${ip}|${day}`
          const cur = rows.get(k) ?? 0
          if (cur < limit) {
            rows.set(k, cur + 1)
            return { meta: { changes: 1 } }
          }
          return { meta: { changes: 0 } }
        },
        async first() {
          const k = `${args[0]}|${args[1]}`
          return rows.has(k) ? { count: rows.get(k) } : null
        },
      }
      return stmt
    },
  }
  const env = { DB: fakeDb }
  const day = publicChatDay(Date.parse('2026-12-18T10:00:00Z'))
  let allowed = 0
  let last = null
  for (let i = 0; i < 12; i++) {
    const g = await reservePublicChat(env, '1.2.3.4', day, 12, 1_800_000_000_000 + i)
    if (g.allowed) allowed += 1
    last = g
  }
  ok('12 questions allowed per IP per day', allowed === 12 && last.remaining === 0)
  const blocked = await reservePublicChat(env, '1.2.3.4', day, 12, 1_800_000_000_100)
  ok('the 13th is refused', !blocked.allowed)
  const otherIp = await reservePublicChat(env, '5.6.7.8', day, 12, 1_800_000_000_101)
  ok('another IP still has its own 12', otherIp.allowed && otherIp.remaining === 11)
  const nextDay = await reservePublicChat(env, '1.2.3.4', '2026-12-19', 12, 1_800_000_000_102)
  ok('a new day resets the counter', nextDay.allowed)
  ok('concierge prompt demands JSON and knows Audio Studio', worker.PUBLIC_CONCIERGE_SYSTEM.includes('JSON object') && worker.PUBLIC_CONCIERGE_SYSTEM.includes('Audio Studio'))
}

/* 4 ── Audio Studio UZ/EN ────────────────────────────────────────────────── */
console.log('\n4. Audio Studio lessons (UZ + EN)')
{
  const { AUDIO_LESSONS, AUDIO_CATEGORIES, AUDIO_LESSON_COUNT, audioLessonById, audioLessonSeconds, audioStudioMeta } = app
  ok('four categories', AUDIO_CATEGORIES.length === 4 && ['hangul', 'kiip', 'life', 'topik'].every((k) => AUDIO_CATEGORIES.some((c) => c.key === k)))
  ok('at least 12 lessons', AUDIO_LESSON_COUNT >= 12, `${AUDIO_LESSON_COUNT}`)
  ok('ids are unique', new Set(AUDIO_LESSONS.map((l) => l.id)).size === AUDIO_LESSONS.length)
  ok('every lesson has uz + en title and sub', AUDIO_LESSONS.every((l) => l.title_uz.length > 2 && l.title_en.length > 2 && l.sub_uz.length > 2 && l.sub_en.length > 2))
  ok('every lesson has 4+ bilingual segments', AUDIO_LESSONS.every((l) => l.segments.length >= 4 && l.segments.every((s) => s.ko.trim() && s.uz.trim() && s.en.trim())))
  ok('every lesson has bilingual notes', AUDIO_LESSONS.every((l) => l.notes.uz.length >= 2 && l.notes.en.length >= 2))
  ok('every lesson has 4 flashcards and 2 valid quizzes', AUDIO_LESSONS.every((l) => l.flashcards.length >= 4 && l.quiz.length >= 2 && l.quiz.every((q) => q.q_uz && q.q_en && q.answer >= 0 && q.answer < q.options.length && q.hint_uz && q.hint_en)))
  ok('categories cover Hangul, KIIP, Life, TOPIK', ['hangul', 'kiip', 'life', 'topik'].every((c) => AUDIO_LESSONS.some((l) => l.category === c)))
  ok('lesson lookup + duration work', Boolean(audioLessonById('a-h1')) && audioLessonSeconds(audioLessonById('a-h1')) > 0)
  const meta = audioStudioMeta(AUDIO_LESSONS[0], 1, 'en')
  ok('lockscreen metadata is localized', meta.title === AUDIO_LESSONS[0].title_en && meta.artist.includes('2/') && meta.album.includes('Audio Studio'))
  ok('uz metadata is localised', audioStudioMeta(AUDIO_LESSONS[0], 0, 'uz').album.includes('Ovozli dars'))
}

/* 5 ── Speaking Report Card + FunPik analyzer ─────────────────────────────── */
console.log('\n5. AI Speaking Report + word-by-word analyzer')
{
  const { buildSpeakingReport, analyzeSpeech, SPEAKING_GOAL, speakingBand, expectedSeconds } = app
  const prompt = app.SPEAKING[0]
  const goodMetrics = { seconds: expectedSeconds(prompt), voiced: 0.85, pauses: 0 }
  const rep = buildSpeakingReport(goodMetrics, prompt)
  ok('three scores + overall within 0..100', [rep.fluency, rep.vocabulary, rep.complexity, rep.overall].every((n) => n >= 0 && n <= 100))
  ok('band & goal', ['A', 'B', 'C'].includes(rep.band) && SPEAKING_GOAL === 80 && speakingBand(85) === 'A')
  ok('natural Korean corrections come from data', rep.corrections.length >= 1 && rep.corrections.every((c) => c.from_ko && c.to_ko && c.why_uz && c.why_en))
  ok('vocab + tips present', rep.vocab.length >= 3 && rep.tips.length >= 1)
  const weak = buildSpeakingReport({ seconds: 1.5, voiced: 0.3, pauses: 0 }, prompt)
  ok('short, hesitant recording scores lower', weak.overall < rep.overall)
  const anMetrics = { seconds: expectedSeconds(prompt) + 1.1, voiced: 0.8, pauses: 2 }
  const rep2 = buildSpeakingReport(anMetrics, prompt)
  const an = analyzeSpeech(prompt, anMetrics, rep2)
  ok('tokens cover every word', an.tokens.length === prompt.lines.join(' ').split(/\s+/).length)
  ok('pause markers inserted (||) where the learner paused', an.tokens.filter((t) => t.pauseAfter).length >= 1 && an.markedText.includes('||') && an.pauseCount === 2)
  ok('token states are colour-coded ok/slow/pause/missed', an.tokens.every((t) => ['ok', 'slow', 'pause', 'missed'].includes(t.state)))
  ok('pace compares reference vs my voice with delta', Math.abs(an.mySec - an.referenceSec - an.deltaSec) < 0.11 && an.referenceSec > 0 && an.mySec > 0)
  ok('verdict mentions the paused count', an.verdict.en.includes('paused 2 times') && an.verdict.uz.includes('2 marta'))
  const cut = analyzeSpeech(prompt, { seconds: 2, voiced: 0.5, pauses: 0 }, rep)
  ok('a cut-off recording marks the tail missed', cut.tokens.some((t) => t.state === 'missed'))
}

/* 6 ── Hick's Law + retention ─────────────────────────────────────────────── */
console.log('\n6. Hick’s Law + retention psychology')
{
  const { primaryCtaOf, PRIMARY_CTA_MINUTES, mysteryRewardFor, rollMystery, applyStreakFreeze, streakWithFreeze, freezesEarned, ENDOWED_HEAD_START, WELCOME_AI_CREDITS, addDaysKey, MAX_FREEZES } = app
  ok('primary CTA is exactly 3 minutes', PRIMARY_CTA_MINUTES === 3)
  const hangul = primaryCtaOf({ hangulDone: 2, hangulTotal: 7, nextRoute: 'sozlar', nextTitleUz: 'Takrorlash', nextMeta: '20 karta', allDone: false })
  ok('Hangul first while unfinished', hangul.key === 'hangul' && hangul.route === 'boshlash' && hangul.minutes === 3)
  ok('bilingual CTA titles', hangul.title_en === 'Start Today’s 3-Min Lesson' && hangul.title_uz.includes('3 daqiqalik'))
  const lesson = primaryCtaOf({ hangulDone: 7, hangulTotal: 7, nextRoute: 'grammatika', nextTitleUz: 'Grammatika', nextMeta: '8 mashq', allDone: false })
  ok('then the next unfinished step', lesson.key === 'lesson' && lesson.route === 'grammatika')
  const done = primaryCtaOf({ hangulDone: 7, hangulTotal: 7, nextRoute: 'grammatika', nextTitleUz: 'G', nextMeta: '8', allDone: true })
  ok('when today is done → 3-min ear review', done.key === 'done' && done.route === 'audio')
  ok('mystery reward ranges', mysteryRewardFor(0.1).kind === 'none' && mysteryRewardFor(0.6).kind === 'xp' && mysteryRewardFor(0.9).kind === 'xp' && mysteryRewardFor(0.98).kind === 'hint')
  ok('rollMystery always returns a valid reward', ['none', 'xp', 'hint'].includes(rollMystery().kind))
  ok('endowed progress constants', ENDOWED_HEAD_START === 15 && WELCOME_AI_CREDITS === 20)
  const today = '2026-12-18'
  const yest = addDaysKey(today, -1)
  const active = (k) => k === today || k === '2026-12-16' // yesterday missed
  const fr = applyStreakFreeze(active, today, 1, [])
  ok('streak freeze covers a missed yesterday', fr.consumed && fr.freezes === 0 && fr.freezeDays.includes(yest))
  ok('streak survives with the freeze day', streakWithFreeze(active, today, fr.freezeDays) === 3)
  ok('no freeze → streak stops', streakWithFreeze(active, today, []) === 1)
  ok('a freeze is earned every 7 days, capped', freezesEarned(7, 0) === 1 && freezesEarned(21, 0) === MAX_FREEZES)
}

/* 7 ── SRS ladder + tap-word dictionary + writing ──────────────────────────── */
console.log('\n7. SRS ladder · tap-word dictionary · writing correction')
{
  const { SRS_LADDER, srsGoodInterval, srsRung, srsPreviewGood } = app
  ok('ladder is 1 · 3 · 7 · 14 · 30 days', SRS_LADDER.join(',') === '1,3,7,14,30')
  ok('good answers climb the ladder', srsGoodInterval(0) === 1 && srsGoodInterval(1) === 3 && srsGoodInterval(2) === 7 && srsGoodInterval(3) === 14 && srsGoodInterval(4) === 30 && srsGoodInterval(9) === 30)
  ok('rung + preview helpers', srsRung(7) === 2 && srsRung(0) === 0 && srsPreviewGood(1) === 3)
  const { lookupKo, tokenizeKo, DICT_SIZE, findPhraseWith } = app
  ok('dictionary is built from the deck', DICT_SIZE >= 40, `${DICT_SIZE} words`)
  ok('exact lookup works', lookupKo('사과')?.uz?.length > 0 || lookupKo('분리수거')?.uz?.length > 0)
  ok('conjugated form finds the stem', lookupKo('버려요')?.uz === 'tashlamoq' || Boolean(findPhraseWith('공부하고')))
  ok('tokenizer splits Korean words and keeps punctuation', tokenizeKo('안녕하세요? 저는 학생입니다.').filter((t) => t.korean).length === 3)
  const { normaliseWriting, WRITING_SYSTEM } = worker
  const w = normaliseWriting({ corrected_ko: '저는 학생이에요.', natural_ko: '저는 학생이에요.', score: 82.4, corrections: [{ from_ko: '학생이에요', to_ko: '학생이에요', why_uz: 'x', why_en: 'x' }], feedback_uz: 'Yaxshi', feedback_en: 'Good' }, '저는 학생이에요')
  ok('writing result is normalised', w && w.score === 82 && w.corrections.length === 1 && WRITING_SYSTEM.includes('corrected_ko'))
  ok('writing rejects empty output', normaliseWriting({}, '') === null)
}

/* 8 ── Micro-tracks, palette, meta, demo photos ────────────────────────────── */
console.log('\n8. Micro-tracks · palette · meta · assets')
{
  const { MICRO_TRACKS, MICRO_TRACK_COUNT } = app
  ok(
    'eight Life-in-Korea micro-tracks',
    MICRO_TRACK_COUNT === 8 &&
      ['job', 'bank-hospital', 'university', 'visa-kiip', 'housing', 'transport', 'delivery', 'pharmacy-shopping'].every((k) =>
        MICRO_TRACKS.some((m) => m.key === k),
      ),
  )
  ok(
    'every micro-track carries an Extra Tip & Video block and a vector icon key (no emoji)',
    MICRO_TRACKS.every(
      (m) => m.icon && !('emoji' in m) && m.extra && m.extra.tip_uz && m.extra.tip_en && m.extra.video_uz && m.extra.video_en && m.extra.video_query,
    ),
  )
  ok('every track is bilingual with phrases and a quiz', MICRO_TRACKS.every((m) => m.title_uz && m.title_en && m.desc_uz && m.desc_en && m.phrases.length >= 4 && m.phrases.every((p) => p.ko && p.uz && p.en) && m.exchange.length >= 2 && m.quiz.length >= 2 && m.quiz.every((q) => q.answer >= 0 && q.answer < q.options.length)))
  const css = readFileSync(resolve(root, 'src/index.css'), 'utf8')
  ok('Warm Paper #FAF8F5 + Sage Teal #1E6F73 tokens', css.includes('250 248 245') && css.includes('30 111 115') && css.includes('#e8f2ef'))
  ok('Soft Obsidian #12161F + Muted Turquoise #38B2AC tokens', css.includes('18 22 31') && css.includes('56 178 172') && css.includes('#142b2e'))
  const html = readFileSync(resolve(root, 'index.html'), 'utf8')
  ok('OG + Twitter preview image is a descriptive 1200×630 PNG', html.includes('https://iqra.useclasspilot.com/iqra-korean-learning-kiip-topik-og-preview.png') && html.includes('og:image:width" content="1200"') && html.includes('og:image:height" content="630"') && html.includes('twitter:image'))
  const landing = readFileSync(resolve(root, 'src/screens/Landing.tsx'), 'utf8')
  ok('demo photos replace the flat SVG', landing.includes('/iqra-jamoa-uzbek-learner-cafe-korean-study-post.png') && landing.includes('/iqra-jamoa-uzbek-learner-desk-korean-notes-post.png') && !landing.includes('fontFamily="\'Noto Sans KR\', sans-serif"'))
  ok('hero preview English strings fixed', landing.includes("pick('Bugun', 'Today')") && landing.includes('in Uzbek & English') && !landing.includes('Iqra v9'))
  ok('header install button hidden below 640px', landing.includes('nav-install tap hidden h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold sm:inline-flex'))
  const appSrc = readFileSync(resolve(root, 'src/App.tsx'), 'utf8')
  ok('Audio Studio, Micro-tracks, Writing, Typing, Speech routes are mounted', ['AudioStudio', 'MicroTracks', 'WritingCoach', 'TypingSprint'].every((c) => appSrc.includes(c)))
}

console.log(failures === 0 ? '\nAll v14 checks passed' : `\n${failures} v14 check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
