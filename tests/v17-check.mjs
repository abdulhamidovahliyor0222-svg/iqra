#!/usr/bin/env node
/**
 * v17 checks — clean Video Studio (no Screen-Off Audio), strict language matching, real Uzbek
 * neural TTS (uz-UZ-SardorNeural), English-only AI Study Packs, Lock Screen controls on Audio
 * Studio, the ChatGPT/Claude-style AI Ustoz sheet + conversations API + Google Search grounding,
 * and the English footer copy.
 *
 *   node tests/v17-check.mjs
 */
import { buildSync } from 'esbuild'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

function bundle(entry, name = 'v17-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"VITE_API_URL":""}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v17-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

const app = await bundle(`
export * from './src/data/videoStudio.ts'
export { enablePlaybackAudioSession, LOCK_ARTWORK, setLockMetadata, safeActionHandler } from './src/lib/mediaSession.ts'
export { mergeStudioCards, mergeStudioQuiz, formatStudioPackNotes } from './src/lib/studioPack.ts'
`)
const worker = await bundle(
  `
export { normaliseStudioPack, hasUzbekProse, STUDIO_PACK_SYSTEM } from './worker/src/ai.ts'
export { TTS_VOICES, ttsRoute, parseTts, isMp3, synthesizeEdge } from './worker/src/tts.ts'
`,
  'v17-worker-entry.ts',
)

const {
  STUDIO,
  STUDIO_TRACKS,
  studioFor,
  studioPoolFor,
  studioLang,
  enablePlaybackAudioSession,
  LOCK_ARTWORK,
  setLockMetadata,
  mergeStudioCards,
  mergeStudioQuiz,
  formatStudioPackNotes,
} = app
const { normaliseStudioPack, hasUzbekProse, STUDIO_PACK_SYSTEM, TTS_VOICES, ttsRoute, parseTts, isMp3, synthesizeEdge } = worker

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const read = (rel) => readFileSync(join(root, rel), 'utf8')

/* 1 ── Video Studio: clean lesson (no Screen-Off Audio) + strict language matching ─────────── */
console.log('\n1. Video Studio — clean lesson, Screen-Off Audio removed, strict language matching')
{
  ok('ScreenOffAudio component and screenOffAudio lib are removed', !existsSync(join(root, 'src/components/ScreenOffAudio.tsx')) && !existsSync(join(root, 'src/lib/screenOffAudio.ts')))
  const vs = read('src/components/VideoStudio.tsx')
  ok('VideoStudio has no ScreenOffAudio / Fon rejimida tinglash / video-screenoff',
    !/ScreenOffAudio|screenOff|Fon rejimida|Listen with Screen Off|video-screenoff/i.test(vs))
  ok('VideoStudio uses strict studioPoolFor({ lang, filter })', vs.includes('studioPoolFor(track, { lang, filter })') && !vs.includes('!== want'))
  ok('AudioStudio no longer references screenOffAudio', !/screenOff/i.test(read('src/screens/AudioStudio.tsx')))

  const wanted = ['I9RlXhc90Gk', 'Flc75bM6Iyo', 'eKDb34BGdYY', '9tHn-nPJsH8', 'uNDf0V06m0w', 'va7yo8-XVHg', 'P1OowOLWf8A', 'd3sb_A7BWgY', '2tA9dSSDCgk', 'sG4pYMsouoA', 'eX7qso8bOrk', 'mG3eFqsO8Vo']
  ok('catalog carries the verified Uzbek + English lessons', wanted.every((id) => STUDIO.some((v) => v.yt === id)), `${STUDIO.length} lessons`)
  ok('ids are unique and 11 characters', new Set(STUDIO.map((v) => v.yt)).size === STUDIO.length && STUDIO.every((v) => /^[A-Za-z0-9_-]{11}$/.test(v.yt)))

  const enKiip = studioFor('kiip', { lang: 'en' })
  const enTopik = studioFor('topik', { lang: 'en' })
  const enGeneral = studioPoolFor('general', { lang: 'en' })
  const uzKiip = studioFor('kiip', { lang: 'uz' })
  const uzTopik = studioFor('topik', { lang: 'uz' })
  const uzGeneral = studioPoolFor('general', { lang: 'uz' })
  ok('English KIIP list is non-empty and 100% English-taught', enKiip.length >= 4 && enKiip.every((v) => studioLang(v) === 'en'), `${enKiip.length} lessons`)
  ok('English TOPIK list is non-empty and 100% English-taught', enTopik.length >= 5 && enTopik.every((v) => studioLang(v) === 'en'), `${enTopik.length} lessons`)
  ok('English General list is non-empty and 100% English-taught', enGeneral.length >= 5 && enGeneral.every((v) => studioLang(v) === 'en'), `${enGeneral.length} lessons`)
  ok('Uzbek KIIP / TOPIK / General lists are non-empty and 100% Uzbek-taught',
    uzKiip.length >= 4 && uzKiip.every((v) => studioLang(v) === 'uz')
    && uzTopik.length >= 3 && uzTopik.every((v) => studioLang(v) === 'uz')
    && uzGeneral.length >= 5 && uzGeneral.every((v) => studioLang(v) === 'uz'),
    `${uzKiip.length}/${uzTopik.length}/${uzGeneral.length}`)
  ok('no Uzbek Ibrat Farzandlari video appears in any English list',
    studioPoolFor('all', { lang: 'en' }).every((v) => studioLang(v) === 'en' && v.author !== 'Ibrat Farzandlari'))
  ok('Uzbek All list contains only Uzbek-taught lessons (incl. Ibrat Farzandlari)',
    studioPoolFor('all', { lang: 'uz' }).every((v) => studioLang(v) === 'uz') && studioPoolFor('all', { lang: 'uz' }).some((v) => v.author === 'Ibrat Farzandlari'))
  ok('explicit language filter still browses the other language on purpose',
    studioPoolFor('all', { lang: 'en', filter: 'uz' }).every((v) => studioLang(v) === 'uz'))
  ok('lists are sorted 0% → 100%', [enKiip, enTopik, enGeneral, uzKiip, uzTopik, uzGeneral].every((l) => l.every((v, i) => i === 0 || v.level >= l[i - 1].level)))

  const bugun = read('src/screens/Bugun.tsx')
  ok('Bugun TodayVideoCard passes the UI language to studioFor', /const lang = useUiLang\(\)/.test(bugun) && /studioFor\('kiip', \{ lang \}\)/.test(bugun) && /studioFor\('topik', \{ lang \}\)/.test(bugun))
  ok('Bugun TodayVideoCard exposes data-video-id + data-lang for verification', bugun.includes('data-video-id={v.id}') && bugun.includes('data-lang={studioLang(v)}'))
  const mashq = read('src/screens/Mashq.tsx')
  ok('Mashq video picks count only the UI language', mashq.includes("studioCount = (t: string, lang: 'uz' | 'en')") && mashq.includes('studioLang(v) === lang') && mashq.includes('toolsFor(track, microDone, s.uiLang)'))

  ok('every lesson has 3+ flashcards, 2+ quiz items and both-language notes',
    STUDIO.every((v) => v.cards.length >= 3 && v.quiz.length >= 2
      && v.quiz.every((q) => q.answer >= 0 && q.answer < q.options.length)
      && v.points_uz.length > 0 && v.points_en.length === v.points_uz.length && v.title_en && v.title_uz))
  ok('every English-taught lesson keeps its English prose pure (no Uzbek words)',
    STUDIO.filter((v) => studioLang(v) === 'en').every((v) =>
      !hasUzbekProse([v.title_en, v.desc_en, ...v.points_en, ...v.cards.map((c) => c.en), ...v.quiz.flatMap((q) => [q.q_en, q.hint_en, ...(q.options_en ?? q.options)])].join(' ')),
    ))
}

/* 2 ── Lock Screen Media Session stays on Audio Studio + persistent mini-player ────────────── */
console.log('\n2. iOS audioSession + Media Session on Audio Studio / mini-player')
{
  const fakeNav = { audioSession: { type: 'none' } }
  ok('playback audio session is enabled', enablePlaybackAudioSession(fakeNav) === true && fakeNav.audioSession.type === 'playback')
  ok('browsers without audioSession return false safely', enablePlaybackAudioSession({}) === false && enablePlaybackAudioSession(null) === false)
  const throwing = {}
  Object.defineProperty(throwing, 'audioSession', { get() { throw new Error('blocked') } })
  ok('a locked audioSession getter never throws', enablePlaybackAudioSession(throwing) === false)
  ok('lock artwork is the app icon at /icons/icon-512.png', LOCK_ARTWORK[0].src === '/icons/icon-512.png' && LOCK_ARTWORK[0].sizes === '512x512' && LOCK_ARTWORK[0].type === 'image/png')
  if (typeof globalThis.MediaMetadata === 'undefined') {
    globalThis.MediaMetadata = class MediaMetadata {
      constructor(init = {}) { Object.assign(this, init) }
    }
  }
  const fakeSession = {}
  setLockMetadata(fakeSession, 'Test title', 'Test album')
  const md = fakeSession.metadata
  ok('MediaMetadata carries title / artist Iqra / album / artwork', md && md.title === 'Test title' && md.artist === 'Iqra' && md.album === 'Test album' && md.artwork && md.artwork[0].src === '/icons/icon-512.png')

  const audio = read('src/lib/audioStudio.ts')
  for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack', 'stop']) {
    ok(`Audio Studio binds «${a}»`, new RegExp(`safeActionHandler\\(ms,\\s*'${a}'`).test(audio))
  }
  ok('Audio Studio enables the iOS playback audio session', audio.includes('enablePlaybackAudioSession()'))
  ok('Audio Studio pushes lock-screen metadata via setLockMetadata', audio.includes('setLockMetadata(ms, meta.title, meta.album)'))
  const mini = read('src/components/MiniPlayer.tsx')
  ok('persistent mini-player keeps audio-mini-player controls', mini.includes('audio-mini-player') && mini.includes('audio-mini-play') && mini.includes('audio-mini-expand'))
  ok('Video Studio no longer stops any screen-off briefing when opening a lesson', !vsHasScreenOff())
  function vsHasScreenOff() { return /screenOff/i.test(read('src/components/VideoStudio.tsx')) }
}

/* 3 ── Deep AI Study Pack: validation, merge and 100% English when lang=en ─────────────────── */
console.log('\n3. Deep AI Study Pack (English-only when lang="en")')
{
  const makeRaw = (nCards = 8, nQuiz = 5, lang = 'en') => ({
    title: lang === 'en' ? 'KIIP Level 1 · 이에요/예요, Part 1' : '1-dars · Koreya bilan tanishuv',
    overview: lang === 'en'
      ? "This lesson introduces the polite endings 이에요 and 예요, which mean «is, am, are» in Korean. You will learn when to use each ending after a consonant or a vowel."
      : 'Bu dars koreys tilining asoslari haqida.',
    grammar: [1, 2, 3].map(() => ({
      pattern: '이에요/예요',
      explanation: lang === 'en' ? 'Attach 이에요 after a consonant and 예요 after a vowel.' : 'Muloyim hozirgi zamon oxiri.',
      examples: [{ ko: '학생이에요', ro: 'haksaeng-ieyo', meaning: lang === 'en' ? 'I am a student' : 'Men talabaman' }],
    })),
    usageRules: lang === 'en' ? ['Use 이에요 after a batchim.', 'Use 예요 after a vowel.', 'Make a question with a rising tone.'] : ['rule 1', 'rule 2', 'rule 3'],
    cultureTips: lang === 'en' ? ['Koreans often drop the subject once it is clear.', 'Polite endings are the default with strangers.'] : ['tip 1', 'tip 2'],
    subtitles: Array.from({ length: 6 }, (_, i) => ({ ko: `안녕하세요 ${i + 1}`, ro: 'annyeonghaseyo', meaning: lang === 'en' ? `Hello ${i + 1}` : 'Salom' })),
    flashcards: Array.from({ length: nCards }, (_, i) => ({ ko: `단어${i}`, ro: `daneo${i}`, meaning: lang === 'en' ? `word ${i}` : `so‘z ${i}` })),
    quiz: Array.from({ length: nQuiz }, (_, i) => ({
      q: lang === 'en' ? `Question ${i + 1}: which ending follows a vowel?` : `Savol ${i + 1}?`,
      options: ['예요', '이에요', '을', '가'],
      answer: 0,
      hint: lang === 'en' ? 'Think of a noun ending in a vowel.' : 'B ga qarang',
      explanation: lang === 'en' ? '예요 follows a noun that ends in a vowel.' : 'To‘g‘ri javob b.',
    })),
    studyTip: lang === 'en' ? 'Say each new ending aloud with a noun you already know.' : 'Har kuni 5 daqiqa mashq qiling.',
  })

  const en = normaliseStudioPack(makeRaw(8, 5, 'en'), 'en', 'fallback')
  ok('pure English pack is accepted for lang="en"',
    Boolean(en) && en.lang === 'en' && en.flashcards.length === 8 && en.quiz.length === 5 && en.subtitles.length === 6,
    en ? `${en.flashcards.length} cards, ${en.quiz.length} quiz` : 'null')

  const mixed = makeRaw(8, 5, 'en')
  mixed.overview = 'Bu dars 이에요 va 예요 qo‘shimchalarini o‘rgatadi.'
  ok('a pack with an Uzbek sentence is rejected for lang="en"', normaliseStudioPack(mixed, 'en', 'x') === null)

  const mixedCard = makeRaw(8, 5, 'en')
  mixedCard.flashcards[2].meaning = 'so‘z ning ma’nosi'
  ok('a single Uzbek flashcard meaning rejects the English pack', normaliseStudioPack(mixedCard, 'en', 'x') === null)

  const uz = normaliseStudioPack(makeRaw(8, 5, 'uz'), 'uz', 'fallback')
  ok('the same Uzbek pack is valid for lang="uz"', Boolean(uz) && uz.lang === 'uz')

  ok('hasUzbekProse recognises Uzbek letters/words but accepts English with curly apostrophes',
    hasUzbekProse('dars uchun to‘g‘ri javob') === true && hasUzbekProse('so‘z') === true && hasUzbekProse('Don’t worry — it’s easy.') === false)

  ok('worker system prompt demands 100% English prose when lang="en"',
    STUDIO_PACK_SYSTEM.includes('lang="en"') && STUDIO_PACK_SYSTEM.includes('English ONLY') && STUDIO_PACK_SYSTEM.includes('at least 8') && STUDIO_PACK_SYSTEM.includes('subtitles'))
  const idx = read('worker/src/index.ts')
  ok('worker exposes POST /api/studio/pack and mentions 100% English on retry',
    idx.includes("'/api/studio/pack'") && idx.includes('studio_packs WHERE video_id = ?1 AND lang = ?2') && idx.includes('100% of the prose in English'))

  // Merge contract with an English pack on an English lesson.
  const engVideo = STUDIO.find((v) => v.id === 'ke1')
  const mergedCards = mergeStudioCards(engVideo.cards, en, 'en')
  ok('AI flashcards append cleanly to an English lesson deck', mergedCards.length >= engVideo.cards.length + 8 && mergedCards.filter((c) => c.ai).length === 8, `${mergedCards.length} total`)
  const mergedQuiz = mergeStudioQuiz(engVideo.quiz, en)
  ok('AI quiz appends with explanations', mergedQuiz.length >= engVideo.quiz.length + 5 && mergedQuiz.filter((q) => q.ai).length === 5 && mergedQuiz.filter((q) => q.ai).every((q) => q.options.length === 4 && q.explanation))
  const notes = formatStudioPackNotes(en)
  ok('English notes formatter uses English headings only', notes.includes('GRAMMAR PATTERNS') && notes.includes('USAGE RULES') && notes.includes('CULTURE TIPS') && notes.includes('STUDY TIP') && !notes.includes('GRAMMATIKA'))
  ok('too few flashcards / quiz questions are still rejected', normaliseStudioPack(makeRaw(7, 5, 'en'), 'en', 'x') === null && normaliseStudioPack(makeRaw(8, 4, 'en'), 'en', 'x', true) === null)
}

/* 4 ── Real Uzbek neural TTS (no Turkish transliteration hack) ─────────────────────────────── */
console.log('\n4. Uzbek TTS — real uz-UZ-SardorNeural via Edge Read Aloud; clean ko/en voices')
{
  ok('voices: uz-UZ-SardorNeural / ko-KR-SunHiNeural / en-US-AriaNeural',
    TTS_VOICES.uz === 'uz-UZ-SardorNeural' && TTS_VOICES.ko === 'ko-KR-SunHiNeural' && TTS_VOICES.en === 'en-US-AriaNeural', JSON.stringify(TTS_VOICES))
  const uzRoute = ttsRoute({ text: 'Koreya bilan tanishuv', lang: 'uz' })
  const koRoute = ttsRoute({ text: '안녕', lang: 'ko' })
  const enRoute = ttsRoute({ text: 'Hello', lang: 'en' })
  const ruRoute = ttsRoute({ text: 'Привет', lang: 'ru' })
  ok('Uzbek routes to the Edge neural voice (uz-UZ-SardorNeural), never Turkish',
    uzRoute.engine === 'edge' && uzRoute.voice === 'uz-UZ-SardorNeural' && uzRoute.tl !== 'tr', JSON.stringify(uzRoute))
  ok('Korean routes to Google ko with ко-KR-SunHiNeural fallback voice', koRoute.engine === 'google' && koRoute.tl === 'ko' && koRoute.voice === 'ko-KR-SunHiNeural', JSON.stringify(koRoute))
  ok('English routes to Google en with en-US-AriaNeural fallback voice', enRoute.engine === 'google' && enRoute.tl === 'en' && enRoute.voice === 'en-US-AriaNeural', JSON.stringify(enRoute))
  ok('Russian routes to Google ru', ruRoute.engine === 'google' && ruRoute.tl === 'ru')

  const tts = read('worker/src/tts.ts')
  ok('worker tts uses Microsoft Edge Read Aloud websocket + Sec-MS-GEC', tts.includes('api.msedgeservices.com/tts/cognitiveservices/websocket/v1') && tts.includes('Sec-MS-GEC') && tts.includes('audio-24khz-48kbitrate-mono-mp3'))
  ok('Turkish transliteration hack is gone', !/uzToTurkish|tl=tr|lang:\s*'tr'|Turkish voice/.test(tts))
  ok('Edge synthesizer and MP3 sniff are exported', typeof synthesizeEdge === 'function' && isMp3(new Uint8Array(200).fill(0).map((_, i) => [0x49,0x44,0x33][i] ?? 0)) === true && isMp3(new Uint8Array(200).fill(0).map((_, i) => [0xff,0xfb,0x90,0x64][i] ?? 0)) === true && isMp3(null) === false)
  ok('parseTts accepts text/lang and rejects empty/too-long text',
    parseTts(new URL('https://x/api/tts?text=안녕&lang=ko')).ok === true
    && parseTts(new URL('https://x/api/tts?text=&lang=ko')).ok === false
    && parseTts(new URL('https://x/api/tts?text=' + 'a'.repeat(201) + '&lang=uz')).ok === false)
  const idx = read('worker/src/index.ts')
  ok('worker route passes the R2 bucket + edge cache to synthesize (plus the cache-miss rate gate)', idx.includes('synthesize(parsed.req, cache, env.UPLOADS,') && idx.includes('rateLimit(env, `tts:ip:'))
}

/* 5 ── AI Ustoz: ChatGPT/Claude UI, conversations delete, Google Search grounding ───────────── */
console.log('\n5. AI Ustoz — clean chat UI, per-chat delete, Google Search grounding')
{
  const sheet = read('src/components/AgentSheet.tsx')
  ok('header is a 52px 1-row with PanelLeft history and SquarePen new chat + close',
    sheet.includes('h-[52px]') && sheet.includes('PanelLeft') && sheet.includes('SquarePen') && sheet.includes('data-testid="agent-history"') && sheet.includes('data-testid="agent-new-chat"') && sheet.includes('data-testid="agent-close"'))
  ok('compact credits pill sits in the header', sheet.includes('data-testid="agent-credits"') && sheet.includes('pick(\'kredit\', \'credits\')'))
  ok('old + New / Recent pills, context line and welcome paragraph are removed',
    !sheet.includes('agent-context') && !sheet.includes('Salom! Men AI Ustoz') && !/> Yangi</.test(sheet) && !sheet.includes('karta ·'))
  ok('slide-over drawer groups Today / Previous 7 days / Older with per-chat Trash2 delete',
    sheet.includes('agent-history-list') && sheet.includes("pick('Bugun', 'Today')") && sheet.includes("pick('Oxirgi 7 kun', 'Previous 7 days')")
    && sheet.includes("pick('Eski', 'Older')") && sheet.includes('Trash2') && sheet.includes('agent-delete-${t.id}') && sheet.includes('removeThread(t.id)'))
  ok('calm empty state: centred mark, one short prompt and 3 wrapped chips',
    sheet.includes('data-testid="agent-empty"') && sheet.includes("pick('Bugun nimani o‘rganamiz?', 'What would you like to practice today?')") && sheet.includes('data-testid="agent-quick"') && sheet.includes('flex-wrap'))
  ok('borderless assistant prose + rounded-3xl pill composer with 16px auto-grow textarea',
    sheet.includes('data-testid="agent-reply"') && sheet.includes('rounded-3xl') && sheet.includes('text-[16px]') && sheet.includes('max-h-[112px]') && sheet.includes('min-h-[44px]') && sheet.includes('agent-camera') && sheet.includes('agent-attach') && sheet.includes('agent-send'))
  ok('assistant bubble no longer uses the old bg-inset box', !sheet.includes('rounded-[18px] rounded-bl-[6px] bg-inset'))

  const api = read('src/lib/api.ts')
  ok('deleteThread calls DELETE /api/agent/conversations/:id', api.includes('`/api/agent/conversations/${encodeURIComponent(id)}`') && api.includes("method: 'DELETE'"))
  const idx = read('worker/src/index.ts')
  ok('worker exposes /api/agent/conversations alias with user-scoped delete',
    idx.includes("path === '/api/agent/conversations'") && idx.includes("path.replace('/api/agent/conversations', '/api/agent/threads')")
    && idx.includes("DELETE FROM ai_threads WHERE id = ?1 AND user_id = ?2") && idx.includes("DELETE FROM ai_messages WHERE thread_id = ?1 AND user_id = ?2")
    && idx.includes("SELECT id, title, screen, created_at, updated_at FROM ai_threads WHERE id = ?1 AND user_id = ?2"))
  ok('worker calls Gemini live Google Search grounding for every web question (no official-keyword gate)', idx.includes('await geminiGround(env, key,') && !idx.includes('asksOfficial'))
  const ai = read('worker/src/ai.ts')
  ok('geminiGround uses tools:[{google_search:{}}] on gemini-3.5-flash-lite', ai.includes('tools: [{ google_search: {} }]') && ai.includes("env.GEMINI_MODEL || 'gemini-3.5-flash-lite'"))
  ok('agent system prompt allows open-world answers from live web and never refuses',
    ai.includes('NEVER refuse a question just because it is not about the app') && ai.includes('connected to the live public web through Google Search'))
}

/* 6 ── Results (Natija) redesign ────────────────────────────────────────────────────────────── */
console.log('\n6. Natija (Results) — compact hero, 3-pill switcher, 2×3 skill grid, 2-col trophies, roadmap tab')
{
  const nat = read('src/screens/Natija.tsx')
  ok('compact hero card with score, tier, one slider and one Practice CTA',
    nat.includes('data-testid="natija-hero"') && nat.includes('data-testid="hero-score"') && nat.includes('data-testid="hero-tier"')
    && nat.includes('data-testid="hero-slider"') && nat.includes('data-testid="hero-practice"') && nat.includes("L('Mashq qilish', 'Practice')"))
  ok('redundant second GENERAL KOREAN 22/100 score box is removed',
    !nat.includes('general-score-card') && !nat.includes('topik-score-card') && !nat.includes('/ 100 · umumiy daraja'))
  ok('tier subline no longer clips with «…» (no truncated «from real results» line)',
    !nat.includes('from real results') && !nat.includes('haqiqiy natijadan'))
  ok('3-pill segmented sub-tabs: Ma’lumot / Nishonlar / Sertifikatlar (Overview / Badges / Certificates)',
    nat.includes('data-testid="natija-tabs"') && nat.includes('natija-tab-${t.key}')
    && nat.includes("uz: 'Ma’lumot', en: 'Overview'") && nat.includes("uz: 'Nishonlar', en: 'Badges'") && nat.includes("uz: 'Sertifikatlar', en: 'Certificates'"))
  ok('Overview: 2×3 compact skill grid with %/(—) + thin bar + tiny count, no repeated «No data yet» sentences',
    nat.includes('data-testid="natija-overview"') && nat.includes('grid grid-cols-2 gap-2')
    && nat.includes('data-testid={`skill-${key}`}') && !nat.includes('No data yet — no attempts recorded') && !nat.includes('Ma’lumot yo‘q — hali mashq qilinmagan'))
  ok('Overview: compact 3-stat strip (answers · wrong · notebook) + Mistake notebook row',
    nat.includes('data-testid="natija-stats"') && nat.includes("L('javob', 'answers')") && nat.includes("L('xato', 'wrong')")
    && nat.includes("L('daftar', 'notebook')") && nat.includes('data-testid="natija-mistakes-row"'))
  ok('Trophies: 2-column compact badge grid with progress bars + compact QR Verified certificates card',
    nat.includes('data-testid="natija-trophies"') && nat.includes('grid grid-cols-2 gap-2') && nat.includes('col-span-2')
    && nat.includes('compact') && nat.includes('pctA') && nat.includes('data-testid="natija-certificates"') && nat.includes('QR Verified'))
  ok('Roadmap: clean 0% → 100% journey card kept in Overview; Certificates tab holds the KIIP 100-pt breakdown',
    nat.includes('data-testid="natija-roadmap"') && nat.includes('>0%<') && nat.includes('>100%<')
    && nat.includes('data-testid="natija-certs-tab"') && nat.includes('data-testid="kiip-score-card"'))
  ok('hasUzbekProse accepts English with apostrophes / o’clock but still rejects Uzbek',
    hasUzbekProse('It’s o\'clock — don’t worry.') === false && hasUzbekProse("so'z va dars") === true && hasUzbekProse('qo‘shimcha') === true)
}

/* 7 ── Landing footer polish ───────────────────────────────────────────────────────────────── */
console.log('\n7. Landing footer — English copy + bottom padding above the floating AI pill')
{
  const landing = read('src/screens/Landing.tsx')
  ok('English footer says «Reply within 48 hours.» (via REVIEW_HOURS)', landing.includes('Reply within ${REVIEW_HOURS} hours.') && !landing.includes('within the hour'))
  ok('Uzbek footer line stays «O‘zbek yoki koreys tilida yozing — … Javob … soat ichida.»', landing.includes('O‘zbek yoki koreys tilida yozing — ${SUPPORT_HOURS}. Javob ${REVIEW_HOURS} soat ichida.'))
  ok('footer bottom padding is raised for the floating AI Ustoz pill', landing.includes('pb-[calc(152px+env(safe-area-inset-bottom))]') && landing.includes('sm:pb-14'))
}

console.log(failures === 0 ? '\nAll v17 checks passed.' : `\n${failures} v17 check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
