#!/usr/bin/env node
/**
 * v21 checks — Legal Book Library & AI Study Reader
 *
 *   node tests/v21-reader-check.mjs
 *
 * Covers:
 *   1. Migration 0018 schema + route wiring + account-deletion cascade lists + bumped SW cache
 *   2. Seed catalog contract (40 books / 178 sections, PD classics, Iqra Originals, link-only official
 *      textbooks in UZ & EN, CC-BY OER, no personal data) and strict UZ/EN prose checks on Originals
 *   3. Worker integration (in-memory D1 + R2 + Workers AI stub through the real worker fetch handler):
 *        · /api/library strict language filtering & payload localisation (zero cross-language leaks)
 *        · licence gating — link-only and KOGL-3 books return 403 { error: 'licence' } from /ai
 *        · AI cache per (book, section, lang, kind): UZ and EN never mix; leaked AI output rejected
 *        · progress, highlights and notes are owner-scoped
 *        · BYO-PDF: upload → R2 user-pdfs/{userId}/…, owner-only read/file, 404 for another account,
 *          pasted page text → AI works and caches under pdf:<userId>:<id>, delete removes everything
 *        · DELETE /api/account wipes reader rows + R2 user-pdfs/ objects
 *   4. UI source contracts (Kutubxona in Mashq after O'qish, Continue Reading on Bugun, reader
 *      features: Day/Sepia/Night, A−/A+, tap-to-gloss, 4-colour highlight, notes, AI Study Bar)
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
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

function bundle(entry, name = 'v21-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"VITE_API_URL":""}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v21-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

const worker = await bundle(
  `
export { default as app } from './worker/src/index.ts'
export {
  proseOk, normaliseReaderAi, localizeBook, localizeGlossary, localizeQuestions,
  chunkPages, pickLang, MAX_PDF_BYTES, READER_AI_TTL_MS,
} from './worker/src/reader.ts'
`,
  'v21-worker-entry.ts',
)
const langLib = await bundle(`export * from './src/lib/readerLang.ts'`, 'v21-lang-entry.ts')

const ORIGIN = 'https://iqra.useclasspilot.com'

/* ── 1 · schema, wiring, cascade lists, SW cache ──────────────────────────── */

console.log('\n1. Migration 0018, routes, cascade lists and SW cache')
{
  const mig = read('worker/migrations/0018_iqra_reader.sql')
  for (const t of ['books', 'book_sections', 'book_ai_cache', 'user_book_progress', 'user_book_highlights', 'user_book_notes', 'user_uploaded_pdfs']) {
    ok(`0018 creates ${t}`, new RegExp(`CREATE TABLE IF NOT EXISTS ${t}\\b`).test(mig))
  }
  ok('0018 keeps licence flags + access_mode + lang_scope', mig.includes('derivatives_allowed') && mig.includes('ai_allowed') && mig.includes('access_mode') && mig.includes('lang_scope') && mig.includes('host_allowed'))
  ok('0018 has idempotent indexes', (mig.match(/CREATE INDEX IF NOT EXISTS/g) || []).length >= 7)

  const index = read('worker/src/index.ts')
  ok('worker routes: /api/library and /api/books/* wired',
    index.includes("path === '/api/library'") && index.includes("path.startsWith('/api/library/')") && index.includes("path.startsWith('/api/books/')"))
  ok('worker ROUTES advertise library + books endpoints',
    index.includes("'GET /api/library?lang=uz|en'") && index.includes("'POST /api/books/:id/ai'") && index.includes("'POST /api/library/pdfs'"))

  const account = read('worker/src/account.ts')
  ok('delete account wipes the four reader tables',
    ['user_book_progress', 'user_book_highlights', 'user_book_notes', 'user_uploaded_pdfs'].every((t) => account.includes(`'${t}'`)))
  ok('delete account removes R2 user-pdfs/{userId}/ objects and pdf AI cache',
    account.includes('user-pdfs/${userId}/') && account.includes('DELETE FROM book_ai_cache WHERE book_id LIKE'))
  const auth = read('worker/src/auth.ts')
  ok('merge accounts carries reader rows across',
    ['user_book_progress', 'user_book_highlights', 'user_book_notes', 'user_uploaded_pdfs'].every((t) => auth.includes(t)))

  const sw = read('public/sw.js')
  ok('service worker cache bumped (v22)', sw.includes('iqra-v22-reader-r1') && !sw.includes('iqra-v19-ibrat-r9'))
}

/* ── 2 · seed catalog + Originals UZ/EN quality ───────────────────────────── */

console.log('\n2. Seeded catalog (book/seed/0018_reader_seed.sql) & Originals')
{
  const seed = read('worker/seed/0018_reader_seed.sql')
  const bookRows = (seed.match(/INSERT OR REPLACE INTO books \(/g) || []).length
  const sectionRows = (seed.match(/INSERT OR REPLACE INTO book_sections \(/g) || []).length
  ok('seed has 24 books and 178 sections (v22: 3 flagship volumes + 10 PD + 2 GSB + Kimchi + 8 curated links)', bookRows === 24 && sectionRows === 178, `${bookRows} books / ${sectionRows} sections`)
  ok('PD classics seeded with license_code PD and derivatives allowed',
    seed.includes("'pd-unusu-joeun-nal'") && seed.includes("'PD', 'https://ko.wikisource.org") && /\{\{PD-old-50\}\}|\{\{PD-old-70\}\}/.test(seed))
  ok('PD classics: 10 works (운수 좋은 날, 동백꽃, 봄·봄, 메밀꽃, 날개, B사감, 고향, 치숙, 광염, 경희)',
    ['운수 좋은 날', '동백꽃', '봄·봄', '메밀꽃 필 무렵', '날개', 'B사감과 러브레터', '고향', '치숙', '광염 소나타', '경희'].every((t) => seed.includes(t)))
  ok('link-only official rows carry host_allowed 0 + derivatives_allowed 0 + KOGL-4/ARR/NC',
    ['link-kiip-textbooks', 'link-sejong-uz', 'link-epstopik-uz', 'link-kiip-portal', 'link-sejong-en', 'link-iowa-beginning'].every((id) => seed.includes(`'${id}'`)) &&
    seed.includes("'KOGL-4'") && seed.includes("'CC-BY-NC-4.0'"))
  ok('UZ official editions are lang_scope uz; EN official editions are lang_scope en',
    ['link-sejong-uz', 'link-epstopik-uz'].every((id) => { const l = seed.split('\n').find((x) => x.includes(`'${id}'`)) || ''; return l.includes("'ko-only', 'uz',") }) &&
    ['link-sejong-en', 'link-epstopik-en', 'link-iowa-beginning', 'link-psu-folktales'].every((id) => { const l = seed.split('\n').find((x) => x.includes(`'${id}'`)) || ''; return l.includes("'ko-only', 'en',") }))
  ok('CC-BY OER hosted: Kimchi Grammar (en scope) + 2 Storybooks Korea stories',
    seed.includes("'oer-kimchi-grammar'") && seed.includes("'CC-BY-4.0'") && seed.includes("3, 'general', 'ko-en', 'en'") && seed.includes("'oer-gsb-0087'") && seed.includes("'oer-gsb-0156'"))
  ok('Iqra Originals: 3 flagship multi-chapter volumes (L0–L1, L2, L3) with UZ + EN descriptions and glossaries',
    ORIGINALS.length === 3 && [1, 2, 3].every((lv) => ORIGINALS.some((o) => o.level === lv)) &&
    ORIGINALS.every((o) => o.title_uz && o.title_en && o.description_uz && o.description_en && o.glossary.length >= 4 && o.questions.length >= 3) &&
    ORIGINALS.map((o) => o.sections.length).join(',') === '27,18,14')

  // No personal data anywhere in the seeded catalog or the new reader files.
  const sensitive = [/\bAkhliyor\b/i, /abdulhamidov/i, /abdulkhamidov/i, /a2023690634/, /\+82\s?10-?5957/, /0959570222/]
  const scanFiles = ['worker/seed/0018_reader_seed.sql', 'worker/src/reader.ts', 'src/screens/Library.tsx', 'src/screens/BookReader.tsx', 'src/components/reader/BookCover.tsx', 'src/components/reader/ContinueReadingCard.tsx', 'scripts/reader-originals.mjs']
  ok('no personal data in seed or reader source', scanFiles.every((f) => !sensitive.some((re) => re.test(read(f)))))

  // Originals: UZ prose has no English sentences; EN prose has no Uzbek markers.
  const uzBad = []
  const enBad = []
  for (const o of ORIGINALS) {
    for (const [path, val, lang] of [
      ['title_uz', o.title_uz, 'uz'], ['description_uz', o.description_uz, 'uz'],
      ['title_en', o.title_en, 'en'], ['description_en', o.description_en, 'en'],
    ]) {
      if (lang === 'uz' && langLib.hasEnglishProse(val)) uzBad.push(`${o.id}.${path}: ${val}`)
      if (lang === 'en' && langLib.hasUzbekProse(val)) enBad.push(`${o.id}.${path}: ${val}`)
    }
    for (const g of o.glossary) {
      if (g.uz && langLib.hasEnglishProse(g.uz)) uzBad.push(`${o.id} gloss uz: ${g.uz}`)
      if (g.en && langLib.hasUzbekProse(g.en)) enBad.push(`${o.id} gloss en: ${g.en}`)
    }
    for (const sec of o.sections) {
      if (sec.intro_uz && langLib.hasEnglishProse(sec.intro_uz)) uzBad.push(`${o.id} intro_uz: ${sec.intro_uz}`)
      if (sec.intro_en && langLib.hasUzbekProse(sec.intro_en)) enBad.push(`${o.id} intro_en: ${sec.intro_en}`)
      if (!/[가-힣]/.test(sec.content_ko)) uzBad.push(`${o.id} content_ko missing Hangul`)
    }
    for (const q of o.questions) {
      if (q.q_uz && langLib.hasEnglishProse(q.q_uz)) uzBad.push(`${o.id} q_uz: ${q.q_uz}`)
      if (q.q_en && langLib.hasUzbekProse(q.q_en)) enBad.push(`${o.id} q_en: ${q.q_en}`)
      if (q.why_uz && langLib.hasEnglishProse(q.why_uz)) uzBad.push(`${o.id} why_uz: ${q.why_uz}`)
      if (q.why_en && langLib.hasUzbekProse(q.why_en)) enBad.push(`${o.id} why_en: ${q.why_en}`)
      if (q.options_uz.length !== 4 || q.options_en.length !== 4 || q.answer < 0 || q.answer > 3) uzBad.push(`${o.id} bad question shape`)
      for (const opt of q.options_uz) if (langLib.hasEnglishProse(opt)) uzBad.push(`${o.id} option_uz: ${opt}`)
      for (const opt of q.options_en) if (langLib.hasUzbekProse(opt)) enBad.push(`${o.id} option_en: ${opt}`)
    }
  }
  ok('Origins UZ copy contains zero English sentences', uzBad.length === 0, uzBad.slice(0, 3).join(' | '))
  ok('Origins EN copy contains zero Uzbek prose', enBad.length === 0, enBad.slice(0, 3).join(' | '))
}

/* ── 3 · Worker integration with in-memory D1 + R2 + AI stub ──────────────── */

console.log('\n3. Worker integration — language law, licence gating, PDF owner checks, account deletion')

const sha256hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')

const NOW = Date.now()
const tokenA = 'reader-token-userA-0123456789'
const tokenB = 'reader-token-userB-0123456789'

function makeSection(book_id, idx, extra = {}) {
  return {
    book_id, idx,
    title_ko: idx === 0 ? '아침' : '학교에 가요',
    title_uz: idx === 0 ? 'Ertalab' : 'Maktabga boraman',
    title_en: idx === 0 ? 'Morning' : 'Going to school',
    content_ko: idx === 0 ? '아침 일곱 시에 일어나요. 세수를 하고 밥을 먹어요.' : '여덟 시 반에 집에서 나와요. 버스를 타고 학교에 가요.',
    content_uz: '', content_en: '',
    intro_uz: idx === 0 ? 'Ertalab haqida.' : 'Maktabga yo‘l haqida.',
    intro_en: idx === 0 ? 'About the morning.' : 'About the trip to school.',
    word_count: 10, audio_key: '',
    ...extra,
  }
}

function baseBook(over = {}) {
  return {
    id: 'orig-test', slug: 'orig-test', kind: 'story', tier: 'E', access_mode: 'reader', source: 'iqra',
    source_url: '', source_id: '',
    title_ko: '나의 하루', title_uz: 'Mening kunim', title_en: 'My Day', author: 'Iqra Originals',
    description_uz: 'O‘zbekcha tavsif matni.', description_en: 'English description text.',
    license_code: 'IQRA', license_url: '', attribution: '© Iqra Originals', license_evidence: '', verified_at: '2026-12-20',
    host_allowed: 1, derivatives_allowed: 1, translate_allowed: 1, ai_allowed: 1,
    level: 1, track: 'general', lang_mode: 'bilingual', lang_scope: 'both',
    word_count: 20, minutes: 5, section_count: 2, cover_hue: 198, content_key: '', external_url: '', requires_login: 0,
    glossary_json: JSON.stringify([{ ko: '아침', uz: 'ertalab', en: 'morning', ro: 'achim' }]),
    questions_json: JSON.stringify([{ q_ko: '몇 시에 일어나요?', q_uz: 'Soat nechada turadi?', q_en: 'What time does she wake up?', options_uz: ['Yetti', 'Sakkiz', 'To‘qqiz', 'O‘n'], options_en: ['Seven', 'Eight', 'Nine', 'Ten'], answer: 0, why_uz: 'Yettida.', why_en: 'At seven.' }]),
    status: 'published', sort_order: 10, created_at: 1766200000000, updated_at: 1766200000000,
    ...over,
  }
}

const world = {
  users: [
    { id: 'userA', email: 'reader-a@example.com', name: 'Learner A', email_verified: 1, is_demo: 0, referral_code: 'RA', referral_count: 0, ai_credits: 0, ai_used_today: 0, ai_last_reset: '', handle: 'learn-a' },
    { id: 'userB', email: 'reader-b@example.com', name: 'Learner B', email_verified: 1, is_demo: 0, referral_code: 'RB', referral_count: 0, ai_credits: 0, ai_used_today: 0, ai_last_reset: '', handle: 'learn-b' },
  ],
  sessions: [],
  vault_keys: [{ user_id: 'userA' }, { user_id: 'userB' }],
  books: [
    baseBook(),
    baseBook({
      id: 'link-test', slug: 'link-test', kind: 'link', tier: 'C', access_mode: 'link', source: 'kogl4',
      title_ko: '세종한국어 회화 익힘책', title_uz: 'Sejong suhbat daftari', title_en: 'Sejong conversation workbook',
      description_uz: 'Rasmiy nashr — havola orqali.', description_en: 'Official edition — link only.',
      license_code: 'KOGL-4', host_allowed: 0, derivatives_allowed: 0, translate_allowed: 0, ai_allowed: 0,
      external_url: 'https://nuri.iksi.or.kr', requires_login: 1, section_count: 0, sort_order: 20,
    }),
    baseBook({
      id: 'kogl3-test', slug: 'kogl3-test', kind: 'textbook', tier: 'B', access_mode: 'reader', source: 'kogl3',
      title_ko: 'EPS 표준교재', title_uz: 'EPS standart darslik', title_en: 'EPS standard textbook',
      description_uz: 'O‘zgartirish taqiqlangan darslik.', description_en: 'No-derivative textbook.',
      license_code: 'KOGL-3', host_allowed: 1, derivatives_allowed: 0, translate_allowed: 0, ai_allowed: 0,
      section_count: 1, sort_order: 30,
    }),
    baseBook({
      id: 'uz-only-test', slug: 'uz-only-test', kind: 'link', tier: 'C', access_mode: 'link', source: 'kogl4',
      title_ko: '우즈벡 전용', title_uz: 'O‘zbekistonliklar uchun', title_en: 'ENGLISH-ONLY-LEAK-TITLE',
      description_uz: 'Faqat o‘zbekcha matn.', description_en: 'ENGLISH-ONLY-LEAK-DESC',
      license_code: 'KOGL-4', host_allowed: 0, derivatives_allowed: 0, ai_allowed: 0, lang_scope: 'uz', external_url: 'https://nuri.iksi.or.kr', section_count: 0, sort_order: 40,
    }),
    baseBook({
      id: 'en-only-test', slug: 'en-only-test', kind: 'link', tier: 'C', access_mode: 'link', source: 'oer',
      title_ko: 'English Only', title_uz: 'UZBEK-ONLY-LEAK-TITLE', title_en: 'English Only Book',
      description_uz: 'UZBEK-ONLY-LEAK-DESC', description_en: 'English only description.',
      license_code: 'CC-BY-NC-4.0', host_allowed: 0, derivatives_allowed: 0, ai_allowed: 0, lang_scope: 'en', external_url: 'https://example.org/ko', section_count: 0, sort_order: 50,
    }),
  ],
  book_sections: [
    makeSection('orig-test', 0),
    makeSection('orig-test', 1),
    makeSection('kogl3-test', 0, { content_ko: '안녕하세요. 한국어를 배웁시다.', title_ko: '1', title_uz: '1-qism', title_en: 'Part 1' }),
  ],
  book_ai_cache: [],
  user_book_progress: [],
  user_book_highlights: [],
  user_book_notes: [],
  user_uploaded_pdfs: [],
  user_files: [],
  deletions: [],
}
world.sessions.push({ token: await sha256hex(tokenA), user_id: 'userA', expires_at: NOW + 86400000 })
world.sessions.push({ token: await sha256hex(tokenB), user_id: 'userB', expires_at: NOW + 86400000 })

const norm = (sql) => String(sql).replace(/\s+/g, ' ').trim()
const arr = (table) => world[table]

class FakeStatement {
  constructor(sql) {
    this.sql = norm(sql)
    this.args = []
  }
  bind(...a) {
    this.args = a
    return this
  }
  async first() {
    const r = this._rows()
    return r[0] ?? null
  }
  async all() {
    return { results: this._rows() }
  }
  async run() {
    return this._run()
  }
  _rows() {
    const s = this.sql
    const a = this.args
    if (/FROM sessions s JOIN users u/.test(s)) {
      const sess = arr('sessions').find((x) => x.token === a[0])
      if (!sess) return []
      const u = arr('users').find((x) => x.id === sess.user_id)
      return u ? [{ expires_at: sess.expires_at, id: u.id, email: u.email, name: u.name, email_verified: u.email_verified }] : []
    }
    if (/FROM books WHERE status = 'published' AND \(lang_scope = 'both' OR lang_scope = \?1\)/.test(s)) {
      return arr('books').filter((b) => b.status === 'published' && (b.lang_scope === 'both' || b.lang_scope === a[0])).sort((x, y) => x.level - y.level || x.sort_order - y.sort_order)
    }
    if (/FROM books WHERE \(id = \?1 OR slug = \?1\) AND status = 'published'/.test(s)) {
      return arr('books').filter((b) => (b.id === a[0] || b.slug === a[0]) && b.status === 'published')
    }
    if (/FROM user_book_progress WHERE user_id = \?1 ORDER BY last_read_at DESC/.test(s)) {
      return arr('user_book_progress').filter((p) => p.user_id === a[0]).sort((x, y) => y.last_read_at - x.last_read_at)
    }
    if (/FROM user_uploaded_pdfs WHERE user_id = \?1 ORDER BY created_at DESC/.test(s)) {
      return arr('user_uploaded_pdfs').filter((p) => p.user_id === a[0]).sort((x, y) => y.created_at - x.created_at)
    }
    if (/FROM user_uploaded_pdfs WHERE id = \?1 AND user_id = \?2/.test(s)) {
      return arr('user_uploaded_pdfs').filter((p) => p.id === a[0] && p.user_id === a[1])
    }
    if (/FROM user_book_progress WHERE user_id = \?1 AND book_id = \?2/.test(s)) {
      return arr('user_book_progress').filter((p) => p.user_id === a[0] && p.book_id === a[1])
    }
    if (/FROM book_sections WHERE book_id = \?1 AND idx = \?2/.test(s)) {
      return arr('book_sections').filter((x) => x.book_id === a[0] && x.idx === a[1])
    }
    if (/FROM book_sections WHERE book_id = \?1 ORDER BY idx ASC/.test(s)) {
      return arr('book_sections').filter((x) => x.book_id === a[0]).sort((x, y) => x.idx - y.idx)
    }
    if (/SELECT id, section_idx, quote, start_offset, end_offset, color, page, rects_json, created_at FROM user_book_highlights/.test(s)) {
      return arr('user_book_highlights').filter((h) => h.user_id === a[0] && h.book_id === a[1]).sort((x, y) => x.section_idx - y.section_idx || x.start_offset - y.start_offset)
    }
    if (/SELECT id, section_idx, highlight_id, kind, body, created_at, updated_at FROM user_book_notes/.test(s)) {
      return arr('user_book_notes').filter((n) => n.user_id === a[0] && n.book_id === a[1]).sort((x, y) => y.created_at - x.created_at)
    }
    if (/SELECT section_id, kind, payload_json FROM book_ai_cache WHERE book_id = \?1 AND lang = \?2/.test(s)) {
      return arr('book_ai_cache').filter((c) => c.book_id === a[0] && c.lang === a[1])
    }
    if (/FROM book_ai_cache WHERE book_id = \?1 AND section_id = \?2 AND lang = \?3 AND kind = \?4/.test(s)) {
      return arr('book_ai_cache').filter((c) => c.book_id === a[0] && c.section_id === a[1] && c.lang === a[2] && c.kind === a[3])
    }
    if (/SELECT id FROM user_book_highlights WHERE id = \?1 AND user_id = \?2 AND book_id = \?3/.test(s)) {
      return arr('user_book_highlights').filter((h) => h.id === a[0] && h.user_id === a[1] && h.book_id === a[2])
    }
    if (/SELECT COALESCE\(SUM\(size_bytes\), 0\) AS used FROM user_files WHERE user_id = \?1/.test(s)) {
      return [{ used: arr('user_files').filter((f) => f.user_id === a[0]).reduce((n, f) => n + f.size_bytes, 0) }]
    }
    if (/SELECT ai_credits, ai_used_today, referral_code, referral_count FROM users WHERE id = \?1/.test(s)) {
      const u = arr('users').find((x) => x.id === a[0])
      return u ? [{ ai_credits: u.ai_credits, ai_used_today: u.ai_used_today, referral_code: u.referral_code, referral_count: u.referral_count }] : []
    }
    if (/SELECT COUNT\(\*\) AS n FROM vault_keys WHERE user_id = \?1/.test(s)) {
      return [{ n: arr('vault_keys').filter((k) => k.user_id === a[0]).length }]
    }
    if (/SELECT is_demo FROM users WHERE id = \?1/.test(s)) {
      const u = arr('users').find((x) => x.id === a[0])
      return u ? [{ is_demo: u.is_demo ?? 0 }] : []
    }
    return []
  }
  _run() {
    const s = this.sql
    const a = this.args
    const changes = (n) => ({ meta: { changes: n } })
    if (/INSERT INTO user_book_progress/.test(s)) {
      const [user_id, book_id, section_index, char_offset, percent, finished, minutes, last_read_at] = a
      const cur = arr('user_book_progress').find((p) => p.user_id === user_id && p.book_id === book_id)
      if (cur) Object.assign(cur, { section_index, char_offset, percent, finished, minutes: Math.max(cur.minutes, minutes), last_read_at })
      else arr('user_book_progress').push({ user_id, book_id, section_index, char_offset, percent, finished, minutes, last_read_at })
      return changes(1)
    }
    if (/INSERT INTO user_book_highlights/.test(s)) {
      const [id, user_id, book_id, section_idx, quote, start_offset, end_offset, color, page, rects_json, created_at] = a
      arr('user_book_highlights').push({ id, user_id, book_id, section_idx, quote, start_offset, end_offset, color, page, rects_json, created_at })
      return changes(1)
    }
    if (/INSERT INTO user_book_notes/.test(s)) {
      const [id, user_id, book_id, section_idx, highlight_id, kind, body, now] = a
      arr('user_book_notes').push({ id, user_id, book_id, section_idx, highlight_id, kind, body, created_at: now, updated_at: now })
      return changes(1)
    }
    if (/INSERT INTO book_ai_cache/.test(s)) {
      const [book_id, section_id, lang, kind, payload_json, model, provider, now] = a
      const cur = arr('book_ai_cache').find((c) => c.book_id === book_id && c.section_id === section_id && c.lang === lang && c.kind === kind)
      if (cur) Object.assign(cur, { payload_json, model, provider, updated_at: now })
      else arr('book_ai_cache').push({ book_id, section_id, lang, kind, payload_json, model, provider, created_at: now, updated_at: now })
      return changes(1)
    }
    if (/INSERT INTO user_files/.test(s)) {
      const [id, user_id, name, mime, size_bytes, r2_key, purpose, created_at] = a
      arr('user_files').push({ id, user_id, name, mime, size_bytes, r2_key, purpose, created_at })
      return changes(1)
    }
    if (/INSERT INTO user_uploaded_pdfs/.test(s)) {
      const [id, user_id, file_id, title, author, size_bytes, page_count, r2_key, created_at] = a
      arr('user_uploaded_pdfs').push({ id, user_id, file_id, title, author, size_bytes, page_count, r2_key, ocr_status: 'none', ocr_json: '', created_at })
      return changes(1)
    }
    if (/UPDATE user_uploaded_pdfs SET ocr_status = 'partial'/.test(s)) {
      const [ocr_json, page_count, id, user_id] = a
      const cur = arr('user_uploaded_pdfs').find((p) => p.id === id && p.user_id === user_id)
      if (!cur) return changes(0)
      Object.assign(cur, { ocr_status: 'partial', ocr_json, page_count })
      return changes(1)
    }
    if (/UPDATE user_uploaded_pdfs SET ocr_status = 'done'/.test(s)) {
      const [ocr_json, page_count, id, user_id] = a
      const cur = arr('user_uploaded_pdfs').find((p) => p.id === id && p.user_id === user_id)
      if (!cur) return changes(0)
      Object.assign(cur, { ocr_status: 'done', ocr_json, page_count })
      return changes(1)
    }
    if (/DELETE FROM user_book_highlights WHERE id = \?1 AND user_id = \?2 AND book_id = \?3/.test(s)) {
      const before = arr('user_book_highlights').length
      world.user_book_highlights = arr('user_book_highlights').filter((h) => !(h.id === a[0] && h.user_id === a[1] && h.book_id === a[2]))
      return changes(before - world.user_book_highlights.length)
    }
    if (/DELETE FROM user_book_notes WHERE id = \?1 AND user_id = \?2 AND book_id = \?3/.test(s)) {
      const before = arr('user_book_notes').length
      world.user_book_notes = arr('user_book_notes').filter((n) => !(n.id === a[0] && n.user_id === a[1] && n.book_id === a[2]))
      return changes(before - world.user_book_notes.length)
    }
    if (/DELETE FROM user_files WHERE id = \?1 AND user_id = \?2/.test(s)) {
      const before = arr('user_files').length
      world.user_files = arr('user_files').filter((f) => !(f.id === a[0] && f.user_id === a[1]))
      return changes(before - world.user_files.length)
    }
    if (/DELETE FROM user_uploaded_pdfs WHERE id = \?1 AND user_id = \?2/.test(s)) {
      const before = arr('user_uploaded_pdfs').length
      world.user_uploaded_pdfs = arr('user_uploaded_pdfs').filter((p) => !(p.id === a[0] && p.user_id === a[1]))
      return changes(before - world.user_uploaded_pdfs.length)
    }
    if (/DELETE FROM book_ai_cache WHERE book_id LIKE \?1/.test(s)) {
      const prefix = a[0].replace(/%$/, '')
      const before = arr('book_ai_cache').length
      world.book_ai_cache = arr('book_ai_cache').filter((c) => !c.book_id.startsWith(prefix))
      return changes(before - world.book_ai_cache.length)
    }
    if (/DELETE FROM book_ai_cache WHERE book_id = \?1/.test(s)) {
      const before = arr('book_ai_cache').length
      world.book_ai_cache = arr('book_ai_cache').filter((c) => c.book_id !== a[0])
      return changes(before - world.book_ai_cache.length)
    }
    if (/DELETE FROM users WHERE id = \?1/.test(s)) {
      const before = arr('users').length
      world.users = arr('users').filter((u) => u.id !== a[0])
      return changes(before - world.users.length)
    }
    const m = s.match(/^DELETE FROM ([a-z_]+) WHERE (.+)$/i)
    if (m) {
      const table = m[1]
      const cond = m[2]
      if (!Array.isArray(world[table])) return changes(0)
      const pair = cond.match(/^([a-z_]+) = \?1 AND ([a-z_]+) = \?2$/i)
      if (pair) {
        const [c1, c2] = [pair[1], pair[2]]
        const before = world[table].length
        world[table] = world[table].filter((row) => !(row[c1] === a[0] && row[c2] === a[1]))
        return changes(before - world[table].length)
      }
      const colMatch = cond.match(/^([a-z_]+) = \?1(?:\s+OR\s+([a-z_]+) = \?1)?$/i)
      if (colMatch) {
        const c1 = colMatch[1], c2 = colMatch[2]
        const before = world[table].length
        world[table] = world[table].filter((row) => !(row[c1] === a[0] || (c2 && row[c2] === a[0])))
        return changes(before - world[table].length)
      }
      return changes(0)
    }
    if (/UPDATE users SET ai_used_today = 0/.test(s)) return changes(0)
    return changes(0)
  }
}

const fakeDb = { prepare: (sql) => new FakeStatement(sql) }

class FakeR2 {
  constructor() {
    this.map = new Map()
    this.deleted = []
  }
  async put(key, value) {
    const bytes = value instanceof Uint8Array ? value : new Uint8Array(value)
    this.map.set(key, bytes)
  }
  async get(key) {
    const bytes = this.map.get(key)
    if (!bytes) return null
    return {
      body: new Blob([bytes]).stream(),
      async arrayBuffer() {
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      },
      async text() {
        return new TextDecoder().decode(bytes)
      },
    }
  }
  async delete(keys) {
    for (const k of Array.isArray(keys) ? keys : [keys]) {
      this.map.delete(k)
      this.deleted.push(k)
    }
  }
  async list({ prefix = '', cursor } = {}) {
    return { objects: [...this.map.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }
  }
}

let aiCalls = []
let aiMode = 'good' // 'good' | 'leak-en' | 'leak-uz'
function aiPayloadFor(system) {
  const isEn = /interface language is English/.test(system)
  const isSummary = /"summary":/.test(system)
  const isCards = /"cards":/.test(system)
  if (isSummary) {
    if (aiMode === 'leak-en' || (isEn && aiMode === 'good')) {
      if (aiMode === 'leak-en') {
        return { summary: 'Bu bo‘limda ertalabki odatlar uchun yozilgan.', key_points: ['The writer wakes at seven.', 'She eats breakfast.', 'She goes to school.'], vocab: [{ ko: '아침', gloss: 'ertalab uchun', example_ko: '아침 일곱 시에 일어나요.' }, { ko: '일어나요', gloss: 'wake up', example_ko: '아침 일곱 시에 일어나요.' }, { ko: '세수', gloss: 'washing your face', example_ko: '세수를 하고 밥을 먹어요.' }, { ko: '밥', gloss: 'meal, rice', example_ko: '밥을 먹어요.' }] }
      }
      return { summary: 'This section describes a simple morning routine with present-tense verbs.', key_points: ['The writer wakes at seven.', 'She washes her face and eats breakfast.', 'She puts on clothes and leaves.'], vocab: [{ ko: '아침', gloss: 'morning', example_ko: '아침 일곱 시에 일어나요.' }, { ko: '일어나요', gloss: 'wake up, get up', example_ko: '아침 일곱 시에 일어나요.' }, { ko: '세수', gloss: 'washing your face', example_ko: '세수를 하고 밥을 먹어요.' }, { ko: '밥', gloss: 'meal, rice', example_ko: '밥을 먹어요.' }] }
    }
    if (aiMode === 'leak-uz') {
      return { summary: 'This section describes a simple morning routine for the learner.', key_points: ['The writer wakes at seven.', 'She eats breakfast.', 'She goes to school.'], vocab: [{ ko: '아침', gloss: 'morning', example_ko: '아침 일곱 시에 일어나요.' }, { ko: '일어나요', gloss: 'wake up', example_ko: '아침 일곱 시에 일어나요.' }, { ko: '세수', gloss: 'washing your face', example_ko: '세수를 하고 밥을 먹어요.' }, { ko: '밥', gloss: 'meal, rice', example_ko: '밥을 먹어요.' }] }
    }
    return {
      summary: 'Bu qismda ertalabki odatlar haqida yozilgan.',
      key_points: ['Qahramon yettida uyg‘onadi.', 'Yuzini yuvib nonushta qiladi.', 'Kiyinib uydan chiqadi.'],
      vocab: [
        { ko: '아침', gloss: 'ertalab', example_ko: '아침 일곱 시에 일어나요.' },
        { ko: '일어나요', gloss: 'uyg‘onaman', example_ko: '아침 일곱 시에 일어나요.' },
        { ko: '세수', gloss: 'yuzni yuvish', example_ko: '세수를 하고 밥을 먹어요.' },
        { ko: '밥', gloss: 'ovqat, guruch', example_ko: '밥을 먹어요.' },
      ],
    }
  }
  if (isCards) {
    const en = isEn && aiMode !== 'leak-en'
    const cards = [1, 2, 3, 4, 5].map((n) => ({
      ko: `단어${n}`,
      gloss: en ? `word number ${n}` : `so‘z raqami ${n}`,
      example_ko: `아침에 단어${n}을 배워요.`,
      example_gloss: en ? `I learn word number ${n} in the morning.` : `Ertalab ${n}-so‘zni o‘rganaman.`,
    }))
    return { cards }
  }
  const en = isEn && aiMode !== 'leak-en'
  const items = [1, 2, 3, 4, 5].map((n) => ({
    type: n === 1 ? 'comprehension' : n === 2 ? 'vocab' : 'grammar',
    q_ko: '아침에 무엇을 해요?',
    q: en ? `Question number ${n}: what does she do in the morning?` : `${n}-savol: ertalab nima qiladi?`,
    options: en ? ['She wakes up', 'She sleeps', 'She cooks dinner', 'She goes home'] : ['Uyg‘onadi', 'Uxlaydi', 'Kechki ovqat pishiradi', 'Uyga qaytadi'],
    answer: 0,
    why: en ? 'The text says she wakes at seven.' : 'Matnda u yettida uyg‘onishi aytilgan.',
  }))
  return { items }
}

const aiBinding = {
  async run(model, input) {
    aiCalls.push({ model, system: input.messages[0].content, user: input.messages[1].content })
    return { response: JSON.stringify(aiPayloadFor(input.messages[0].content)) }
  },
}

const env = {
  DB: fakeDb,
  AI: aiBinding,
  UPLOADS: new FakeR2(),
  AI_MODEL: '@cf/meta/test-model',
  APP_BASE_URL: ORIGIN,
}

async function call(path, { method = 'GET', token, body, rawBody, headers = {} } = {}) {
  const h = { ...headers }
  if (token) h.Authorization = `Bearer ${token}`
  let payload
  if (rawBody !== undefined) payload = rawBody
  else if (body !== undefined) {
    h['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const req = new Request(ORIGIN + path, { method, headers: h, body: payload })
  const res = await worker.app.fetch(req, env, { waitUntil() {} })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  return { status: res.status, json, text, headers: res.headers }
}

async function callRaw(path, token) {
  const req = new Request(ORIGIN + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  const res = await worker.app.fetch(req, env, { waitUntil() {} })
  return { status: res.status, headers: res.headers, bytes: new Uint8Array(await res.arrayBuffer()) }
}

/* 3a · unit checks on language + AI normalisation */
{
  ok('proseOk: English accepts plain English', worker.proseOk('The writer wakes up at seven in the morning.', 'en'))
  ok('proseOk: English rejects Uzbek diacritics/words', !worker.proseOk('Bu bo‘lim ertalab uchun yozilgan.', 'en') && !worker.proseOk('Qahramon uchun kerak.', 'en'))
  ok('proseOk: Uzbek accepts plain Uzbek', worker.proseOk('Bu qismda ertalabki odatlar haqida yozilgan.', 'uz'))
  ok('proseOk: Uzbek rejects English sentences', !worker.proseOk('This section describes a morning routine.', 'uz') && !worker.proseOk('The writer wakes up at seven.', 'uz'))
  ok('proseOk: short glosses accepted ("rice", "morning")', worker.proseOk('rice', 'en') && worker.proseOk('ertalab', 'uz'))
  ok('normaliseReaderAi: rejects cross-language payload for EN',
    worker.normaliseReaderAi('summary', 'en', { summary: 'Bu bo‘lim uchun yozilgan.', key_points: ['A b c.', 'D e f.'], vocab: [{ ko: '아침', gloss: 'morning', example_ko: '아침' }, { ko: '밥', gloss: 'meal', example_ko: '밥' }, { ko: '물', gloss: 'water', example_ko: '물' }, { ko: '집', gloss: 'house', example_ko: '집' }] }) === null)
  ok('normaliseReaderAi: rejects exercises with duplicate options',
    worker.normaliseReaderAi('exercises', 'en', { items: [1, 2, 3, 4].map(() => ({ type: 'vocab', q_ko: '질문', q: 'Pick one option', options: ['a', 'a', 'b', 'c'], answer: 0, why: 'Because it fits.' })) }) === null)
  ok('chunkPages: form-feed pages then paragraph chunks', worker.chunkPages('page one\fpage two').length === 2 && worker.chunkPages('short text').length === 1 && worker.chunkPages('').length === 0)
  ok('pickLang: falls back to Korean, never to the other UI language', worker.pickLang('en', '한국어', 'o‘zbekcha', '') === '한국어' && worker.pickLang('uz', '한국어', '', 'English') === '한국어' && worker.pickLang('uz', '한국어', 'o‘zbekcha', 'English') === 'o‘zbekcha' && worker.pickLang('en', '한국어', 'o‘zbekcha', 'English') === 'English')
  ok('localizeGlossary: one language only', worker.localizeGlossary(JSON.stringify([{ ko: '아침', uz: 'ertalab', en: 'morning', ro: 'achim' }]), 'en')[0].gloss === 'morning' && worker.localizeGlossary(JSON.stringify([{ ko: '아침', uz: 'ertalab', en: 'morning', ro: 'achim' }]), 'uz')[0].gloss === 'ertalab')
}

/* 3b · GET /api/library strict language filtering */
{
  const uz = await call('/api/library?lang=uz')
  ok('GET /api/library?lang=uz is public 200', uz.status === 200 && uz.json?.ok === true)
  const uzIds = uz.json.books.map((b) => b.id)
  ok('UZ library: includes UZ + both, excludes EN-only book', uzIds.includes('orig-test') && uzIds.includes('uz-only-test') && !uzIds.includes('en-only-test'))
  ok('UZ library: payload has no EN fields or EN prose', !uz.text.includes('"title_en"') && !uz.text.includes('"description_en"') && !uz.text.includes('ENGLISH-ONLY-LEAK') && !uz.text.includes('"My Day"') && !uz.text.includes('English description text'))
  ok('UZ library: localized titles/descriptions are Uzbek', uz.json.books.find((b) => b.id === 'orig-test').title === 'Mening kunim' && uz.json.books.find((b) => b.id === 'orig-test').description === 'O‘zbekcha tavsif matni.' && uz.json.books.find((b) => b.id === 'link-test').title === 'Sejong suhbat daftari')
  ok('UZ library: no pdfs/progress for anonymous', Array.isArray(uz.json.pdfs) && uz.json.pdfs.length === 0 && uz.json.continueReading === null)

  const en = await call('/api/library?lang=en')
  const enIds = en.json.books.map((b) => b.id)
  ok('EN library: includes EN + both, excludes UZ-only book', enIds.includes('orig-test') && enIds.includes('en-only-test') && !enIds.includes('uz-only-test'))
  ok('EN library: payload has zero Uzbek prose / fields', !en.text.includes('"title_uz"') && !en.text.includes('"description_uz"') && !en.text.includes('UZBEK-ONLY-LEAK') && !en.text.includes('Mening kunim') && !en.text.includes('O‘zbekcha') && !en.text.includes('Sejong suhbat daftari'))
  ok('EN library: localized titles/descriptions are English', en.json.books.find((b) => b.id === 'orig-test').title === 'My Day' && en.json.books.find((b) => b.id === 'orig-test').description === 'English description text.' && en.json.books.find((b) => b.id === 'link-test').title === 'Sejong conversation workbook')
  ok('EN library payload passes hasUzbekProse on every title/description', en.json.books.every((b) => !langLib.hasUzbekProse(b.title) && !langLib.hasUzbekProse(b.description)))
  ok('link-only rows carry licence flags: host_allowed false, derivatives_allowed false, ai_allowed false', (() => { const l = en.json.books.find((b) => b.id === 'link-test'); return l.access_mode === 'link' && l.host_allowed === false && l.derivatives_allowed === false && l.ai_allowed === false && l.license_code === 'KOGL-4' })())
  ok('UZ library payload: every title/description passes hasEnglishProse guard', uz.json.books.every((b) => !langLib.hasEnglishProse(b.title) && !langLib.hasEnglishProse(b.description)))
}

/* 3c · GET /api/books/:id — sections, glossary, strict language */
{
  const en = await call('/api/books/orig-test?lang=en')
  ok('GET /api/books/orig-test?lang=en → 200 with sections', en.status === 200 && en.json.sections.length === 2)
  ok('EN book detail: intro, glossary and questions are English only', en.json.sections[0].intro === 'About the morning.' && en.json.glossary[0].gloss === 'morning' && en.json.questions[0].q === 'What time does she wake up?' && !en.text.includes('"gloss_uz"') && !en.text.includes('"intro_uz"') && !en.text.includes('Ertalab haqida'))
  const uz = await call('/api/books/orig-test?lang=uz')
  ok('UZ book detail: intro, glossary and questions are Uzbek', uz.json.sections[0].intro === 'Ertalab haqida.' && uz.json.glossary[0].gloss === 'ertalab' && uz.json.questions[0].q === 'Soat nechada turadi?' && !uz.text.includes('"intro_en"') && !uz.text.includes('About the morning'))
  ok('Korean target text stays Korean in both modes', en.json.sections[0].content.includes('아침 일곱 시에') && uz.json.sections[0].content.includes('아침 일곱 시에'))
  const cross = await call('/api/books/en-only-test?lang=uz')
  ok('lang_scope is enforced on book detail (UZ cannot open an EN-only book): 404', cross.status === 404 && cross.json?.error === 'book_not_found')
}

/* 3d · progress, highlights, notes — owner-scoped */
let hlId = ''
let noteId = ''
{
  const anon = await call('/api/books/orig-test/progress', { method: 'POST', body: { sectionIndex: 1, percent: 0.5 } })
  ok('progress needs auth (401 anonymous)', anon.status === 401)

  const pA = await call('/api/books/orig-test/progress', { method: 'POST', token: tokenA, body: { sectionIndex: 1, percent: 0.5, finished: false, minutes: 3 } })
  ok('POST progress (userA) → 200 saved', pA.status === 200 && pA.json.progress.sectionIndex === 1 && pA.json.progress.percent === 0.5)

  const hA = await call('/api/books/orig-test/highlights', { method: 'POST', token: tokenA, body: { sectionIdx: 0, quote: '아침 일곱 시에 일어나요.', startOffset: 0, endOffset: 15, color: 'gold' } })
  ok('POST highlight (userA) → 200', hA.status === 200 && hA.json.highlight.id && hA.json.highlight.color === 'gold')
  hlId = hA.json?.highlight?.id || ''

  const nA = await call('/api/books/orig-test/notes', { method: 'POST', token: tokenA, body: { sectionIdx: 0, highlightId: hlId, kind: 'note', body: 'Ertalabki odat haqida eslatma.' } })
  ok('POST note linked to highlight (userA) → 200', nA.status === 200 && nA.json.note.highlightId === hlId)
  noteId = nA.json?.note?.id || ''

  const bookA = await call('/api/books/orig-test?lang=uz', { token: tokenA })
  ok('userA sees own progress, highlight and note', bookA.json.progress.sectionIndex === 1 && bookA.json.highlights.length === 1 && bookA.json.notes.length === 1)
  const bookB = await call('/api/books/orig-test?lang=uz', { token: tokenB })
  ok('userB sees none of userA’s progress, highlights or notes', bookB.json.progress === null && bookB.json.highlights.length === 0 && bookB.json.notes.length === 0)

  const delOther = await call(`/api/books/orig-test/highlights/${hlId}`, { method: 'DELETE', token: tokenB })
  ok('userB cannot delete userA’s highlight (404)', delOther.status === 404)

  const libA = await call('/api/library?lang=uz', { token: tokenA })
  ok('library for userA carries progress + continueReading (p. 2/2)', libA.json.progress.length === 1 && libA.json.continueReading?.ref === 'orig-test' && libA.json.continueReading.sectionIndex === 1 && libA.json.continueReading.sectionCount === 2)
  const libB = await call('/api/library?lang=uz', { token: tokenB })
  ok('library for userB has no continueReading', libB.json.continueReading === null && libB.json.progress.length === 0)

  // clean up userB-visible copies: keep A's rows for later deletion test
  const delAnon = await call(`/api/books/orig-test/notes/${noteId}`, { method: 'DELETE' })
  ok('deleting a note needs auth (401 anonymous)', delAnon.status === 401)
}

/* 3e · AI Study Bar — licence gating, cache per lang, leak rejection */
{
  aiCalls = []
  aiMode = 'good'

  const link403 = await call('/api/books/link-test/ai', { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('AI on a link-only book → 403 licence', link403.status === 403 && link403.json.error === 'licence' && link403.json.reason === 'licence', `${link403.status} ${link403.text.slice(0, 160)}`)
  const kogl403 = await call('/api/books/kogl3-test/ai', { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('AI on a KOGL-3 (no-derivatives) book → 403 licence', kogl403.status === 403 && kogl403.json.error === 'licence')
  ok('licence-gated calls never reach the AI engine', aiCalls.length === 0)

  const anonAi = await call('/api/books/orig-test/ai', { method: 'POST', body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('AI needs auth (401 anonymous)', anonAi.status === 401)

  const uz1 = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('AI summary UZ → 200 cached:false with Uzbek payload', uz1.status === 200 && uz1.json.cached === false && uz1.json.payload.summary.startsWith('Bu qismda') && uz1.json.payload.vocab[0].gloss === 'ertalab')
  const uz2 = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('AI summary UZ repeat → cached:true (no second engine call)', uz2.status === 200 && uz2.json.cached === true && aiCalls.length === 1)

  const en1 = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 0, lang: 'en' } })
  ok('AI summary EN → separate cache entry with English payload', en1.status === 200 && en1.json.cached === false && en1.json.payload.summary.startsWith('This section') && en1.json.payload.vocab[0].gloss === 'morning' && aiCalls.length === 2)
  const cacheKeys = world.book_ai_cache.map((c) => `${c.book_id}:${c.section_id}:${c.lang}:${c.kind}`)
  ok('AI cache keys carry lang — UZ and EN never mix', cacheKeys.includes('orig-test:0:uz:summary') && cacheKeys.includes('orig-test:0:en:summary'))

  const cards = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'flashcards', sectionId: 1, lang: 'en' } })
  ok('AI flashcards EN → 5+ Korean cards with English glosses', cards.status === 200 && cards.json.payload.cards.length >= 5 && cards.json.payload.cards[0].gloss.startsWith('word number'))
  const ex = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'exercises', sectionId: 0, lang: 'uz' } })
  ok('AI exercises UZ → 4+ items with 4 options and Uzbek why', ex.status === 200 && ex.json.payload.items.length >= 4 && ex.json.payload.items[0].options.length === 4 && ex.json.payload.items[0].why.includes('Matnda'))

  // Leaked output: EN request answered in Uzbek must be rejected & never cached
  aiMode = 'leak-en'
  const before = world.book_ai_cache.length
  const leak = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'flashcards', sectionId: 0, lang: 'en' } })
  ok('AI output with Uzbek prose for lang=en → 502 ai_bad_output and NOT cached', leak.status === 502 && leak.json.error === 'ai_bad_output' && world.book_ai_cache.length === before)
  aiMode = 'leak-uz'
  const leakUz = await call('/api/books/orig-test/ai', { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 1, lang: 'uz' } })
  ok('AI output with English prose for lang=uz → 502 ai_bad_output and NOT cached', leakUz.status === 502 && leakUz.json.error === 'ai_bad_output')
  aiMode = 'good'
}

/* 3f · BYO-PDF: upload, owner-only access, AI on pasted text, delete */
let pdfId = ''
let pdfBookId = ''
{
  const pdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Type /Page >> endobj\n%%EOF')
  // non-PDF bytes are refused
  const badForm = new FormData()
  badForm.append('file', new File([new TextEncoder().encode('not a pdf at all')], 'fake.pdf', { type: 'application/pdf' }))
  const bad = await call('/api/library/pdfs', { method: 'POST', token: tokenA, rawBody: badForm })
  ok('PDF upload rejects non-PDF bytes (415 not_a_pdf)', bad.status === 415 && bad.json.error === 'not_a_pdf')

  const form = new FormData()
  form.append('file', new File([pdfBytes], 'my-workbook.pdf', { type: 'application/pdf' }))
  form.append('title', 'Mening ish daftarim')
  const up = await call('/api/library/pdfs', { method: 'POST', token: tokenA, rawBody: form })
  ok('POST /api/library/pdfs (userA) → 200 with private pdf meta', up.status === 200 && up.json.pdf.id && up.json.pdf.pageCount === 2)
  pdfId = up.json?.pdf?.id || ''
  pdfBookId = up.json?.pdf?.bookId || ''
  ok('PDF stored under user-pdfs/{userId}/{pdfId}.pdf in R2', env.UPLOADS.map.has(`user-pdfs/userA/${pdfId}.pdf`))
  ok('user_files row created with purpose pdf + 1 GB quota tracking', world.user_files.some((f) => f.user_id === 'userA' && f.purpose === 'pdf' && f.r2_key === `user-pdfs/userA/${pdfId}.pdf`))
  ok('returned bookId is pdf:<userId>:<pdfId>', pdfBookId === `pdf:userA:${pdfId}`)

  const listA = await call('/api/library?lang=uz', { token: tokenA })
  ok('library for userA lists the private pdf', listA.json.pdfs.length === 1 && listA.json.pdfs[0].id === pdfId)
  const listB = await call('/api/library?lang=uz', { token: tokenB })
  ok('library for userB never lists userA’s pdf', listB.json.pdfs.length === 0)

  const fileA = await callRaw(`/api/library/pdfs/${pdfId}/file`, tokenA)
  const fileText = new TextDecoder().decode(fileA.bytes)
  ok('owner can stream the PDF (200 application/pdf, private no-store)', fileA.status === 200 && fileA.headers.get('content-type') === 'application/pdf' && fileA.headers.get('cache-control') === 'private, no-store' && fileText.startsWith('%PDF-'), `${fileA.status} ${fileA.headers.get('content-type')} ${fileA.headers.get('cache-control')} ${fileText.slice(0, 12)}`)
  const fileB = await call(`/api/library/pdfs/${pdfId}/file`, { token: tokenB })
  ok('another account gets 404 on the PDF file (owner-only)', fileB.status === 404)
  const metaB = await call(`/api/library/pdfs/${pdfId}`, { token: tokenB })
  ok('another account gets 404 on PDF metadata', metaB.status === 404)
  const bookB = await call(`/api/books/${encodeURIComponent(pdfBookId)}?lang=uz`, { token: tokenB })
  ok('another account gets 404 on the PDF book detail', bookB.status === 404)
  const anonFile = await call(`/api/library/pdfs/${pdfId}/file`)
  ok('anonymous gets 401 on the PDF file', anonFile.status === 401)

  const bookA0 = await call(`/api/books/${encodeURIComponent(pdfBookId)}?lang=uz`, { token: tokenA })
  ok('owner opens PDF book detail (no extracted text yet → 0 sections, pdf meta present)', bookA0.status === 200 && bookA0.json.isPdf === true && bookA0.json.sections.length === 0 && bookA0.json.pdf.id === pdfId)

  const paste = await call(`/api/library/pdfs/${pdfId}/text`, { method: 'POST', token: tokenA, body: { page: 1, text: '제1과. 안녕하세요. 저는 학생이에요. 만나서 반갑습니다.' } })
  ok('owner can store pasted page text (POST /text)', paste.status === 200 && paste.json.pages[0].text.includes('제1과'))

  const bookA1 = await call(`/api/books/${encodeURIComponent(pdfBookId)}?lang=uz`, { token: tokenA })
  ok('PDF book detail now exposes the page as a section', bookA1.json.sections.length === 1 && bookA1.json.sections[0].content.includes('제1과'))

  const pdfHl = await call(`/api/books/${encodeURIComponent(pdfBookId)}/highlights`, { method: 'POST', token: tokenA, body: { sectionIdx: 0, quote: '저는 학생이에요.', startOffset: 9, endOffset: 18, color: 'sky' } })
  ok('owner can highlight inside a PDF page', pdfHl.status === 200 && pdfHl.json.highlight.id)

  aiCalls = []
  const aiPdf = await call(`/api/books/${encodeURIComponent(pdfBookId)}/ai`, { method: 'POST', token: tokenA, body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('AI works on the owner’s PDF page and caches under pdf:<userId>:<id>', aiPdf.status === 200 && aiPdf.json.payload.summary.includes('Bu qismda') && world.book_ai_cache.some((c) => c.book_id === pdfBookId))
  const aiPdfB = await call(`/api/books/${encodeURIComponent(pdfBookId)}/ai`, { method: 'POST', token: tokenB, body: { kind: 'summary', sectionId: 0, lang: 'uz' } })
  ok('another account cannot run AI on userA’s PDF (404)', aiPdfB.status === 404)

  // second small PDF kept for the account-deletion test
  const form2 = new FormData()
  form2.append('file', new File([pdfBytes], 'second.pdf', { type: 'application/pdf' }))
  const up2 = await call('/api/library/pdfs', { method: 'POST', token: tokenA, rawBody: form2 })
  ok('second PDF upload for userA succeeds', up2.status === 200 && up2.json.pdf.id)

  // delete the first PDF (owner) → R2 + rows gone
  const delB = await call(`/api/library/pdfs/${pdfId}`, { method: 'DELETE', token: tokenB })
  ok('another account cannot delete userA’s PDF (404)', delB.status === 404)
  const delA = await call(`/api/library/pdfs/${pdfId}`, { method: 'DELETE', token: tokenA })
  ok('owner deletes the PDF → 200 and R2 object removed', delA.status === 200 && !env.UPLOADS.map.has(`user-pdfs/userA/${pdfId}.pdf`))
  ok('PDF delete removes its user_files, pdf row, progress/highlights/notes and AI cache', !world.user_files.some((f) => f.r2_key === `user-pdfs/userA/${pdfId}.pdf`) && !world.user_uploaded_pdfs.some((p) => p.id === pdfId) && !world.user_book_highlights.some((h) => h.book_id === pdfBookId) && !world.book_ai_cache.some((c) => c.book_id === pdfBookId))
}

/* 3g · DELETE /api/account wipes reader rows + R2 user-pdfs/ objects */
{
  const badConfirm = await call('/api/account', { method: 'DELETE', token: tokenA, body: { confirm: 'wrong@example.com' } })
  ok('DELETE /api/account requires the account email', badConfirm.status === 400)

  const del = await call('/api/account', { method: 'DELETE', token: tokenA, body: { confirm: 'reader-a@example.com' } })
  ok('DELETE /api/account (userA) → 200 deleted', del.status === 200 && del.json.deleted === true)
  ok('reader rows of userA wiped (progress, highlights, notes, pdfs)',
    !world.user_book_progress.some((p) => p.user_id === 'userA') &&
    !world.user_book_highlights.some((h) => h.user_id === 'userA') &&
    !world.user_book_notes.some((n) => n.user_id === 'userA') &&
    !world.user_uploaded_pdfs.some((p) => p.user_id === 'userA'))
  ok('R2 objects under user-pdfs/userA/ deleted', ![...env.UPLOADS.map.keys()].some((k) => k.startsWith('user-pdfs/userA/')))
  ok('pdf AI cache rows of userA deleted', !world.book_ai_cache.some((c) => c.book_id.startsWith('pdf:userA:')))
  ok('userB data untouched by userA deletion', world.books.length === 5 && world.users.some((u) => u.id === 'userB'))
}

/* ── 4 · UI source contracts ───────────────────────────────────────────────── */

console.log('\n4. UI contracts — Mashq entry, Bugun Continue Reading, Reader features')
{
  const mashq = read('src/screens/Mashq.tsx')
  ok('Mashq has a Kutubxona row right after O’qish in all 3 track orders',
    mashq.includes("title: pick('Kutubxona', 'Library')") &&
    mashq.includes("general: ['boshlash', 'sozlar', 'grammatika', 'oqish', 'kutubxona', 'gapirish', 'suhbat', 'xatolar']") &&
    mashq.includes("topik: ['sozlar', 'grammatika', 'oqish', 'kutubxona', 'xatolar']") &&
    mashq.includes("kiip: ['sozlar', 'grammatika', 'oqish', 'kutubxona', 'gapirish', 'suhbat', 'xatolar']"))

  const bugun = read('src/screens/Bugun.tsx')
  const crc = read('src/components/reader/ContinueReadingCard.tsx')
  ok('Bugun mounts ContinueReadingCard (hidden until a book is started)', bugun.includes('<ContinueReadingCard open={open} />') && crc.includes('if (!last) return null') && crc.includes('data-testid="continue-reading-card"'))

  const app = read('src/App.tsx')
  ok('App wires the kutubxona + kitob overlays', app.includes("overlay === 'kutubxona'") && app.includes("overlay === 'kitob'") && app.includes('<Library') && app.includes('<BookReader'))

  const lib = read('src/screens/Library.tsx')
  const cover = read('src/components/reader/BookCover.tsx')
  ok('Library: filter chips All / L0–L1 / L2–L3 / L4–L5 / My PDFs', ['all', 'l0', 'l2', 'l4', 'pdfs'].every((k) => lib.includes(`key: '${k}'`)) && lib.includes("data-testid={`library-filter-${f.key}`}"))
  ok('Library: editorial shelf covers with level footer, licence label, progress bar, Continue Reading hero, link rows, upload tile',
    lib.includes('data-testid={`shelf-card-${b.id}`}') && lib.includes('<BookCover book={b} lang={lang} pct={pct} />') && cover.includes('coverLevel(book)') && cover.includes('`L${book.level ?? 1}`') && cover.includes('licenseLabel(book.license_code)') && lib.includes('library-continue-card') && lib.includes('data-testid="library-links"') && lib.includes('data-testid="pdf-upload-tile"') && lib.includes('accept="application/pdf,.pdf"'))
  ok('Library: every visible string is localised through pick() (no raw UZ in EN)', lib.includes("const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)") && !lib.includes('Sparkles'))
  ok('Library: uses pickLang / localized title from server (never renders book.title_uz)', !lib.includes('book.title_uz') && !lib.includes('b.title_uz') && !lib.includes('description_uz') && lib.includes('pickLang(lang, localLast.title_ko, localLast.title_uz, localLast.title_en)'))

  const reader = read('src/screens/BookReader.tsx')
  ok('Reader: White / Sepia / Night paper switcher + Serif/Sans font + A−/A+ font size + line spacing + Pages/Scroll mode',
    reader.includes("paperBtn('day'") && reader.includes("paperBtn('sepia'") && reader.includes("paperBtn('night'") && reader.includes('data-testid="font-down"') && reader.includes('data-testid="font-up"') &&
    reader.includes('data-testid="font-serif"') && reader.includes('data-testid="font-sans"') && reader.includes('data-testid={`lh-${k}`}') && reader.includes("['relaxed', pick('Keng', 'Relaxed')]") &&
    reader.includes('data-testid="mode-pages"') && reader.includes('data-testid="mode-scroll"'))
  ok('Reader: auto-hiding top bar + thin progress line', reader.includes('reader-topbar') && reader.includes('translate-y-full') && reader.includes('reader-progress-bar'))
  ok('Reader: tap-to-gloss word sheet with TTS + Add to SRS', reader.includes('data-testid="word-sheet"') && reader.includes('playKo(word.ko)') && reader.includes('data-testid="word-add-srs"') && reader.includes('actions.addCustomWord'))
  ok('Reader: 4-colour highlight toolbar + inline notes + copy/listen', ['sage', 'gold', 'rose', 'sky'].every((c) => read('src/lib/readerLang.ts').includes(`key: '${c}'`)) && reader.includes('data-testid="selection-toolbar"') && reader.includes('testId="note-compose-sheet"') && reader.includes('testId="highlight-sheet"') && reader.includes('sel-listen-btn') && reader.includes('sel-copy-btn'))
  ok('Reader: ToC / Highlights / Notes / Appearance drawer + licence panel', reader.includes('drawer-tab-${k}') && ['[\'toc\'', '[\'highlights\'', '[\'notes\'', '[\'appearance\'', '[\'info\''].every((k) => reader.includes(k)) && reader.includes('data-testid="licence-panel"'))
  ok('Reader: 1-tap AI Study Bar (summary, flashcards, exercises) gated by licence', reader.includes('data-testid="reader-ai-bar"') && reader.includes('data-testid={`ai-btn-${kind}`}') && reader.includes('kind="summary"') && reader.includes('kind="flashcards"') && reader.includes('kind="exercises"') && reader.includes('const canAi = Boolean(') && reader.includes('data-testid="reader-licence-caption"'))
  ok('Reader: flashcards add to Iqra SRS deck and point to review', reader.includes('actions.addCustomWord') && reader.includes('data-testid="ai-cards-add"') && reader.includes('onOpenSozlar'))
  ok('Reader: no forbidden Sparkles icon; strict pick() chrome', !reader.includes('Sparkles') && reader.includes("const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)"))
  ok('Reader: desktop 3-column layout (ToC rail · reading column · study rail)', reader.includes('lg:grid-cols-[240px_minmax(0,680px)_280px]') && reader.includes('data-testid="reader-left-rail"') && reader.includes('data-testid="reader-right-rail"'))
  ok('Reader: Kindle-style paginated Pages mode (default) + Scroll toggle + page footer + edge/swipe turn',
    reader.includes("?? 'pages'") && reader.includes('data-testid="reader-pages"') && reader.includes('data-testid="page-footer"') && reader.includes('data-testid="page-indicator"') &&
    reader.includes('data-testid="page-edge-prev"') && reader.includes('data-testid="page-edge-next"') && reader.includes('data-testid="page-prev"') && reader.includes('data-testid="page-next"') &&
    reader.includes('columnWidth: metrics.w') && reader.includes('columnFill: \'auto\'') && reader.includes('onPageTouchStart') && reader.includes('onPageTouchEnd') &&
    reader.includes('Sahifa ${bookPage} / ${estTotalPages}') && reader.includes('daqiqa qoldi') && reader.includes("'reader-scroll'") && reader.includes('data-testid="reader-pager"'))
  ok('Reader: Aa appearance popover (visible on phone) with Kindle controls', reader.includes('data-testid="aa-popover"') && reader.includes('reader-appearance-btn') && !reader.includes('hidden h-11 w-11 shrink-0 place-items-center rounded-full text-[15px] font-bold active:bg-black/5 sm:grid'))

  const store = read('src/lib/store.ts')
  ok('Store: reader prefs (theme, fontScale, mode, font, lineSpacing, last book) + actions',
    store.includes('setReaderTheme') && store.includes('setReaderFont') && store.includes('setReaderMode') && store.includes('setReaderFace') && store.includes('setReaderLine') && store.includes('setReaderLast') &&
    store.includes("reader: { theme: 'day', fontScale: 2, mode: 'pages', font: 'serif', lineSpacing: 'normal', last: null }"))
  const plans = read('src/lib/plans.ts')
  ok('Plans: kutubxona + kitob routes with resume labels', plans.includes("| 'kutubxona'") && plans.includes("| 'kitob'") && plans.includes('kutubxona: {') && plans.includes('kitob: {'))
  ok('No personal data in UI files', [lib, reader, crc, cover].every((f) => !/Akhliyor|abdulhamidov|a2023690634/i.test(f)))
}

console.log(failures === 0 ? '\n✅ v21 reader checks passed' : `\n❌ v21 reader checks: ${failures} failure(s)`)
process.exit(failures === 0 ? 0 : 1)
