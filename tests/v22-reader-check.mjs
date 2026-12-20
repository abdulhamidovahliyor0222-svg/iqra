#!/usr/bin/env node
/**
 * v22 checks — Iqra Library & Reader upgrade
 *
 *   node tests/v22-reader-check.mjs
 *
 * Covers the v22 brief:
 *   1. Iqra Originals consolidated into 3 flagship volumes (27 / 18 / 14 sections, L0–L1, L2, L3)
 *      with the retired v21 micro-readers removed from the seed SQL.
 *   2. Editorial book covers — six crisp colourways, spine crease, series header, geometric/Suzani
 *      emblem, Korean title + localized subtitle, tidy author / licence / level footer (no pills).
 *   3. Curated official links — 8 rows total, 4 visible in UZ and 6 in EN, clean localized titles,
 *      1-line description and an Open/Ochish pill (no Korean truncation wall).
 *   4. Kindle-style paginated reader — Pages mode by default, CSS-column viewport pagination,
 *      edge tap + swipe + keyboard, page footer “Sahifa X / Y · ~N daqiqa qoldi”, and the Aa popover
 *      with Paper (Oq / Sepiya / Tun) · Font (Serif / Sans) · A−/A+ · Line spacing · Reading mode.
 *   5. Service worker cache bumped to iqra-v23-reader-r1; no personal data in reader sources.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ORIGINALS } from '../scripts/reader-originals.mjs'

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

const UZ_DIACRITIC = /[ʻʼ]/
const UZ_PAIR = /\b(o|g)['‘ʻʼ]/i
const UZ_STRONG = /(uchun|kerak|kerakmi|bilan|emas|mumkin|yo['‘’ʻʼ]q|bo['‘’ʻʼ]ladi|qilish|yoki)\b/i
const UZ_WEAK = /\b(va|ham|juda|yana|deb|ekan|lekin|ammo|shu|men|sen|biz|siz|ular|bir|katta|kichik)(?!['‘’ʻʼ])\b/gi
const EN_STRONG = /\b(the|and|of|to|is|are|was|were|you|your|this|that|these|those|with|for|from|which|what|how|they|their|there|have|has|had|would|should|cannot)(?!['‘’ʻʼ])\b/gi
const hasUzbekProse = (raw) => {
  const t = String(raw || '')
  if (!t.trim()) return false
  if (UZ_DIACRITIC.test(t) || UZ_PAIR.test(t)) return true
  if (UZ_STRONG.test(t)) return true
  return (t.match(UZ_WEAK) || []).length >= 2
}
const hasEnglishProse = (raw) => {
  const t = String(raw || '')
  if (!t.trim()) return false
  if ((t.match(EN_STRONG) || []).length >= 1) return true
  return (t.match(/\b(it|its|be|been|can|will|or|but|not|as|by|on|at|in)(?!['‘’ʻʼ])\b/gi) || []).length >= 2
}

/* ── 1 · Iqra Originals: 3 flagship volumes ───────────────────────────────── */

console.log('\n1. Iqra Originals — 3 flagship multi-chapter volumes')
{
  const seed = read('worker/seed/0018_reader_seed.sql')
  const vol1 = ORIGINALS.find((o) => o.id === 'orig-vol1-hangul-daily')
  const vol2 = ORIGINALS.find((o) => o.id === 'orig-vol2-living-korea')
  const vol3 = ORIGINALS.find((o) => o.id === 'orig-vol3-folktales')

  ok('exactly 3 Iqra Originals', ORIGINALS.length === 3 && vol1 && vol2 && vol3, ORIGINALS.map((o) => o.id).join(', '))
  ok('Vol. 1 — Iqra Hangul & Daily Korean (L0–L1, 27 sections)',
    vol1.level === 1 && vol1.sections.length === 27 && vol1.track === 'general' &&
    vol1.title_en === 'Iqra Hangul & Daily Korean — Vol. 1' && /Hangul/.test(vol1.title_uz) && /한글/.test(vol1.title_ko),
    `${vol1.title_en} · ${vol1.sections.length} sections`)
  ok('Vol. 2 — Iqra Living in Korea (L2, 18 sections)',
    vol2.level === 2 && vol2.sections.length === 18 && vol2.title_en === 'Iqra Living in Korea — Vol. 2' && vol2.title_uz.includes('2-jild'),
    `${vol2.title_en} · ${vol2.sections.length} sections`)
  ok('Vol. 3 — Korean Folktales Anthology: Sim Cheong & Heungbu (L3, 14 sections)',
    vol3.level === 3 && vol3.sections.length === 14 && /Sim Cheong/.test(vol3.title_en) && /Heungbu/.test(vol3.title_en) &&
    vol3.title_uz.includes('Sim Cheong') && vol3.title_uz.includes('Xungbu') && vol3.sections.some((s) => s.title_ko === '심 봉사와 딸') && vol3.sections.some((s) => s.title_ko === '두 형제'),
    `${vol3.title_en} · ${vol3.sections.length} sections`)

  // The five v21 micro-readers live on inside Vol. 1, in order; the three L2 books inside Vol. 2.
  const v1Order = ['가 나 다', '엄마 아빠', '아침', '우리 집', '편의점'].map((t) => vol1.sections.findIndex((s) => s.title_ko === t))
  ok('Vol. 1 merges Hangul → family → my day → our home → the shop in order', v1Order.every((n, i) => n >= 0 && (i === 0 || n > v1Order[i - 1])), v1Order.join(' < '))
  const v2Order = ['아르바이트를 찾았어요', '이삿날', '부산에 갔어요'].map((t) => vol2.sections.findIndex((s) => s.title_ko === t))
  ok('Vol. 2 merges first job → moving day → Busan night sea in order', v2Order.every((n, i) => n >= 0 && (i === 0 || n > v2Order[i - 1])), v2Order.join(' < '))

  ok('merged glossaries are de-duplicated and rich (33 / 24 / 16)',
    [vol1, vol2, vol3].map((o) => o.glossary.length).join(',') === '33,24,16' &&
    [vol1, vol2, vol3].every((o) => new Set(o.glossary.map((g) => g.ko)).size === o.glossary.length))
  ok('every volume has comprehension questions and UZ/EN descriptions + intros',
    [vol1, vol2, vol3].every((o) => o.questions.length >= 3 && o.description_uz && o.description_en && o.sections.every((s) => s.intro_uz && s.intro_en && /[가-힣]/.test(s.content_ko))))
  ok('volume descriptions carry no cross-language leak',
    [vol1, vol2, vol3].every((o) => !hasEnglishProse(o.description_uz) && !hasEnglishProse(o.title_uz) && !hasUzbekProse(o.description_en) && !hasUzbekProse(o.title_en)))

  const retired = ['orig-l0-hangul-first', 'orig-l0-my-family', 'orig-l1-my-day', 'orig-l1-our-home', 'orig-l1-convenience-store', 'orig-l2-first-part-time', 'orig-l2-moving-day', 'orig-l2-busan-night-sea', 'orig-l3-simcheongjeon', 'orig-l3-heungbu-nolbu']
  ok('seed SQL no longer inserts any retired v21 micro-reader', retired.every((id) => !seed.includes(`'${id}'`)))
  ok('seed SQL removes old orig-* and link rows before re-seeding',
    seed.includes("DELETE FROM book_sections WHERE book_id IN (SELECT id FROM books WHERE id LIKE 'orig-%' OR access_mode = 'link');") &&
    seed.includes("DELETE FROM books WHERE id LIKE 'orig-%' OR access_mode = 'link';") &&
    seed.indexOf("DELETE FROM books WHERE id LIKE 'orig-%'") < seed.indexOf("INSERT OR REPLACE INTO books (id,"))
  ok('the 3 flagship volumes are seeded with 27 / 18 / 14 sections',
    ['orig-vol1-hangul-daily', 'orig-vol2-living-korea', 'orig-vol3-folktales'].every((id) => seed.includes(`'${id}'`)) &&
    (seed.match(/INSERT OR REPLACE INTO books \(/g) || []).length === 24 &&
    (seed.match(/INSERT OR REPLACE INTO book_sections \(/g) || []).length === 178)
  ok('10 PD classics, 2 Storybooks Korea and Kimchi Grammar are kept',
    ['pd-unusu-joeun-nal', 'pd-dongbaekkkot', 'pd-bombom', 'pd-memilkkot', 'pd-nalgae', 'pd-b-sagamt', 'pd-gohyang', 'pd-chisuk', 'pd-gwangyeom-sonata', 'pd-gyeonghui', 'oer-gsb-0087', 'oer-gsb-0156', 'oer-kimchi-grammar'].every((id) => seed.includes(`'${id}'`)))
}

/* ── 2 · Curated official links ───────────────────────────────────────────── */

console.log('\n2. Curated official external links — 8 rows (4 visible in UZ, 6 in EN)')
{
  const seed = read('worker/seed/0018_reader_seed.sql')
  const linkLines = seed.split('\n').filter((l) => l.startsWith('INSERT OR REPLACE INTO books ') && l.includes("'link'"))
  ok('seed has 8 link rows', linkLines.length === 8, `${linkLines.length}`)
  const scopeOf = (line) => (line.match(/'ko-only', '(both|uz|en)'/) || [])[1]
  const idOf = (line) => (line.match(/VALUES \('([^']+)'/) || [])[1]
  const uzVisible = linkLines.filter((l) => ['both', 'uz'].includes(scopeOf(l))).map(idOf)
  const enVisible = linkLines.filter((l) => ['both', 'en'].includes(scopeOf(l))).map(idOf)
  ok('UZ shows at most 4–5 rows', uzVisible.length === 4, uzVisible.join(', '))
  ok('EN shows at most 5–6 rows', enVisible.length === 6, enVisible.join(', '))

  // clean localized titles: no Korean inside title_uz / title_en
  const hF = /[가-힣]/
  const parse = (line) => {
    const cols = ['id', 'slug', 'kind', 'tier', 'access_mode', 'source', 'source_url', 'source_id', 'title_ko', 'title_uz', 'title_en', 'author', 'description_uz', 'description_en', 'license_code']
    const body = line.split('VALUES (', 1)[1] || line.slice(line.indexOf('VALUES (') + 8)
    const vals = []
    let cur = ''
    let inq = false
    for (let i = 0; i < body.length; i++) {
      const ch = body[i]
      if (inq) {
        if (ch === "'") {
          if (body[i + 1] === "'") { cur += "'"; i++; continue }
          inq = false
        } else cur += ch
      } else if (ch === "'") inq = true
      else if (ch === ',') { vals.push(cur.trim()); cur = '' }
      else if (ch === ')') break
      else if (ch !== ' ' && ch !== '\n') cur += ch
    }
    return Object.fromEntries(cols.map((c, i) => [c, vals[i] || '']))
  }
  const rows = linkLines.map(parse)
  const clean = rows.every((r) => !hF.test(r.title_uz) && !hF.test(r.title_en) && !hF.test(r.description_uz) && !hF.test(r.description_en))
  ok('no truncated Korean inside the localized link titles or 1-line descriptions', clean)
  const uzLeak = rows.filter((r) => r.description_uz && (hasEnglishProse(r.description_uz) || hasEnglishProse(r.title_uz))).map((r) => r.id)
  const enLeak = rows.filter((r) => r.description_en && (hasUzbekProse(r.description_en) || hasUzbekProse(r.title_en))).map((r) => r.id)
  ok('UZ link titles/descriptions contain zero English sentences', uzLeak.length === 0, uzLeak.join(', '))
  ok('EN link titles/descriptions contain zero Uzbek prose', enLeak.length === 0, enLeak.join(', '))
  ok('clean title examples present (KIIP — Official Textbooks, EPS-TOPIK — Rasmiy qo‘llanma, Sejong Korean)',
    rows.some((r) => r.title_en === 'KIIP — Official Textbooks' && r.title_uz === 'KIIP — Rasmiy darsliklar') &&
    rows.some((r) => r.title_uz === 'EPS-TOPIK — Rasmiy qo‘llanma') &&
    rows.some((r) => r.title_uz.startsWith('Sejong Korean')) && rows.some((r) => r.title_en.startsWith('Sejong Korean')))

  const lib = read('src/screens/Library.tsx')
  ok('Library link rows are a calm 2-line list with an Open/Ochish pill (no wall-of-text login captions)',
    lib.includes("{pick('Ochish', 'Open')}") && lib.includes('ArrowUpRight') && lib.includes('min-h-[62px]') &&
    !lib.includes('Rasmiy saytda ochiladi') && !lib.includes('Login required on the official site') && !lib.includes('lock-icons'))
  ok('Library link rows show the localized title first, then one-line description',
    lib.includes('<span className="t-headline block truncate">{b.title}</span>') && lib.includes('{b.description || b.author}'))
  ok('no old noisy licence pill / lock clutter in the links list', !lib.includes('licenseLabel(b.license_code)') && !lib.includes('<Lock'))
}

/* ── 3 · Editorial book covers (v23 bespoke redesign) ─────────────────────── */

console.log('\n3. Editorial book covers (BookCover.tsx — v23 bespoke jackets)')
{
  const cover = read('src/components/reader/BookCover.tsx')
  const lib = read('src/screens/Library.tsx')
  ok('no shared medallion / circle emblem templates left', !cover.includes('CoverEmblem') && !cover.includes('EMBLEM_BY_THEME') && !cover.includes("kind === 'girih'") && !cover.includes("kind === 'crescent'") && !cover.includes("kind === 'suzani'") && !cover.includes("kind === 'lotus'") && !cover.includes('viewBox="0 0 64 64"'))
  const ids = ['orig-vol1-hangul-daily', 'orig-vol2-living-korea', 'orig-vol3-folktales', 'pd-unusu-joeun-nal', 'pd-dongbaekkkot', 'pd-bombom', 'pd-memilkkot', 'pd-nalgae', 'pd-b-sagamt', 'pd-gohyang', 'pd-chisuk', 'pd-gwangyeom-sonata', 'pd-gyeonghui', 'oer-gsb-0087', 'oer-gsb-0156', 'oer-kimchi-grammar']
  const reg = cover.slice(cover.indexOf('const DESIGNS'), cover.indexOf('export const COVER_DESIGN_KEYS'))
  ok('16 bespoke cover designs registered by book id', ids.every((id) => reg.includes(`'${id}': { key:`)), `${ids.length} ids`)
  const keys = [...reg.matchAll(/key: '([a-z0-9-]+)'/g)].map((m) => m[1])
  ok('every book has a unique design key (zero repeated templates)', new Set(keys).size === 16 && keys.length === 16, keys.join(', '))
  const families = new Set([...reg.matchAll(/family: '([a-z-]+)'/g)].map((m) => m[1]))
  ok('5+ completely different layout families across the shelf', families.size >= 5, [...families].join(', '))
  ok('bespoke art per book: Hangul blocks · Busan bridge · folk waves · rainy lamp · camellia · rapeseed · buckwheat moon · wings · envelope · tracks · Swiss diagonal · piano keys · portrait · book stack · crocodile · grammar cards',
    ['가', '나', '다', 'busanSky', 'wave(', 'lampGlow', 'D01B31', 'FFD31A', 'buckSky', '#1E43D4', 'EAD2C2', 'homeSky', 'rotate(-9deg)', 'piano keys fan', '7FA088', 'stacked books', '7A1E0C', '은/는', '이/가'].every((x) => cover.includes(x)))
  ok('no crescent / star / Islamic motif language on any jacket', !/crescent|mosque|islam|star and crescent/i.test(cover))
  ok('typography scales with container queries (cqw) instead of the old fixed px template', cover.includes("containerType: 'inline-size'") && cover.includes('const q = (n: number): string => `${n}cqw`'))
  ok('bold Korean title + localized subtitle', cover.includes('lang="ko"') && cover.includes('{p.lines.map') && cover.includes('{p.subtitle}') && cover.includes('subtitle: coverSubtitle(book)'))
  ok('tidy footer: author + licence + level badge (no floating overlapping pills)', cover.includes('{p.author}') && cover.includes('{p.license}') && cover.includes('{p.level}') && cover.includes('coverLevel(book)') && cover.includes('licenseLabel(book.license_code)') && cover.includes('data-cover-level'))
  ok('no old overlay pills left in the shelf card', !lib.includes('bg-black/35') && !lib.includes('bg-white/15 px-2'))
  ok('Vol. 1 is labelled L0–L1', cover.includes("if (book.id === 'orig-vol1-hangul-daily') return 'L0–L1'"))
  ok('unknown books fall back to a deterministic typographic poster (never a medallion)', cover.includes('function CoverFallback') && cover.includes('coverDesignKey') && cover.includes('fallback-'))
  ok('Library MiniCover uses the new hue palette helper', lib.includes('coverMiniPalette') && cover.includes('export function coverMiniPalette'))
}

/* ── 4 · Kindle-style paginated reader + Aa popover ───────────────────────── */

console.log('\n4. Kindle-style paginated reader + Aa appearance popover')
{
  const reader = read('src/screens/BookReader.tsx')
  const store = read('src/lib/store.ts')
  const css = read('src/index.css')
  ok('store default reading mode is Pages with Serif + Normal line spacing',
    store.includes("mode: 'pages', font: 'serif', lineSpacing: 'normal'") && store.includes('export type ReaderMode') && store.includes("export type ReaderMode = 'pages' | 'scroll'"))
  ok('store actions for mode, face and line spacing are wired', ['setReaderMode', 'setReaderFace', 'setReaderLine'].every((a) => store.includes(a)))
  ok('reader defaults to Pages and keeps Scroll as a toggle', reader.includes("?? 'pages'") && reader.includes("setMode('pages')") && reader.includes("setMode('scroll')"))
  ok('viewport-fitted CSS multi-column pagination measured with ResizeObserver', reader.includes('columnWidth: metrics.w') && reader.includes('columnGap: PAGE_GAP') && reader.includes('columnFill: \'auto\'') && reader.includes('new ResizeObserver(run)') && reader.includes('document.fonts.ready'))
  ok('page turn: left/right edge buttons, footer arrows, swipe and keyboard', ['page-edge-prev', 'page-edge-next', 'page-prev', 'page-next'].every((id) => reader.includes(`data-testid="${id}"`)) && reader.includes('onPageTouchStart') && reader.includes('onPageTouchEnd') && reader.includes('Math.abs(dx) < 44'))
  ok('subtle slide animation between pages', reader.includes('transform 280ms cubic-bezier(0.16, 1, 0.3, 1)') && reader.includes('translate3d(-${safePage * (metrics.w + PAGE_GAP)}px'))
  ok('page footer: “Sahifa X / Y · ~N daqiqa qoldi” / “Page X / Y · ~N min left”', reader.includes('data-testid="page-footer"') && reader.includes('data-testid="page-indicator"') && reader.includes('Sahifa ${bookPage} / ${estTotalPages}') && reader.includes('Page ${bookPage} / ${estTotalPages}') && reader.includes('daqiqa qoldi') && reader.includes('min left'))
  ok('Aa popover anchored under the top bar, visible on phone', reader.includes('data-testid="aa-popover"') && reader.includes('reader-appearance-btn') && !/hidden[^"]*sm:grid"/.test(reader.split('data-testid="reader-appearance-btn"')[0].split('<button').pop() || ''))
  ok('Aa controls: Paper (Oq / Sepiya / Tun · White / Sepia / Night)', reader.includes("paperBtn('day', 'Oq', 'White')") && reader.includes("paperBtn('sepia', 'Sepiya', 'Sepia')") && reader.includes("paperBtn('night', 'Tun', 'Night')"))
  ok('Aa controls: Font (Serif / Sans)', reader.includes('data-testid="font-serif"') && reader.includes('data-testid="font-sans"') && reader.includes('READER_FONT[face]'))
  ok('Aa controls: Font size A− / A+', reader.includes('data-testid="font-down"') && reader.includes('data-testid="font-up"') && reader.includes('data-testid="font-size-value"'))
  ok('Aa controls: Line spacing (Compact / Normal / Relaxed)', reader.includes('data-testid={`lh-${k}`}') && reader.includes("['compact', pick('Zich', 'Compact')]") && reader.includes("['normal', pick('Normal', 'Normal')]") && reader.includes("['relaxed', pick('Keng', 'Relaxed')]"))
  ok('Aa controls: Reading mode (Sahifa / Varoq · Pages / Scroll)', reader.includes('data-testid="mode-pages"') && reader.includes('data-testid="mode-scroll"') && reader.includes("pick('Sahifa', 'Pages')") && reader.includes("pick('Varoq', 'Scroll')"))
  ok('serif + sans stacks and line-height var applied to the prose', css.includes('--reader-font') && css.includes('--reader-lh') && css.includes("'AppleMyungjo'") && reader.includes("'Noto Sans KR'") && css.includes('.reader-flow'))
  ok('Pages and Scroll share tap-to-gloss, highlights, notes, ToC and the AI Study Bar', ['word-sheet', 'hl-color-', 'note-compose-sheet', 'highlight-sheet', 'toc-list', 'reader-ai-bar', 'ai-btn-'].every((x) => reader.includes(x)) && reader.includes('renderedParagraphs') && reader.includes('{renderedParagraphs}'))
  ok('Scroll mode keeps the section pager (Previous / Next / Finish)', reader.includes('data-testid="reader-pager"') && reader.includes('data-testid="reader-prev"') && reader.includes('data-testid="reader-next"') && reader.includes('data-testid="reader-finish"') && reader.includes("'reader-scroll'"))
  ok('Pages progress is persisted with the debounced saver and finish marks 100%', reader.includes('persistProgress(sectionIdx, pct, false), 450') && reader.includes('persistProgress(sectionIdx, 1, true)'))
  ok('highlight inside the paginated flow is still tappable', reader.includes('onMarkClick') && reader.includes("data-testid={`reader-p-${i}`}"))
  ok('an intro that merely repeats the book description is not shown twice', reader.includes('introDuplicatesDescription'))
}

/* ── 5 · service worker, privacy ──────────────────────────────────────────── */

console.log('\n5. Service worker cache and privacy')
{
  const sw = read('public/sw.js')
  ok('SW cache bumped to iqra-v23-reader-r1', sw.includes("const CACHE = 'iqra-v23-reader-r1'") && !sw.includes('iqra-v22-reader-r1'))
  const files = ['src/screens/Library.tsx', 'src/screens/BookReader.tsx', 'src/components/reader/BookCover.tsx', 'src/lib/readerLang.ts', 'scripts/reader-originals.mjs', 'worker/seed/0018_reader_seed.sql']
  const sensitive = [/\bAkhliyor\b/i, /abdulhamidov/i, /abdulkhamidov/i, /a2023690634/, /\+82\s?10-?5957/, /0959570222/]
  ok('no personal data in v22 sources or seed', files.every((f) => !sensitive.some((re) => re.test(read(f)))))
  const fixtures = readdirSync(resolve(root, 'tests/fixtures'))
  ok('v21 fixture left intact for the historical v21 visual script', fixtures.includes('v21-reader.json'))
}

console.log(failures === 0 ? '\n✅ v22 reader checks passed' : `\n❌ v22 reader checks: ${failures} failure(s)`)
process.exit(failures === 0 ? 0 : 1)
