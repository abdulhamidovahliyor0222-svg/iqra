#!/usr/bin/env node
/**
 * v17 checks — Video Studio screen-off audio briefing + iOS playback audio session.
 *
 *   node tests/v17-check.mjs
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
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
export { buildScreenOffBriefing, screenOffMeta } from './src/lib/screenOffAudio.ts'
export { enablePlaybackAudioSession, LOCK_ARTWORK, setLockMetadata, safeActionHandler } from './src/lib/mediaSession.ts'
export { mergeStudioCards, mergeStudioQuiz, formatStudioPackNotes } from './src/lib/studioPack.ts'
`)
const worker = await bundle(
  `
export { normaliseStudioPack, STUDIO_PACK_SYSTEM } from './worker/src/ai.ts'
export { uzToTurkish, ttsUpstream } from './worker/src/tts.ts'
`,
  'v17-worker-entry.ts',
)

const { STUDIO, buildScreenOffBriefing, screenOffMeta, enablePlaybackAudioSession, LOCK_ARTWORK, setLockMetadata, mergeStudioCards, mergeStudioQuiz, formatStudioPackNotes } = app
const { normaliseStudioPack, STUDIO_PACK_SYSTEM, uzToTurkish, ttsUpstream } = worker

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/* 1 ── Screen-off briefing is built from the lesson's own structured data ─────────────────── */
console.log('\n1. Screen-off audio briefing (title + key points + flashcards)')
{
  const video = STUDIO.find((v) => v.id === 's1') ?? STUDIO[0]
  const uz = buildScreenOffBriefing(video, 'uz')
  const en = buildScreenOffBriefing(video, 'en')

  ok('the briefing is not empty', uz.segments.length >= 5, `${uz.segments.length} segments`)
  ok('first line speaks the lesson title', uz.segments[0].lang === 'uz' && uz.segments[0].text.includes(video.title_uz), uz.segments[0].text)
  ok('every key point is in the briefing', video.points_uz.every((p) => uz.segments.some((s) => s.lang === 'uz' && s.text.includes(p.slice(0, 30)))))
  ok('every flashcard Korean phrase is spoken in Korean', video.cards.every((c) => uz.segments.some((s) => s.lang === 'ko' && s.text === c.ko)))
  ok('every Uzbek meaning is spoken in Uzbek', video.cards.every((c) => uz.segments.some((s) => s.lang === 'uz' && s.text === c.uz)))
  ok('English briefing uses English points and meanings', en.segments[0].text.includes(video.title_en) && video.cards.every((c) => en.segments.some((s) => s.lang === 'en' && s.text === c.en)))
  ok('all TTS lines stay inside the 200-character route limit', uz.segments.concat(en.segments).every((s) => s.text.length > 0 && s.text.length <= 200), `max ${Math.max(...uz.segments.map((s) => s.text.length))}`)
  ok('voice languages are only ko / uz / en', uz.segments.concat(en.segments).every((s) => ['ko', 'uz', 'en'].includes(s.lang)))

  // Legal boundary: only the lesson's own text fields; never the YouTube id / stream.
  const allText = uz.segments.concat(en.segments).map((s) => s.text.toLowerCase()).join(' ')
  ok('no YouTube stream / video id is used', !allText.includes(video.yt.toLowerCase()) && !allText.includes('youtube') && !allText.includes('googlevideo'))

  ok('every video lesson produces a valid briefing', STUDIO.every((v) => {
    const b = buildScreenOffBriefing(v, 'uz')
    return b.segments.length >= 3 && b.segments.every((s) => s.text.length > 0 && s.text.length <= 200)
  }), `${STUDIO.length} lessons`)

  const meta = screenOffMeta(uz, 0)
  ok('lock-screen metadata uses title, artist «Iqra», album, artwork', meta.title === video.title_uz && meta.artist === 'Iqra' && meta.album.includes('Video Studio') && meta.artwork === '/icons/icon-512.png', JSON.stringify({ title: meta.title, artist: meta.artist, album: meta.album, artwork: meta.artwork }))
}

/* 2 ── iOS playback audio session ─────────────────────────────────────────────────────────── */
console.log('\n2. iOS audioSession + Media Session helpers')
{
  const fakeNav = { audioSession: { type: 'none' } }
  ok('playback audio session is enabled', enablePlaybackAudioSession(fakeNav) === true && fakeNav.audioSession.type === 'playback')
  ok('browsers without audioSession return false safely', enablePlaybackAudioSession({}) === false && enablePlaybackAudioSession(null) === false)
  const throwing = {}
  Object.defineProperty(throwing, 'audioSession', { get() { throw new Error('blocked') } })
  ok('a locked audioSession getter never throws', enablePlaybackAudioSession(throwing) === false)
  ok('lock artwork is the app icon at /icons/icon-512.png', LOCK_ARTWORK[0].src === '/icons/icon-512.png' && LOCK_ARTWORK[0].sizes === '512x512' && LOCK_ARTWORK[0].type === 'image/png')

  // Media Session metadata surface used by both players
  if (typeof globalThis.MediaMetadata === 'undefined') {
    globalThis.MediaMetadata = class MediaMetadata {
      constructor(init = {}) {
        Object.assign(this, init)
      }
    }
  }
  const fakeSession = {}
  setLockMetadata(fakeSession, 'Test title', 'Test album')
  const md = fakeSession.metadata
  ok('MediaMetadata carries title / artist Iqra / album / artwork', md && md.title === 'Test title' && md.artist === 'Iqra' && md.album === 'Test album' && md.artwork && md.artwork[0].src === '/icons/icon-512.png')
}

/* 3 ── Lock-screen transport handlers exist in both players ───────────────────────────────── */
console.log('\n3. Media Session transport handlers (Screen-Off Audio + Audio Studio / mini-player)')
{
  const soff = readFileSync(join(root, 'src/lib/screenOffAudio.ts'), 'utf8')
  const audio = readFileSync(join(root, 'src/lib/audioStudio.ts'), 'utf8')
  const actions = ['play', 'pause', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack']
  for (const a of actions) {
    ok(`screen-off binds «${a}»`, new RegExp(`safeActionHandler\\(ms,\\s*'${a}'`).test(soff))
    ok(`audio studio binds «${a}»`, new RegExp(`safeActionHandler\\(ms,\\s*'${a}'`).test(audio))
  }
  ok('screen-off uses the existing /api/tts MP3 route (no YouTube proxy)', soff.includes('ttsUrl(seg.text, seg.lang)') && /api\/tts/.test(readFileSync(join(root, 'src/lib/audio.ts'), 'utf8')))
  ok('screen-off never calls yt-dlp / invidious / youtubei', !/yt-dlp|ytdl|invidious|youtubei/i.test(soff))
  ok('audio studio enables the iOS playback audio session on play', audio.includes('enablePlaybackAudioSession()'))
  ok('screen-off enables the iOS playback audio session on play', soff.includes('enablePlaybackAudioSession()'))
}

/* 4 ── Deep AI Study Pack: validation, merge and cache contract ─────────────────────────── */
console.log('\n4. Deep AI Study Pack (notes, subtitles, 8+ flashcards, 5+ quiz)')
{
  const makeRaw = (nCards = 8, nQuiz = 5) => ({
    title: '1-dars · Koreya bilan tanishuv',
    overview: 'Bu dars koreys tilining asoslari haqida.',
    grammar: [1, 2, 3].map(() => ({
      pattern: '-아/어요',
      explanation: 'Muloyim hozirgi zamon oxiri.',
      examples: [{ ko: '먹어요', ro: 'meogeoyo', meaning: 'ye-yman' }],
    })),
    usageRules: ['rule 1', 'rule 2', 'rule 3'],
    cultureTips: ['tip 1', 'tip 2'],
    subtitles: Array.from({ length: 6 }, (_, i) => ({ ko: `안녕하세요 ${i + 1}`, ro: 'annyeonghaseyo', meaning: 'Salom' })),
    flashcards: Array.from({ length: nCards }, (_, i) => ({ ko: `단어${i}`, ro: `daneo${i}`, meaning: `so‘z ${i}` })),
    quiz: Array.from({ length: nQuiz }, (_, i) => ({
      q: `Savol ${i + 1}?`,
      options: ['a', 'b', 'c', 'd'],
      answer: 1,
      hint: 'B ga qarang',
      explanation: 'To‘g‘ri javob b.',
    })),
    studyTip: 'Har kuni 5 daqiqa mashq qiling.',
  })

  const strict = normaliseStudioPack(makeRaw(8, 5), 'uz', 'fallback')
  ok('strict pack accepts 3 grammar + 2 culture tips + 6 subtitles + 8 cards + 5 quiz',
    Boolean(strict) && strict.grammar.length === 3 && strict.cultureTips.length === 2
    && strict.subtitles.length === 6 && strict.flashcards.length === 8 && strict.quiz.length === 5,
    strict ? `${strict.flashcards.length} cards, ${strict.quiz.length} quiz` : 'null')
  ok('pack carries its output language', strict && strict.lang === 'uz' && strict.overview.includes('koreys'))

  ok('too few flashcards is rejected in strict mode', normaliseStudioPack(makeRaw(7, 5), 'uz', 'x') === null)
  ok('relaxed mode accepts 6 flashcards + 5 quiz', (() => {
    const p = normaliseStudioPack(makeRaw(6, 5), 'uz', 'x', true)
    return Boolean(p) && p.flashcards.length === 6
  })())
  ok('fewer than 5 quiz questions is always rejected', normaliseStudioPack(makeRaw(8, 4), 'uz', 'x', true) === null)
  ok('quiz needs 4 unique options and an explanation', (() => {
    const raw = makeRaw(8, 7)
    raw.quiz[0].options = ['a', 'a', 'b', 'c']
    raw.quiz[1].explanation = ''
    const p = normaliseStudioPack(raw, 'uz', 'x')
    return Boolean(p) && p.quiz.length === 5
  })())
  ok('Chinese/Japanese characters are rejected from Korean fields', normaliseStudioPack({ ...makeRaw(8, 5), flashcards: [{ ko: '漢字', ro: 'x', meaning: 'y' }, ...makeRaw(8, 5).flashcards.slice(1)] }, 'uz', 'x') === null)

  const baseCards = STUDIO.find((v) => v.id === 's1').cards
  const baseQuiz = STUDIO.find((v) => v.id === 's1').quiz
  const mergedCards = mergeStudioCards(baseCards, strict, 'uz')
  ok('AI flashcards append cleanly to the lesson deck', mergedCards.length >= baseCards.length + 8 && mergedCards.filter((c) => c.ai).length === 8, `${mergedCards.length} total`)
  ok('duplicate Korean cards are not added twice', (() => {
    const withDup = { ...strict, flashcards: [{ ko: baseCards[0].ko, ro: '', meaning: 'dup' }, ...strict.flashcards] }
    const m = mergeStudioCards(baseCards, withDup, 'uz')
    const unique = new Set(m.map((c) => c.ko))
    return m.length === unique.size
  })())
  const mergedQuiz = mergeStudioQuiz(baseQuiz, strict)
  ok('AI mini-quiz appends to Videodan keyin test with explanations',
    mergedQuiz.length >= baseQuiz.length + 5 && mergedQuiz.filter((q) => q.ai).length === 5
    && mergedQuiz.filter((q) => q.ai).every((q) => q.options.length === 4 && q.explanation))

  const notes = formatStudioPackNotes(strict)
  ok('plain-text notes include grammar, rules, culture, subtitles and examples',
    notes.includes('GRAMMATIKA') && notes.includes('FOYDALANISH') && notes.includes('MADANIYAT')
    && notes.includes('SUBTITLAR') && notes.includes('먹어요') && notes.includes('annyeonghaseyo'))

  ok('worker system prompt demands the full pack and forbids claimed transcripts',
    STUDIO_PACK_SYSTEM.includes('at least 8') && STUDIO_PACK_SYSTEM.includes('at least 5')
    && STUDIO_PACK_SYSTEM.includes('subtitles') && /NOT claimed verbatim quotes/.test(STUDIO_PACK_SYSTEM))
  const idx = readFileSync(join(root, 'worker/src/index.ts'), 'utf8')
  ok('worker exposes POST /api/studio/pack and caches per (video_id, lang) in D1',
    idx.includes("'/api/studio/pack'") && idx.includes('studio_packs WHERE video_id = ?1 AND lang = ?2')
    && idx.includes('engine: \'gemini\''))

  // Uzbek TTS fallback: translate-tts has no Uzbek voice, so the Worker reads transliterated
  // Uzbek with the Turkish voice (same phonetic Latin script).
  const u = uzToTurkish("so‘z o‘zagiga qo‘shimcha qo‘shiladi, shuning uchun g‘alati x q j w")
  ok('Uzbek letters map to Turkish voice letters (o‘→ö, g‘→ğ, sh→ş, ch→ç, j→c, x→h, q→k, w→v)',
    u === 'söz özagiga köşimça köşiladi, şuning uçun ğalati h k c v', u)
  const upUz = ttsUpstream({ text: 'Koreya bilan tanishuv', lang: 'uz' })
  const upKo = ttsUpstream({ text: '한국', lang: 'ko' })
  ok('Uzbek TTS is routed to the Turkish voice; Korean stays Korean',
    upUz.lang === 'tr' && upUz.text === 'Koreya bilan tanişuv' && upKo.lang === 'ko' && upKo.text === '한국', JSON.stringify({ upUz, upKo }))
}

console.log(failures === 0 ? '\nAll v17 checks passed.' : `\n${failures} v17 check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
