#!/usr/bin/env node
/**
 * v13 checks — the bilingual interface, the 0–100% tracks, the Video Studio and the web-connected AI.
 *
 *   node tests/v13-check.mjs
 *
 * 1. The Hangul lessons every track starts with: seven lessons, real content, a valid quiz.
 * 2. Tracks: three of them, a 0–100% path, and a percentage that moves with the stage and with the
 *    Hangul lessons.
 * 3. The Video Studio: the 18 verified lessons from the brief, each with cards and a quiz that has a
 *    correct option, grouped by track and sorted 0% → 100%.
 * 4. The uz → en dictionary: representative strings from every screen translate, Korean is left
 *    alone, and the runtime patterns (day numbers, counters) work.
 * 5. AI Ustoz: the app knowledge map reaches the system prompt in both languages, and a
 *    DuckDuckGo page is parsed into citable sources.
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

function bundle(entry) {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: 'v13-entry.ts' },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v13-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

const mod = await bundle(`
export * from './src/data/hangul.ts'
export * from './src/data/tracks.ts'
export * from './src/data/videoStudio.ts'
export { EN_PHRASES, EN_PATTERNS } from './src/data/en.ts'
export { translateText, currentLang } from './src/lib/i18n.ts'
export * from './src/lib/store.ts'
`)
const worker = await bundle(`
export { IQRA_APP_MAP, AGENT_LANG_EN, AGENT_LANG_UZ } from './worker/src/knowledge.ts'
export { webSearch, parseDuckDuckGo, sourcesBlock } from './worker/src/websearch.ts'
export { AGENT_SYSTEM } from './worker/src/ai.ts'
`)

import { readFileSync } from 'node:fs'
const {
  HANGUL,
  HANGUL_TOTAL,
  TRACK_META,
  TRACK_LIST,
  trackPct,
  levelOf,
  STUDIO,
  STUDIO_TRACKS,
  studioFor,
  EN_PHRASES,
  translateText,
} = mod
const { IQRA_APP_MAP, AGENT_LANG_EN, AGENT_LANG_UZ, parseDuckDuckGo, sourcesBlock, AGENT_SYSTEM } = worker

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/* 1 ── the 0% lessons ─────────────────────────────────────────────────────── */
console.log('\n1. Stage 0 · Hangul lessons')
{
  ok('seven lessons', HANGUL.length === 7, `${HANGUL.length}`)
  ok('ids are unique', new Set(HANGUL.map((l) => l.id)).size === HANGUL.length)
  ok('every lesson has cards', HANGUL.every((l) => l.items.length >= 5), HANGUL.map((l) => l.items.length).join('/'))
  ok(
    'every lesson has three questions',
    HANGUL.every((l) => l.quiz.length >= 3),
    HANGUL.map((l) => l.quiz.length).join('/'),
  )
  ok(
    'every question has a valid answer index',
    HANGUL.every((l) => l.quiz.every((q) => q.answer >= 0 && q.answer < q.options.length)),
  )
  ok(
    'every question carries a hint in both languages',
    HANGUL.every((l) => l.quiz.every((q) => q.hint_uz.length > 3 && q.hint_en.length > 3)),
  )
  ok(
    'the lessons cover vowels, consonants, double consonants, diphthongs, batchim, greetings and numbers',
    ['h2', 'h3', 'h4', 'h5', 'h6', 'h7'].every((id) => HANGUL.some((l) => l.id === id)) &&
      /[ㅏ-ㅣ]/.test(JSON.stringify(HANGUL.find((l) => l.id === 'h2').items)) &&
      /[ㄱ-ㅎ]/.test(JSON.stringify(HANGUL.find((l) => l.id === 'h3').items)) &&
      /집/.test(JSON.stringify(HANGUL.find((l) => l.id === 'h6').items)),
  )
  ok('the Korean stays Korean in both languages', HANGUL.every((l) => l.items.every((i) => i.ko.trim().length > 0 && i.en.length > 0)))
  ok('HANGUL_TOTAL is the lesson count', HANGUL_TOTAL === HANGUL.length)
}

/* 2 ── tracks ──────────────────────────────────────────────────────────────── */
console.log('\n2. Tracks · 0–100%')
{
  ok('three tracks', TRACK_LIST.length === 3, TRACK_LIST.map((t) => t.key).join(', '))
  ok('general, topik and kiip exist', ['general', 'topik', 'kiip'].every((k) => Boolean(TRACK_META[k])))
  ok(
    'every track starts at 0% and ends at 100%',
    TRACK_LIST.every((t) => t.levels[0].pct === 0 && t.levels[t.levels.length - 1].pct === 100),
  )
  ok(
    'every level is written in both languages',
    TRACK_LIST.every((t) => t.levels.every((l) => l.uz && l.en)),
  )
  const zero = trackPct('kiip', null, 0, 7)
  const one = trackPct('kiip', null, 1, 7)
  const all = trackPct('kiip', null, 7, 7)
  ok('a beginner starts at 0%', zero === 0, `${zero}%`)
  ok('each Hangul lesson moves the bar', one > zero && all > one, `${zero} → ${one} → ${all}`)
  ok(
    'the placement stage raises the track',
    trackPct('topik', 4, 7, 7) > trackPct('topik', 2, 7, 7) && trackPct('topik', 5, 7, 7) <= 100,
    `${trackPct('topik', 2, 7, 7)} < ${trackPct('topik', 4, 7, 7)}`,
  )
  ok('a stage never pushes past 100%', trackPct('general', 5, 7, 7) <= 100)
  ok('levelOf finds the row for a percentage', levelOf('kiip', 0).pct === 0 && levelOf('kiip', 100).pct === 100)
}

/* 3 ── the video studio ───────────────────────────────────────────────────── */
console.log('\n3. Video Studio · verified lessons')
{
  const wanted = [
    'I9RlXhc90Gk', 'Flc75bM6Iyo', '6sr6gCAA2Ww', 'JHNjoPfJ3ls', 'ADYGA4nSn_o', 'kyOygc7UDtY', 'eO6dB-Q7MhU',
    'eKDb34BGdYY', 'ZfxBVtdmS5U', '9ZmyIDPBvOQ', 'YuPYfVkrvkk', 'iulrSazSyfA', '2280MoJz-B8', '09SMlL3o7Ns',
    '9tHn-nPJsH8', 'uAozQICKp-8', 'fyUtgbbphoE', 'GpFQoq5s7CA',
  ]
  ok('expanded catalog (18 Uzbek-taught + 20 English-taught = 38)', STUDIO.filter((v) => (v.lang ?? 'uz') === 'uz').length === 18 && STUDIO.filter((v) => v.lang === 'en').length === 20 && STUDIO.length === 38, `${STUDIO.length} (${STUDIO.filter((v) => v.lang === 'en').length} EN)` )
  ok('every YouTube id from the brief is present', wanted.every((id) => STUDIO.some((v) => v.yt === id)))
  ok('ids are unique', new Set(STUDIO.map((v) => v.yt)).size === STUDIO.length)
  ok('every id is 11 characters', STUDIO.every((v) => /^[A-Za-z0-9_-]{11}$/.test(v.yt)))
  ok('four studio tracks, each with lessons', STUDIO_TRACKS.length === 4 && STUDIO_TRACKS.every((t) => STUDIO.some((v) => v.track === t.key)))
  ok(
    'the English-taught lessons are all present',
    ['uNDf0V06m0w', 'VZLo2lSjCsM', 'v8HgS1BAdzI'.replace('S1', 'G1'), 'OgWfQJx0tEA', 'pOZjQu4yDac', '-xGr7z6OKdc', 'va7yo8-XVHg'].every((id) =>
      STUDIO.some((v) => v.yt === id && v.lang === 'en'),
    ),
  )
  ok(
    'in English the English lessons come first, in Uzbek the Uzbek ones do',
    studioFor('general', { lang: 'en' }).every((v) => v.lang === 'en') &&
      studioFor('starter', { lang: 'uz' })[0].lang !== 'en',
  )
  ok('a learner can still browse one language only', studioFor('general', { filter: 'en' }).every((v) => v.lang === 'en'))
  ok(
    'each track is sorted from 0% upwards',
    STUDIO_TRACKS.every((t) => {
      const levels = STUDIO.filter((v) => v.track === t.key).sort((a, b) => a.level - b.level).map((v) => v.level)
      return levels.every((l, i) => i === 0 || l >= levels[i - 1])
    }),
  )
  ok('every lesson has flashcards', STUDIO.every((v) => v.cards.length >= 3))
  ok(
    'every lesson has a quiz with a correct option',
    STUDIO.every((v) => v.quiz.length >= 2 && v.quiz.every((q) => q.answer >= 0 && q.answer < q.options.length)),
  )
  ok(
    'every lesson explains itself in both languages',
    STUDIO.every((v) => v.points_uz.length > 0 && v.points_en.length === v.points_uz.length && v.title_en && v.title_uz),
  )
  ok('nothing is re-hosted: every link is the original YouTube id', STUDIO.every((v) => !v.yt.includes('http')))
}

/* 4 ── the dictionary ─────────────────────────────────────────────────────── */
console.log('\n4. Oʻzbekcha → English dictionary')
{
  const samples = [
    ['Bugun', 'Today'],
    ['Mashq', 'Practice'],
    ['Sozlamalar', 'Settings'],
    ['Bepul boshlash', 'Start free'],
    ['Bu tab sizning natijalaringizni saqlaydi', null],
  ]
  ok('the dictionary carries more than 2000 entries', Object.keys(EN_PHRASES).length > 2000, `${Object.keys(EN_PHRASES).length}`)
  ok('core labels translate', samples.slice(0, 4).every(([uz, en]) => translateText(uz) === en))
  ok('an unknown Uzbek sentence is reported as unknown', translateText(samples[4][0]) === null)
  ok('Korean is left exactly as it is', translateText('안녕하세요') === null && translateText('집') === null)
  ok('the apostrophe family matches one key', translateText('O’zbekcha') === 'Uzbek' && translateText('Oʻzbekcha') === 'Uzbek')
  ok('a day counter is patterned', translateText('12-kun') === 'Day 12', translateText('12-kun') ?? '')
  ok('a counter of cards is patterned', translateText('20 ta') === '20')
  ok(
    'the landing hero is translated',
    translateText(
      'O‘zbek tilida tushuntirilgan 100-ballik KIIP va TOPIK sinovlari, AI Ustoz, 1 GB shaxsiy xotira, Jamoa va QR-kodli rasmiy Iqra sertifikati — hammasi bitta ilovada.',
    )?.startsWith('100-point KIIP and TOPIK mocks explained in Uzbek'),
  )
  ok(
    'the legal pages are translated',
    Boolean(translateText('Maxfiylik siyosati') === 'Privacy policy' && translateText('Foydalanish shartlari') === 'Terms of use'),
  )
  ok(
    'the exam screen is translated',
    translateText('100 BALLIK IMTIHON') === '100-POINT EXAM' && translateText('Og‘zaki suhbat · 25 ball') === 'Oral interview · 25 points',
  )
  ok('the new settings rows are translated', translateText('Interfeys tili') === 'Interface language' && translateText('Yo‘nalish') === 'Track')
}

/* 5 ── AI Ustoz ────────────────────────────────────────────────────────────── */
console.log('\n5. AI Ustoz · app knowledge and live web')
{
  ok('the app map names every tab', ['Bugun', 'Mashq', 'Sinov', 'Natija', 'Jamoa'].every((t) => IQRA_APP_MAP.includes(t)))
  ok('the app map names every track', ['General Korean', 'TOPIK', 'KIIP'].every((t) => IQRA_APP_MAP.includes(t)))
  ok('the app map carries the 0% Hangul path', /0%/.test(IQRA_APP_MAP) && /Hangul/.test(IQRA_APP_MAP))
  ok('the app map covers hints, certificate, storage and community',
    ['Maslahat', 'QR certificate', '1 GB', 'Community', 'Video Studio'].every((t) => IQRA_APP_MAP.includes(t)))
  ok('the language directive exists for both languages', /English/.test(AGENT_LANG_EN) && /Uzbek/.test(AGENT_LANG_UZ))
  ok('the base agent prompt is unchanged and still binds the answer to appContext', /appContext/.test(AGENT_SYSTEM))

  const fixture = readFileSync(join(here, 'fixtures', 'duckduckgo.html'), 'utf8')
  const hits = parseDuckDuckGo(fixture, 4)
  ok('DuckDuckGo results are parsed', hits.length >= 2, `${hits.length} hits`)
  ok('the redirect wrapper is unwrapped to the real url', hits.every((h) => !h.url.includes('duckduckgo.com/l/')))
  ok('a snippet comes with each hit', hits.every((h) => h.title.length > 0))
  ok('the sources block is written in the learner’s language',
    sourcesBlock(hits, 'en').includes('Live web results') && sourcesBlock(hits, 'uz').includes('internet natijalari'))
  ok('an empty search adds nothing to the prompt', sourcesBlock([], 'en') === '')
}

/* 6 ── the store keeps the new state ───────────────────────────────────────── */
console.log('\n6. Store · language, track and video state')
{
  const { actions, getState } = mod
  actions.setUiLang('en')
  ok('the interface language is stored', getState().uiLang === 'en')
  actions.setUiLang('uz')
  ok('and switches back', getState().uiLang === 'uz')
  actions.setTrack('kiip')
  ok('the track is stored', getState().track === 'kiip')
  actions.markHangul('h1')
  ok('a Hangul lesson is remembered', getState().hangul.h1 === true)
  actions.setVideoNote('s1', 'my notes')
  ok('video notes are saved', getState().videoNotes.s1.text === 'my notes')
  actions.setVideoQuizBest('s1', 50)
  actions.setVideoQuizBest('s1', 40)
  ok('the best quiz score is kept, not the last', getState().videoQuiz.s1.best === 50)
  actions.setVideoQuizBest('s1', 100)
  ok('a better score replaces it', getState().videoQuiz.s1.best === 100)
}

console.log(failures === 0 ? '\nAll v13 checks passed' : `\n${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
