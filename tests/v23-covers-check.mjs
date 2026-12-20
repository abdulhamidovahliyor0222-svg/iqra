#!/usr/bin/env node
/**
 * v23 checks — Iqra Library bespoke editorial book covers
 *
 *   node tests/v23-covers-check.mjs
 *
 * Covers the v23 brief:
 *   1. The v22 single-template medallion jackets are gone (no girih / suzani / crescent / lotus circle emblems).
 *   2. Every hosted book in the catalog has its own bespoke jacket keyed by book id:
 *      all 16 hosted ids are registered with 16 unique design keys across 5+ layout families.
 *   3. Each requested art direction is present (Hangul letter blocks, Busan bridge, folk waves,
 *      rainy amber streetlamp, camellia, rapeseed blossoms, buckwheat field + full moon, paper wings,
 *      wax-seal envelope, railway horizon tri-band, Swiss diagonal typography, piano keys / waves,
 *      lilac portrait, stacked books, geometric crocodile, grammar card grid).
 *   4. Text is sized with container query units and a clean L0–L5 badge, author + licence footer.
 *   5. Service worker cache bumped to iqra-v23-reader-r1; no personal data in v23 sources.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const read = (p) => readFileSync(resolve(root, p), 'utf8')

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const HOSTED_IDS = [
  'orig-vol1-hangul-daily', 'orig-vol2-living-korea', 'orig-vol3-folktales',
  'pd-unusu-joeun-nal', 'pd-dongbaekkkot', 'pd-bombom', 'pd-memilkkot', 'pd-nalgae',
  'pd-b-sagamt', 'pd-gohyang', 'pd-chisuk', 'pd-gwangyeom-sonata', 'pd-gyeonghui',
  'oer-gsb-0087', 'oer-gsb-0156', 'oer-kimchi-grammar',
]

console.log('\n1. Medallion templates removed')
{
  const cover = read('src/components/reader/BookCover.tsx')
  ok('no CoverEmblem / EMBLEM_BY_THEME / 64×64 medallion SVG left',
    !cover.includes('CoverEmblem') && !cover.includes('EMBLEM_BY_THEME') && !cover.includes('viewBox="0 0 64 64"'))
  ok('no girih / suzani / crescent / lotus emblem kinds left',
    !['girih', 'suzani', 'crescent', 'lotus'].some((k) => cover.includes(`kind === '${k}'`)))
  ok('no religious / crescent motif language on any jacket', !/crescent|mosque|islam/i.test(cover))
}

console.log('\n2. Sixteen bespoke jackets, zero repeated templates')
{
  const cover = read('src/components/reader/BookCover.tsx')
  const reg = cover.slice(cover.indexOf('const DESIGNS'), cover.indexOf('export const COVER_DESIGN_KEYS'))
  const registered = [...reg.matchAll(/'([a-z0-9-]+)': { key: '([a-z0-9-]+)', family: '([a-z-]+)'/g)].map((m) => ({ id: m[1], key: m[2], family: m[3] }))
  ok('16 hosted books registered in DESIGNS', registered.length === 16 && HOSTED_IDS.every((id) => registered.some((r) => r.id === id)), `${registered.length} designs`)
  ok('all 16 design keys are unique (100% distinct covers)', new Set(registered.map((r) => r.key)).size === 16, registered.map((r) => r.key).join(', '))
  const families = [...new Set(registered.map((r) => r.family))]
  ok('5+ completely different layout families', families.length >= 5, `${families.length}: ${families.join(', ')}`)
  ok('every design key matches the requested art direction', (() => {
    const want = {
      'orig-vol1-hangul-daily': 'hangul-blocks', 'orig-vol2-living-korea': 'busan-dusk', 'orig-vol3-folktales': 'folk-waves',
      'pd-unusu-joeun-nal': 'rain-lamp', 'pd-dongbaekkkot': 'camellia', 'pd-bombom': 'spring-split', 'pd-memilkkot': 'buckwheat-moon',
      'pd-nalgae': 'paper-wings', 'pd-b-sagamt': 'love-letter', 'pd-gohyang': 'hometown-band', 'pd-chisuk': 'swiss-diagonal',
      'pd-gwangyeom-sonata': 'fire-sonata', 'pd-gyeonghui': 'lilac-portrait', 'oer-gsb-0087': 'stacked-books',
      'oer-gsb-0156': 'hungry-croc', 'oer-kimchi-grammar': 'grammar-cards',
    }
    return Object.entries(want).every(([id, key]) => registered.find((r) => r.id === id)?.key === key)
  })())
  ok('fallback for unknown future books is a deterministic typographic poster', cover.includes('function CoverFallback') && cover.includes('fallback-'))
}

console.log('\n3. Bespoke artwork & readable typography')
{
  const cover = read('src/components/reader/BookCover.tsx')
  const motifs = {
    'Hangul letter blocks 가/나/다': ['가', '나', '다'],
    'Busan bridge skyline at dusk': ['busanSky', 'Gwangan-style suspension bridge'],
    'folk waves + lotus/cloud': ['wave(', 'clean folk lotus'],
    'rainy indigo + amber streetlamp': ['lampGlow', 'falling rain'],
    'crimson camellia on ivory': ['crimson camellia', 'D01B31'],
    'chartreuse spring + rapeseed': ['rapeseed stems', 'FFD31A'],
    'midnight buckwheat + full moon': ['buckSky', 'full moon (complete disc'],
    'paper wings + flight lines': ['geometric paper wings', '#1E43D4'],
    'vintage envelope + wax seal': ['postmark waves', 'wax seal'],
    'ochre/slate railway horizon': ['homeSky', 'converging rails'],
    'Swiss diagonal typography': ["rotate(-9deg)", 'diagonal black stripes'],
    'piano keys + soundwaves': ['piano keys fan', 'fiery waves'],
    'lilac modernist portrait': ['modernist portrait', '7FA088'],
    'stacked books storybook': ['stacked books', 'sky blue'],
    'geometric crocodile': ['open mouth interior', '#FF7A1A'],
    'grammar flash cards': ['은/는', '이/가', '을/를'],
  }
  for (const [name, needles] of Object.entries(motifs)) {
    ok(`art: ${name}`, needles.every((n) => cover.includes(n)))
  }
  ok('container-query typography scales the jackets from phone to desktop',
    cover.includes("containerType: 'inline-size'") && cover.includes('const q = (n: number): string => `${n}cqw`'))
  ok('clean footer on every jacket: author + licence + L0–L5 level badge',
    cover.includes('{p.author}') && cover.includes('{p.license}') && cover.includes('{p.level}') &&
    cover.includes('data-cover-level') && cover.includes('coverLevel(book)') && cover.includes('licenseLabel(book.license_code)'))
  ok('Vol. 1 badge reads L0–L1', cover.includes("if (book.id === 'orig-vol1-hangul-daily') return 'L0–L1'"))
  ok('cover root exposes data-cover-id / data-cover-design / data-cover-family for QA',
    cover.includes('data-cover-id={book.id}') && cover.includes('data-cover-design={designKey}') && cover.includes('data-cover-family={family}'))
  const lib = read('src/screens/Library.tsx')
  ok('Library still renders <BookCover book={b} lang={lang} pct={pct} /> on every shelf card', lib.includes('<BookCover book={b} lang={lang} pct={pct} />'))
  ok('Library MiniCover uses coverMiniPalette (no stale COVER_THEMES import)', lib.includes('coverMiniPalette') && !lib.includes('COVER_THEMES'))
}

console.log('\n4. Service worker, visual script, privacy')
{
  const sw = read('public/sw.js')
  ok('SW cache bumped to iqra-v23-reader-r1', sw.includes("const CACHE = 'iqra-v23-reader-r1'") && !sw.includes('iqra-v22-reader-r1'))
  const visual = read('scripts/v23-covers-visual.py')
  ok('v23 visual script covers 390×844 day + night, UZ + EN, and 1440×900',
    visual.includes('390, 844') && visual.includes('1440, 900') && visual.includes('"dark"') && visual.includes('downloads/iqra-v23-library-390.png') && visual.includes('iqra-v23-library-scroll-390.png'))
  const files = ['src/components/reader/BookCover.tsx', 'src/screens/Library.tsx', 'scripts/v23-covers-visual.py']
  const sensitive = [/\bAkhliyor\b/i, /abdulhamidov/i, /abdulkhamidov/i, /a2023690634/, /\+82\s?10-?5957/, /0959570222/]
  ok('no personal data in v23 sources', files.every((f) => !sensitive.some((re) => re.test(read(f)))))
}

console.log(failures === 0 ? '\n✅ v23 cover checks passed' : `\n❌ v23 cover checks: ${failures} failure(s)`)
process.exit(failures === 0 ? 0 : 1)
