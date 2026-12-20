/**
 * Iqra Reader — Legal Book Library & AI Study Reader API (v21)
 *
 *   GET    /api/library?lang=uz|en              catalog strictly filtered + localized for `lang`
 *   POST   /api/library/pdfs                    upload a private BYO-PDF (owner only, 1 GB vault)
 *   GET    /api/library/pdfs/:id                PDF metadata + extracted page text (owner only)
 *   GET    /api/library/pdfs/:id/file           stream the private PDF (owner only)
 *   POST   /api/library/pdfs/:id/ocr            Upstage Document Parse over the PDF
 *   POST   /api/library/pdfs/:id/text           store text the learner pasted / extracted locally
 *   DELETE /api/library/pdfs/:id                remove PDF + reader rows + R2 object
 *   GET    /api/books/:id                       book metadata, sections, user progress/highlights/notes
 *   POST   /api/books/:id/progress              upsert reading progress
 *   POST   /api/books/:id/highlights            create a highlight
 *   DELETE /api/books/:id/highlights/:hid       delete a highlight
 *   POST   /api/books/:id/notes                 create a note / summary / bookmark
 *   DELETE /api/books/:id/notes/:nid            delete a note
 *   POST   /api/books/:id/ai                    summary | flashcards | exercises (cached per lang)
 *
 * Licence law (blueprint §4.8 / §8.4):
 *   - Link-only and non-derivative books (`derivatives_allowed = 0` or `ai_allowed = 0`) get
 *     `403 { error: 'licence', reason: 'licence' }` from the AI endpoint and carry no section text.
 *   - Every response is localized for ONE interface language; the other language's prose is never
 *     included (no Uzbek strings in `lang=en`, no English prose in `lang=uz`).
 *   - BYO-PDFs are owner-only on every read (`user_id = session user`), stored in R2 under
 *     `user-pdfs/{userId}/{pdfId}.pdf`, and counted in the learner's 1 GB `user_files` quota.
 */
import { type Env, FILE_QUOTA_BYTES, newId, str, strList } from './lib'
import { sessionUser, type SessionUser } from './auth'
import { cors, fail, readJson, reply, SECURITY_HEADERS } from './http'
import { chatJson } from './ai'
import { creditsExhaustedBody, spendAiTurn } from './v7'
import { parseDocuments, upstageConfigured } from './upstage'
import { DAY_MS, rateLimit } from './rate'

export const MAX_PDF_BYTES = 25 * 1024 * 1024
export const READER_AI_TTL_MS = 30 * 24 * 60 * 60 * 1000

export type ReaderLang = 'uz' | 'en'
export type ReaderAiKind = 'summary' | 'flashcards' | 'exercises'

const BOOK_COLS = `id, slug, kind, tier, access_mode, source, source_url, source_id, title_ko, title_uz, title_en,
  author, description_uz, description_en, license_code, license_url, attribution, license_evidence, verified_at,
  host_allowed, derivatives_allowed, translate_allowed, ai_allowed, level, track, lang_mode, lang_scope,
  word_count, minutes, section_count, cover_hue, content_key, external_url, requires_login, glossary_json,
  questions_json, status, sort_order, created_at, updated_at`

const langOf = (raw: string | null): ReaderLang => (String(raw || '').toLowerCase() === 'en' ? 'en' : 'uz')

/* ── strict UZ / EN language helpers (exported for tests) ─────────────────── */

const HANGUL = /[가-힣]/
const CJK_OTHER = /[\u3040-\u30ff\u4e00-\u9fff]/
const UZ_DIACRITIC = /[ʻʼ]/
const UZ_PAIR = /\b(o|g)['‘ʻʼ]/i
const UZ_STRONG = /(uchun|kerak|kerakmi|bilan|emas|mumkin|yo['‘’ʻʼ]q|bo['‘’ʻʼ]ladi|qilish|yoki)\b/i
const UZ_WEAK = /\b(va|ham|juda|yana|deb|ekan|lekin|ammo|shu|men|sen|biz|siz|ular|bir|katta|kichik)(?!['‘’ʻʼ])\b/gi
const EN_STRONG = /\b(the|and|of|to|is|are|was|were|you|your|this|that|these|those|with|for|from|which|what|how|they|their|there|have|has|had|would|should|cannot)(?!['‘’ʻʼ])\b/gi

/** True when `text` is acceptable prose in `lang` (never the other UI language). */
export function proseOk(raw: string, lang: ReaderLang): boolean {
  const t = String(raw || '').trim()
  if (!t) return false
  if (!/[A-Za-z]/.test(t)) return false
  if (lang === 'en') {
    if (UZ_DIACRITIC.test(t) || UZ_PAIR.test(t)) return false
    if (UZ_STRONG.test(t)) return false
    const weak = t.match(UZ_WEAK) || []
    return weak.length < 2
  }
  // Uzbek mode: no English prose. Korean example words are stripped before this check by callers.
  const strong = t.match(EN_STRONG) || []
  if (strong.length >= 1) return false
  const weak = t.match(/\b(it|its|be|been|can|will|or|but|not|as|by|on|at|in)(?!['‘’ʻʼ])\b/gi) || []
  return weak.length < 2
}

/** True when a Korean field is Hangul (no Chinese characters or Japanese kana). */
function hangulField(v: unknown, max: number): string {
  const t = str(v, max).replace(/\s+/g, ' ').trim()
  if (!t || !HANGUL.test(t) || CJK_OTHER.test(t)) return ''
  return t
}

const cleanText = (v: unknown, max: number) => str(v, max).replace(/\s+/g, ' ').trim()

/**
 * Validate + normalise the model's JSON for one study kind. Returns null on any schema or language
 * failure so the caller can retry and never cache a bad or cross-language answer.
 */
export function normaliseReaderAi(kind: ReaderAiKind, lang: ReaderLang, raw: any): any | null {
  if (!raw || typeof raw !== 'object') return null
  if (kind === 'summary') {
    const summary = cleanText(raw.summary, 1200)
    const key_points = strList(raw.key_points, 5, 260).map((p) => cleanText(p, 260)).filter(Boolean)
    const vocab = (Array.isArray(raw.vocab) ? raw.vocab : [])
      .map((v: any) => ({
        ko: hangulField(v?.ko, 40),
        gloss: cleanText(v?.gloss ?? v?.meaning, 160),
        example_ko: hangulField(v?.example_ko, 260),
      }))
      .filter((v: any) => v.ko && v.gloss)
      .slice(0, 6)
    if (!summary || key_points.length < 2 || vocab.length < 4) return null
    if (![...key_points, ...vocab.map((v: any) => v.gloss)].every((t) => proseOk(t, lang))) return null
    if (!proseOk(summary, lang)) return null
    return { summary, key_points: key_points.slice(0, 3), vocab: vocab.slice(0, 5) }
  }
  if (kind === 'flashcards') {
    const cards = (Array.isArray(raw.cards) ? raw.cards : [])
      .map((c: any) => ({
        ko: hangulField(c?.ko, 60),
        gloss: cleanText(c?.gloss ?? c?.meaning, 160),
        example_ko: hangulField(c?.example_ko, 260),
        example_gloss: cleanText(c?.example_gloss ?? c?.example_meaning, 260),
      }))
      .filter((c: any) => c.ko && c.gloss)
      .slice(0, 8)
    // distinct Korean fronts
    const seen = new Set<string>()
    const unique = cards.filter((c: any) => (seen.has(c.ko) ? false : (seen.add(c.ko), true)))
    if (unique.length < 5) return null
    if (!unique.every((c: any) => proseOk(c.gloss, lang) && (!c.example_gloss || proseOk(c.example_gloss, lang)))) return null
    return { cards: unique }
  }
  if (kind === 'exercises') {
    const types = new Set(['comprehension', 'vocab', 'grammar'])
    const items = (Array.isArray(raw.items) ? raw.items : [])
      .map((it: any) => {
        const options = strList(it?.options, 4, 220).map((o) => cleanText(o, 220))
        const answer = Number(it?.answer)
        return {
          type: types.has(String(it?.type)) ? String(it.type) : 'comprehension',
          q_ko: hangulField(it?.q_ko, 260),
          q: cleanText(it?.q, 300),
          options,
          answer: Number.isInteger(answer) ? answer : -1,
          why: cleanText(it?.why, 300),
        }
      })
      .filter((it: any) => it.q && it.options.length === 4 && new Set(it.options).size === 4 && it.answer >= 0 && it.answer <= 3 && it.why)
      .slice(0, 6)
    if (items.length < 4) return null
    for (const it of items) {
      const prose = [it.q, it.why, ...it.options]
      if (!prose.every((t) => proseOk(t, lang))) return null
    }
    return { items: items.slice(0, 5) }
  }
  return null
}

/* ── localization — one interface language only ──────────────────────────── */

export function pickLang(lang: ReaderLang, ko: string, uz: string, en: string): string {
  // Content prose falls back to Korean (the target language), never to the other UI language.
  return lang === 'en' ? en || ko : uz || ko
}

export function localizeBook(row: any, lang: ReaderLang) {
  const title = lang === 'en' ? row.title_en || row.title_ko : row.title_uz || row.title_ko
  const description = lang === 'en' ? row.description_en || '' : row.description_uz || ''
  return {
    id: String(row.id),
    slug: String(row.slug),
    kind: String(row.kind || 'book'),
    tier: String(row.tier || 'A'),
    access_mode: String(row.access_mode || 'reader') as 'reader' | 'link' | 'pdf',
    source: String(row.source || 'iqra'),
    source_url: String(row.source_url || ''),
    external_url: String(row.external_url || ''),
    requires_login: Number(row.requires_login ?? 0) === 1,
    title_ko: String(row.title_ko || ''),
    title,
    author: String(row.author || ''),
    description,
    license_code: String(row.license_code || 'IQRA'),
    license_url: String(row.license_url || ''),
    attribution: String(row.attribution || ''),
    license_evidence: String(row.license_evidence || ''),
    verified_at: String(row.verified_at || ''),
    host_allowed: Number(row.host_allowed ?? 1) === 1,
    derivatives_allowed: Number(row.derivatives_allowed ?? 1) === 1,
    translate_allowed: Number(row.translate_allowed ?? 1) === 1,
    ai_allowed: Number(row.ai_allowed ?? 1) === 1,
    level: Number(row.level ?? 1),
    track: String(row.track || 'general'),
    lang_mode: String(row.lang_mode || 'ko-uz'),
    word_count: Number(row.word_count ?? 0),
    minutes: Number(row.minutes ?? 0),
    section_count: Number(row.section_count ?? 0),
    cover_hue: Number(row.cover_hue ?? 165),
  }
}

export function localizeGlossary(json: string, lang: ReaderLang): { ko: string; gloss: string; ro: string }[] {
  try {
    const arr = JSON.parse(json || '[]')
    if (!Array.isArray(arr)) return []
    return arr
      .map((g: any) => ({
        ko: String(g?.ko || '').trim(),
        gloss: String((lang === 'en' ? g?.en : g?.uz) || '').trim(),
        ro: String(g?.ro || '').trim(),
      }))
      .filter((g) => g.ko && g.gloss)
      .slice(0, 60)
  } catch {
    return []
  }
}

export function localizeQuestions(json: string, lang: ReaderLang) {
  try {
    const arr = JSON.parse(json || '[]')
    if (!Array.isArray(arr)) return []
    return arr
      .map((q: any) => {
        const options = (lang === 'en' ? q?.options_en : q?.options_uz)
        const opts = Array.isArray(options) ? options.map((o: any) => String(o || '').trim()) : []
        const answer = Number(q?.answer)
        if (!q?.q_ko || opts.length !== 4 || !Number.isInteger(answer) || answer < 0 || answer > 3) return null
        return {
          q_ko: String(q.q_ko),
          q: String((lang === 'en' ? q?.q_en : q?.q_uz) || ''),
          options: opts,
          answer,
          why: String((lang === 'en' ? q?.why_en : q?.why_uz) || ''),
        }
      })
      .filter(Boolean)
  } catch {
    return []
  }
}

const scopeAllows = (row: any, lang: ReaderLang): boolean => {
  const scope = String(row?.lang_scope || 'both')
  return scope === 'both' || scope === lang
}

/* ── book lookup shared by reader endpoints ───────────────────────────────── */

interface ResolvedBook {
  row: any
  pdf: any | null
  isPdf: boolean
}

async function loadBookRow(env: Env, idOrSlug: string): Promise<any | null> {
  return await env.DB.prepare(`SELECT ${BOOK_COLS} FROM books WHERE (id = ?1 OR slug = ?1) AND status = 'published'`)
    .bind(idOrSlug)
    .first()
    .catch(() => null)
}

async function resolveBook(env: Env, user: SessionUser | null, idOrSlug: string): Promise<ResolvedBook | null> {
  if (idOrSlug.startsWith('pdf:')) {
    const parts = idOrSlug.split(':')
    const ownerId = parts[1] || ''
    const pdfId = parts[2] || ''
    if (!user || user.id !== ownerId) return null
    const pdf = await env.DB.prepare(
      'SELECT id, user_id, file_id, title, author, size_bytes, page_count, r2_key, ocr_status, ocr_json, created_at FROM user_uploaded_pdfs WHERE id = ?1 AND user_id = ?2',
    )
      .bind(pdfId, user.id)
      .first()
      .catch(() => null)
    if (!pdf) return null
    const now = Number(pdf.created_at || 0)
    const title = String(pdf.title || 'PDF')
    const row = {
      id: `pdf:${user.id}:${pdfId}`,
      slug: `pdf:${user.id}:${pdfId}`,
      kind: 'pdf',
      tier: 'D',
      access_mode: 'pdf',
      source: 'user',
      source_url: '',
      source_id: pdfId,
      title_ko: title,
      title_uz: title,
      title_en: title,
      author: String(pdf.author || ''),
      description_uz: '',
      description_en: '',
      license_code: 'BYO-PDF',
      license_url: '',
      attribution: '',
      license_evidence: '',
      verified_at: '',
      host_allowed: 1,
      derivatives_allowed: 1,
      translate_allowed: 1,
      ai_allowed: 1,
      level: 1,
      track: 'general',
      lang_mode: 'ko-only',
      lang_scope: 'both',
      word_count: 0,
      minutes: 0,
      section_count: 0,
      cover_hue: 210,
      content_key: String(pdf.r2_key || ''),
      external_url: '',
      requires_login: 0,
      glossary_json: '[]',
      questions_json: '[]',
      status: 'published',
      sort_order: 0,
      created_at: now,
      updated_at: now,
    }
    return { row, pdf, isPdf: true }
  }
  const row = await loadBookRow(env, idOrSlug)
  if (!row) return null
  return { row, pdf: null, isPdf: false }
}

async function progressOf(env: Env, userId: string | null, bookId: string): Promise<any | null> {
  if (!userId) return null
  const p = await env.DB.prepare(
    'SELECT section_index, char_offset, percent, finished, minutes, last_read_at FROM user_book_progress WHERE user_id = ?1 AND book_id = ?2',
  )
    .bind(userId, bookId)
    .first()
    .catch(() => null)
  if (!p) return null
  return {
    sectionIndex: Number(p.section_index ?? 0),
    charOffset: Number(p.char_offset ?? 0),
    percent: Math.max(0, Math.min(1, Number(p.percent ?? 0))),
    finished: Number(p.finished ?? 0) === 1,
    minutes: Number(p.minutes ?? 0),
    lastReadAt: Number(p.last_read_at ?? 0),
  }
}

function progressOut(p: any) {
  return {
    bookId: String(p.book_id),
    sectionIndex: Number(p.section_index ?? 0),
    charOffset: Number(p.char_offset ?? 0),
    percent: Math.max(0, Math.min(1, Number(p.percent ?? 0))),
    finished: Number(p.finished ?? 0) === 1,
    minutes: Number(p.minutes ?? 0),
    lastReadAt: Number(p.last_read_at ?? 0),
  }
}

function pdfOut(p: any) {
  return {
    id: String(p.id),
    bookId: `pdf:${p.user_id}:${p.id}`,
    title: String(p.title || 'PDF'),
    author: String(p.author || ''),
    sizeBytes: Number(p.size_bytes ?? 0),
    pageCount: Number(p.page_count ?? 0),
    ocrStatus: String(p.ocr_status || 'none'),
    createdAt: Number(p.created_at ?? 0),
  }
}

/* ── GET /api/library ─────────────────────────────────────────────────────── */

async function listLibrary(request: Request, env: Env, url: URL): Promise<Response> {
  const lang = langOf(url.searchParams.get('lang'))
  const user = await sessionUser(request, env).catch(() => null)

  const rows = await env.DB.prepare(
    `SELECT ${BOOK_COLS} FROM books WHERE status = 'published' AND (lang_scope = 'both' OR lang_scope = ?1)
     ORDER BY level ASC, sort_order ASC, title_ko ASC LIMIT 300`,
  )
    .bind(lang)
    .all()
  const books: ReturnType<typeof localizeBook>[] = (rows?.results ?? []).map((r: any) => localizeBook(r, lang))

  const progress: ReturnType<typeof progressOut>[] = []
  let pdfs: ReturnType<typeof pdfOut>[] = []
  if (user) {
    const pr = await env.DB.prepare(
      'SELECT book_id, section_index, char_offset, percent, finished, minutes, last_read_at FROM user_book_progress WHERE user_id = ?1 ORDER BY last_read_at DESC LIMIT 100',
    )
      .bind(user.id)
      .all()
      .catch(() => ({ results: [] }))
    for (const p of pr?.results ?? []) progress.push(progressOut(p))

    const pdfRows = await env.DB.prepare(
      'SELECT id, user_id, title, author, size_bytes, page_count, ocr_status, created_at FROM user_uploaded_pdfs WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100',
    )
      .bind(user.id)
      .all()
      .catch(() => ({ results: [] }))
    pdfs = (pdfRows?.results ?? []).map((p: any) => pdfOut({ ...p, user_id: user.id }))
  }

  // Continue reading: most recent unfinished (or finished) book that still exists for this lang.
  let continueReading: any = null
  const byId = new Map<string, any>(books.map((b: any) => [b.id, b]))
  for (const p of progress) {
    if (p.bookId.startsWith('pdf:')) {
      const pdf = pdfs.find((x) => x.bookId === p.bookId)
      if (pdf) {
        continueReading = {
          ref: p.bookId,
          id: p.bookId,
          title_ko: pdf.title,
          title: pdf.title,
          author: pdf.author,
          sectionIndex: p.sectionIndex,
          sectionCount: Math.max(1, pdf.pageCount || 1),
          percent: p.percent,
          kind: 'pdf',
        }
        break
      }
    }
    const b = byId.get(p.bookId)
    if (b && b.access_mode === 'reader') {
      continueReading = {
        ref: b.id,
        id: b.id,
        slug: b.slug,
        title_ko: b.title_ko,
        title: b.title,
        author: b.author,
        level: b.level,
        sectionIndex: p.sectionIndex,
        sectionCount: Math.max(1, b.section_count || 1),
        percent: p.percent,
        kind: 'book',
        cover_hue: b.cover_hue,
      }
      break
    }
  }

  return reply(
    {
      ok: true,
      lang,
      books,
      progress,
      pdfs,
      continueReading,
      counts: {
        books: books.length,
        hosted: books.filter((b: any) => b.access_mode === 'reader').length,
        link: books.filter((b: any) => b.access_mode === 'link').length,
        sections: books.reduce((n: number, b: any) => n + b.section_count, 0),
      },
    },
    200,
    request,
  )
}

/* ── BYO-PDF (Tier D, private) ────────────────────────────────────────────── */

function bytesToBase64(bytes: Uint8Array): string {
  let out = ''
  const step = 0x8000
  for (let i = 0; i < bytes.length; i += step) {
    out += String.fromCharCode(...bytes.subarray(i, i + step))
  }
  return btoa(out)
}

/** Split extracted text into readable page-sized chunks (form-feeds first, then paragraphs). */
export function chunkPages(text: string): { page: number; text: string }[] {
  const clean = String(text || '').replace(/\r\n?/g, '\n').trim()
  if (!clean) return []
  const ff = clean.split(/\f/).map((s) => s.trim()).filter(Boolean)
  if (ff.length > 1) return ff.map((t, i) => ({ page: i + 1, text: t }))
  if (clean.length <= 2600) return [{ page: 1, text: clean }]
  const paras = clean.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)
  const pages: { page: number; text: string }[] = []
  let buf = ''
  for (const p of paras) {
    if (buf && buf.length + p.length + 2 > 2400) {
      pages.push({ page: pages.length + 1, text: buf })
      buf = ''
    }
    buf = buf ? `${buf}\n\n${p}` : p
  }
  if (buf) pages.push({ page: pages.length + 1, text: buf })
  return pages
}

function countPdfPages(bytes: Uint8Array): number {
  try {
    let head = ''
    const limit = Math.min(bytes.length, 2_000_000)
    for (let i = 0; i < limit; i += 0x8000) head += String.fromCharCode(...bytes.subarray(i, Math.min(limit, i + 0x8000)))
    const m = head.match(/\/Type\s*\/Page\b/g)
    return Math.max(1, m ? m.length : 1)
  } catch {
    return 1
  }
}

async function usedBytesOf(env: Env, userId: string): Promise<number> {
  const row = await env.DB.prepare('SELECT COALESCE(SUM(size_bytes), 0) AS used FROM user_files WHERE user_id = ?1')
    .bind(userId)
    .first()
    .catch(() => null)
  return Number(row?.used ?? 0)
}

async function pdfOwned(env: Env, userId: string, pdfId: string): Promise<any | null> {
  return await env.DB.prepare(
    'SELECT id, user_id, file_id, title, author, size_bytes, page_count, r2_key, ocr_status, ocr_json, created_at FROM user_uploaded_pdfs WHERE id = ?1 AND user_id = ?2',
  )
    .bind(pdfId, userId)
    .first()
    .catch(() => null)
}

async function uploadPdf(request: Request, env: Env, user: SessionUser): Promise<Response> {
  if (!env.UPLOADS) return fail(503, 'storage_not_configured', 'Cloud storage is not configured on this server.', request)
  const type = request.headers.get('content-type') || ''
  if (!type.includes('multipart/form-data')) return fail(415, 'bad_content_type', 'Send the PDF as multipart/form-data.', request)
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return fail(400, 'bad_form', 'The upload could not be read.', request)
  }
  const file = form.get('file')
  if (!file || typeof file === 'string') return fail(400, 'no_file', 'Attach a PDF file.', request)
  const blob = file as File
  if (blob.size <= 0) return fail(400, 'empty_file', 'That file is empty.', request)
  if (blob.size > MAX_PDF_BYTES) {
    return fail(413, 'file_too_large', `A PDF must be ${Math.round(MAX_PDF_BYTES / 1024 / 1024)} MB or smaller.`, request)
  }
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const magic = String.fromCharCode(...bytes.subarray(0, 5))
  if (magic !== '%PDF-') {
    return fail(415, 'not_a_pdf', 'Only PDF files are accepted here.', request)
  }
  const used = await usedBytesOf(env, user.id)
  if (used + blob.size > FILE_QUOTA_BYTES) {
    return reply(
      { ok: false, error: 'quota_exceeded', message: 'Your 1 GB vault is full — delete a file first.', usedBytes: used, quotaBytes: FILE_QUOTA_BYTES },
      413,
      request,
    )
  }
  const pdfId = newId()
  const fileId = newId()
  const rawName = safePdfName(str(form.get('name') as string, 160) || blob.name || 'book.pdf')
  const title = safePdfName(str(form.get('title') as string, 140) || rawName.replace(/\.pdf$/i, ''))
  const author = str(form.get('author') as string, 120)
  const r2Key = `user-pdfs/${user.id}/${pdfId}.pdf`
  const pageCount = countPdfPages(bytes)
  const now = Date.now()
  await env.UPLOADS.put(r2Key, bytes, { httpMetadata: { contentType: 'application/pdf' } })
  try {
    await env.DB.prepare(
      'INSERT INTO user_files (id, user_id, name, mime, size_bytes, r2_key, purpose, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)',
    )
      .bind(fileId, user.id, rawName, 'application/pdf', blob.size, r2Key, 'pdf', now)
      .run()
    await env.DB.prepare(
      `INSERT INTO user_uploaded_pdfs (id, user_id, file_id, title, author, size_bytes, page_count, r2_key, ocr_status, ocr_json, created_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'none','',?9)`,
    )
      .bind(pdfId, user.id, fileId, title, author, blob.size, pageCount, r2Key, now)
      .run()
  } catch (error) {
    await env.UPLOADS.delete(r2Key).catch(() => undefined)
    throw error
  }
  return reply(
    {
      ok: true,
      pdf: {
        id: pdfId,
        bookId: `pdf:${user.id}:${pdfId}`,
        title,
        author,
        sizeBytes: blob.size,
        pageCount,
        ocrStatus: 'none',
        createdAt: now,
      },
      usedBytes: used + blob.size,
      quotaBytes: FILE_QUOTA_BYTES,
    },
    200,
    request,
  )
}

function safePdfName(raw: string): string {
  return (raw || 'book.pdf')
    .replace(/[\u0000-\u001f"\\/:*?<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140) || 'book.pdf'
}

async function deletePdf(env: Env, user: SessionUser, pdf: any): Promise<void> {
  const pdfId = String(pdf.id)
  const bookId = `pdf:${user.id}:${pdfId}`
  if (env.UPLOADS) await env.UPLOADS.delete(String(pdf.r2_key)).catch(() => undefined)
  const run = (sql: string, ...binds: unknown[]) => env.DB.prepare(sql).bind(...binds).run().catch(() => undefined)
  await run('DELETE FROM user_files WHERE id = ?1 AND user_id = ?2', pdf.file_id, user.id)
  await run('DELETE FROM user_uploaded_pdfs WHERE id = ?1 AND user_id = ?2', pdfId, user.id)
  await run('DELETE FROM user_book_progress WHERE user_id = ?1 AND book_id = ?2', user.id, bookId)
  await run('DELETE FROM user_book_highlights WHERE user_id = ?1 AND book_id = ?2', user.id, bookId)
  await run('DELETE FROM user_book_notes WHERE user_id = ?1 AND book_id = ?2', user.id, bookId)
  await run('DELETE FROM book_ai_cache WHERE book_id = ?1', bookId)
}

async function apiLibraryPdfs(request: Request, env: Env, segs: string[], rawPath: string): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Sign in to use your private PDF library.', request)

  if (segs.length === 0 && request.method === 'POST') return await uploadPdf(request, env, user)
  if (segs.length === 0 && request.method === 'GET') {
    const rows = await env.DB.prepare(
      'SELECT id, user_id, title, author, size_bytes, page_count, ocr_status, created_at FROM user_uploaded_pdfs WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100',
    )
      .bind(user.id)
      .all()
    return reply(
      { ok: true, pdfs: (rows?.results ?? []).map((p: any) => pdfOut({ ...p, user_id: user.id })), usedBytes: await usedBytesOf(env, user.id), quotaBytes: FILE_QUOTA_BYTES },
      200,
      request,
    )
  }
  const pdfId = decodeURIComponent(segs[0] || '')
  const pdf = await pdfOwned(env, user.id, pdfId)
  // 404 for another account's PDF: never reveal that it exists.
  if (!pdf) return fail(404, 'pdf_not_found', 'That PDF is not in your library.', request)
  const action = segs[1] || ''

  if (!action && request.method === 'GET') {
    let pages: { page: number; text: string }[] = []
    try {
      const parsed = JSON.parse(String(pdf.ocr_json || '[]'))
      if (Array.isArray(parsed)) pages = parsed
    } catch {
      pages = []
    }
    return reply(
      {
        ok: true,
        pdf: { ...pdfOut(pdf), pages },
      },
      200,
      request,
    )
  }

  if (!action && request.method === 'DELETE') {
    if (!env.UPLOADS) {
      // Still remove the metadata even if storage is not bound.
    }
    await deletePdf(env, user, pdf)
    return reply(
      { ok: true, deleted: pdfId, usedBytes: await usedBytesOf(env, user.id), quotaBytes: FILE_QUOTA_BYTES },
      200,
      request,
    )
  }

  if (action === 'file' && request.method === 'GET') {
    if (!env.UPLOADS) return fail(503, 'storage_not_configured', 'Cloud storage is not configured on this server.', request)
    const object = await env.UPLOADS.get(String(pdf.r2_key))
    if (!object) return fail(404, 'file_missing', 'The PDF is no longer stored.', request)
    const name = encodeURIComponent(String(pdf.title || 'book') + '.pdf')
    return new Response(object.body, {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        'content-type': 'application/pdf',
        'content-length': String(pdf.size_bytes || 0),
        'content-disposition': `inline; filename*=UTF-8''${name}`,
        'cache-control': 'private, no-store',
        ...cors(request.headers.get('Origin')),
      },
    })
  }

  if (action === 'ocr' && request.method === 'POST') {
    if (!env.UPLOADS) return fail(503, 'storage_not_configured', 'Cloud storage is not configured on this server.', request)
    if (!upstageConfigured(env)) return fail(503, 'ocr_unavailable', 'OCR is not configured on this server.', request)
    /* Upstage Document Parse reads the whole PDF, so each run is capped per account. */
    const ocrGate = await rateLimit(env, `ocr:u:${user.id}`, 8, 10 * 60_000)
    if (!ocrGate.allowed) {
      return reply(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterMs: ocrGate.retryAfterMs,
          message: 'OCR juda ko‘p marta so‘raldi. Birozdan keyin qayta urinib ko‘ring.',
        },
        429,
        request,
        { 'Retry-After': String(Math.max(1, Math.ceil(ocrGate.retryAfterMs / 1000))) },
      )
    }
    const ocrDay = await rateLimit(env, `ocr:uday:${user.id}`, 30, DAY_MS)
    if (!ocrDay.allowed) {
      return reply(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterMs: ocrDay.retryAfterMs,
          message: 'Bugungi OCR limiti tugadi. Ertaga qayta urinib ko‘ring.',
        },
        429,
        request,
        { 'Retry-After': String(Math.max(1, Math.ceil(ocrDay.retryAfterMs / 1000))) },
      )
    }
    const object = await env.UPLOADS.get(String(pdf.r2_key))
    if (!object) return fail(404, 'file_missing', 'The PDF is no longer stored.', request)
    const bytes = new Uint8Array(await object.arrayBuffer())
    const parsed = await parseDocuments(env.UPSTAGE_API_KEY!, [{ name: safePdfName(String(pdf.title || 'book.pdf')), mime: 'application/pdf', base64: bytesToBase64(bytes) }])
    const text = parsed[0]?.text || ''
    const pages = chunkPages(text)
    if (!pages.length) return fail(502, 'ocr_empty', 'No text could be read from that PDF.', request)
    await env.DB.prepare("UPDATE user_uploaded_pdfs SET ocr_status = 'done', ocr_json = ?1, page_count = ?2 WHERE id = ?3 AND user_id = ?4")
      .bind(JSON.stringify(pages), Math.max(Number(pdf.page_count || 0), pages.length), pdfId, user.id)
      .run()
    return reply({ ok: true, pdf: { ...pdfOut(pdf), pageCount: Math.max(Number(pdf.page_count || 0), pages.length), ocrStatus: 'done', pages } }, 200, request)
  }

  if (action === 'text' && request.method === 'POST') {
    const body = await readJson(request)
    const page = Math.max(1, Math.floor(Number(body?.page) || 1))
    const text = str(body?.text, 20_000)
    if (!text) return fail(400, 'bad_request', 'text is required.', request)
    let pages: { page: number; text: string }[] = []
    try {
      const prev = JSON.parse(String(pdf.ocr_json || '[]'))
      if (Array.isArray(prev)) pages = prev
    } catch {
      pages = []
    }
    const at = pages.findIndex((p) => Number(p.page) === page)
    if (at >= 0) pages[at] = { page, text }
    else pages.push({ page, text })
    pages.sort((a, b) => Number(a.page) - Number(b.page))
    await env.DB.prepare("UPDATE user_uploaded_pdfs SET ocr_status = 'partial', ocr_json = ?1, page_count = ?2 WHERE id = ?3 AND user_id = ?4")
      .bind(JSON.stringify(pages), Math.max(Number(pdf.page_count || 0), pages[pages.length - 1]?.page || 1), pdfId, user.id)
      .run()
    return reply({ ok: true, pages }, 200, request)
  }

  return fail(404, 'not_found', `No route for ${request.method} ${rawPath}`, request)
}

/* ── GET /api/library router ──────────────────────────────────────────────── */

export async function apiLibrary(request: Request, env: Env, path: string, url: URL): Promise<Response> {
  const rest = path.slice('/api/library'.length).replace(/^\/+/, '')
  const segs = rest ? rest.split('/') : []
  if (segs[0] === 'pdfs') return await apiLibraryPdfs(request, env, segs.slice(1), path)
  if (!rest || rest === '/') {
    if (request.method !== 'GET') return fail(405, 'method_not_allowed', 'Use GET.', request)
    return await listLibrary(request, env, url)
  }
  return fail(404, 'not_found', `No route for ${request.method} ${path}`, request)
}

/* ── Reader AI prompt + pipeline ──────────────────────────────────────────── */

const AI_SCHEMA: Record<ReaderAiKind, string> = {
  summary: `{
  "summary": "2-3 sentences (at most 120 words) summarising what this section says",
  "key_points": ["key point 1", "key point 2", "key point 3"],
  "vocab": [
    { "ko": "Korean word from the text", "gloss": "meaning in the output language", "example_ko": "short Korean example sentence from or about the text" }
  ]
}`,
  flashcards: `{
  "cards": [
    { "ko": "Korean word or short phrase", "gloss": "meaning in the output language", "example_ko": "Korean example sentence", "example_gloss": "the example in the output language" }
  ]
}`,
  exercises: `{
  "items": [
    {
      "type": "comprehension",
      "q_ko": "the question in Korean (optional, may be empty)",
      "q": "the question in the output language",
      "options": ["option 1", "option 2", "option 3", "option 4"],
      "answer": 0,
      "why": "short explanation in the output language"
    }
  ]
}`,
}

function readerAiSystem(kind: ReaderAiKind, lang: ReaderLang): string {
  const out = lang === 'en' ? 'English' : 'Uzbek (Latin script)'
  const other = lang === 'en' ? 'Uzbek' : 'English'
  const schemaNote =
    kind === 'summary'
      ? 'Return 3 key_points and 5 vocab entries.'
      : kind === 'flashcards'
        ? 'Return 6 flashcards (minimum 5), each with a distinct Korean front (ko) and a short example.'
        : 'Return 5 exercises: mix of comprehension, vocab and grammar. options[4] must be 4 different strings; answer is the 0-based index of the correct option.'
  return [
    "You are Iqra's reading study assistant for Korean learners on the Iqra app (KIIP, TOPIK and general Korean).",
    `The learner's interface language is ${out}.`,
    `Write EVERY human-readable string (summary, key_points, gloss, example_gloss, q, options, why) ONLY in ${out}.`,
    `Do NOT use ${other} words at all — not one word or sentence. Korean words being taught (ko, example_ko, q_ko) stay in Korean Hangul and never contain Chinese characters or Japanese kana.`,
    'Base everything on the Korean text you are given: never invent events that are not in the text; vocab and example sentences must come from or directly serve this section.',
    'Reply with ONE strict JSON object only — no markdown, no code fences, no commentary.',
    schemaNote,
    'JSON schema:',
    AI_SCHEMA[kind],
  ].join('\n')
}

function readerAiPrompt(input: { title: string; level: number; sectionIndex: number; total: number; text: string; kind: ReaderAiKind; lang: ReaderLang }): string {
  return [
    `Book: ${input.title} (level ${input.level}). Section ${input.sectionIndex + 1} of ${input.total}.`,
    `Task: ${input.kind}. Output language: ${input.lang === 'en' ? 'English' : 'Uzbek (Latin script)'}.`,
    'KOREAN TEXT:',
    '"""',
    input.text.slice(0, 6000),
    '"""',
    'Return the JSON object now.',
  ].join('\n')
}

async function apiBookAi(request: Request, env: Env, idOrSlug: string): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.', request)
  const body = await readJson(request)
  const kind = String(body?.kind || '') as ReaderAiKind
  if (!['summary', 'flashcards', 'exercises'].includes(kind)) return fail(400, 'bad_kind', 'kind must be summary, flashcards or exercises.', request)
  const lang = langOf(body?.lang)
  const sectionId = Math.max(0, Math.floor(Number(body?.sectionId) || 0))

  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Sign in to use AI study tools.', request)

  const resolved = await resolveBook(env, user, idOrSlug)
  if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
  const { row, pdf, isPdf } = resolved
  const licenceFail = (detail: string) =>
    reply({ ok: false, error: 'licence', reason: 'licence', detail, message: lang === 'en' ? 'This book’s licence does not allow AI study tools.' : 'Bu kitob litsenziyasi AI mashqlariga ruxsat bermaydi.' }, 403, request)

  let sourceText = ''
  let sectionTitle = ''
  if (isPdf) {
    let pages: { page: number; text: string }[] = []
    try {
      const parsed = JSON.parse(String(pdf.ocr_json || '[]'))
      if (Array.isArray(parsed)) pages = parsed
    } catch {
      pages = []
    }
    sourceText = String(pages[sectionId]?.text || '').trim() || str(body?.text, 8000)
    if (!sourceText) return fail(400, 'no_text', 'Run OCR or paste the page text first.', request)
  } else {
    if (!scopeAllows(row, lang)) return fail(404, 'book_not_found', 'That book was not found.', request)
    if (row.access_mode === 'link' || String(row.tier) === 'C' || Number(row.host_allowed) !== 1) return licenceFail('link-only')
    if (Number(row.derivatives_allowed) !== 1) return licenceFail('no-derivatives')
    if (Number(row.ai_allowed) !== 1) return licenceFail('ai-not-allowed')
    const sec = await env.DB.prepare(
      'SELECT title_ko, title_uz, title_en, content_ko, content_uz, content_en FROM book_sections WHERE book_id = ?1 AND idx = ?2',
    )
      .bind(row.id, sectionId)
      .first()
    if (!sec) return fail(404, 'section_not_found', 'That section was not found.', request)
    sourceText = pickLang(lang, String(sec.content_ko || ''), String(sec.content_uz || ''), String(sec.content_en || '')).trim()
    sectionTitle = pickLang(lang, String(sec.title_ko || ''), String(sec.title_uz || ''), String(sec.title_en || ''))
    if (!sourceText) return fail(404, 'section_not_found', 'That section has no text.', request)
  }

  const bookId = String(row.id)
  // Cache first — repeat taps are instant and free. The key always carries `lang` so UZ and EN never mix.
  const cached = await env.DB.prepare(
    'SELECT payload_json, model, provider, updated_at FROM book_ai_cache WHERE book_id = ?1 AND section_id = ?2 AND lang = ?3 AND kind = ?4',
  )
    .bind(bookId, sectionId, lang, kind)
    .first()
    .catch(() => null)
  if (cached && Number(cached.updated_at) > Date.now() - READER_AI_TTL_MS) {
    try {
      const payload = JSON.parse(String(cached.payload_json))
      const revalidated = normaliseReaderAi(kind, lang, payload)
      if (revalidated) {
        return reply(
          { ok: true, cached: true, kind, lang, sectionId, payload: revalidated, model: cached.model, provider: cached.provider || 'cache' },
          200,
          request,
        )
      }
    } catch {
      /* regenerate below */
    }
  }

  const spend = await spendAiTurn(env, user)
  if (!spend.ok) return reply(creditsExhaustedBody(spend.state), 402, request)

  const title = isPdf ? String(row.title_ko || 'PDF') : pickLang(lang, String(row.title_ko || ''), String(row.title_uz || ''), String(row.title_en || '')) || sectionTitle
  const system = readerAiSystem(kind, lang)
  const prompt = readerAiPrompt({
    title: title || String(row.title_ko || ''),
    level: Number(row.level ?? 1),
    sectionIndex: sectionId,
    total: Math.max(1, Number(row.section_count || 1)),
    text: sourceText,
    kind,
    lang,
  })

  let payload: any = null
  let model = ''
  let provider = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await chatJson(env, {
        system,
        prompt:
          attempt === 0
            ? prompt
            : `${prompt}\n\nYour previous answer was invalid or used the wrong language. Return the complete JSON object again, with every prose string ONLY in ${lang === 'en' ? 'English (zero Uzbek words)' : 'Uzbek (zero English sentences)'}.`,
        maxTokens: 2400,
        temperature: 0.35,
        engine: 'auto',
      })
      model = out.model
      provider = out.provider
      const valid = normaliseReaderAi(kind, lang, out.data)
      if (valid) {
        payload = valid
        break
      }
    } catch {
      /* try once more */
    }
  }

  if (!payload) {
    return reply(
      {
        ok: false,
        error: 'ai_bad_output',
        message: lang === 'en' ? 'The AI could not make a clean study set for this page. Try again in a moment.' : 'AI bu sahifa uchun toza o‘quv to‘plamini tayyorlay olmadi. Birozdan keyin qayta urinib ko‘ring.',
      },
      502,
      request,
    )
  }

  const now = Date.now()
  await env.DB.prepare(
    `INSERT INTO book_ai_cache (book_id, section_id, lang, kind, payload_json, model, provider, created_at, updated_at)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8)
     ON CONFLICT(book_id, section_id, lang, kind) DO UPDATE SET payload_json=excluded.payload_json,
       model=excluded.model, provider=excluded.provider, updated_at=excluded.updated_at`,
  )
    .bind(bookId, sectionId, lang, kind, JSON.stringify(payload), model, provider, now)
    .run()
    .catch(() => undefined)

  return reply({ ok: true, cached: false, kind, lang, sectionId, payload, model, provider }, 200, request)
}

/* ── /api/books/:id router ────────────────────────────────────────────────── */

async function getBook(request: Request, env: Env, url: URL, idOrSlug: string): Promise<Response> {
  const lang = langOf(url.searchParams.get('lang'))
  const user = await sessionUser(request, env).catch(() => null)
  const resolved = await resolveBook(env, user, idOrSlug)
  if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
  const { row, pdf, isPdf } = resolved
  if (!isPdf && !scopeAllows(row, lang)) return fail(404, 'book_not_found', 'That book was not found.', request)

  const book = localizeBook(row, lang)
  const progress = await progressOf(env, user?.id ?? null, book.id)
  const highlights: any[] = []
  const notes: any[] = []
  const ai: Record<string, Record<string, any>> = {}
  let sections: any[] = []

  if (isPdf) {
    let pages: { page: number; text: string }[] = []
    try {
      const parsed = JSON.parse(String(pdf.ocr_json || '[]'))
      if (Array.isArray(parsed)) pages = parsed
    } catch {
      pages = []
    }
    book.section_count = pages.length || Math.max(0, Number(pdf.page_count || 0))
    sections = pages.map((p, i) => ({
      idx: i,
      title_ko: `${i + 1}`,
      title: lang === 'en' ? `Page ${i + 1}` : `${i + 1}-sahifa`,
      content_ko: String(p.text || ''),
      content: String(p.text || ''),
      intro: '',
      word_count: String(p.text || '').length,
    }))
  } else if (row.access_mode !== 'link') {
    const rows = await env.DB.prepare(
      'SELECT idx, title_ko, title_uz, title_en, content_ko, content_uz, content_en, intro_uz, intro_en, word_count FROM book_sections WHERE book_id = ?1 ORDER BY idx ASC',
    )
      .bind(row.id)
      .all()
    sections = (rows?.results ?? []).map((s: any) => ({
      idx: Number(s.idx),
      title_ko: String(s.title_ko || ''),
      title: pickLang(lang, String(s.title_ko || ''), String(s.title_uz || ''), String(s.title_en || '')),
      content_ko: String(s.content_ko || ''),
      content: pickLang(lang, String(s.content_ko || ''), String(s.content_uz || ''), String(s.content_en || '')),
      intro: lang === 'en' ? String(s.intro_en || '') : String(s.intro_uz || ''),
      word_count: Number(s.word_count || 0),
    }))
  }

  if (user) {
    const hRows = await env.DB.prepare(
      'SELECT id, section_idx, quote, start_offset, end_offset, color, page, rects_json, created_at FROM user_book_highlights WHERE user_id = ?1 AND book_id = ?2 ORDER BY section_idx ASC, start_offset ASC LIMIT 500',
    )
      .bind(user.id, book.id)
      .all()
      .catch(() => ({ results: [] }))
    for (const h of hRows?.results ?? []) {
      highlights.push({
        id: String(h.id),
        sectionIdx: Number(h.section_idx ?? 0),
        quote: String(h.quote || ''),
        startOffset: Number(h.start_offset ?? 0),
        endOffset: Number(h.end_offset ?? 0),
        color: String(h.color || 'sage'),
        page: h.page === null || h.page === undefined ? null : Number(h.page),
        rects: String(h.rects_json || ''),
        createdAt: Number(h.created_at ?? 0),
      })
    }
    const nRows = await env.DB.prepare(
      'SELECT id, section_idx, highlight_id, kind, body, created_at, updated_at FROM user_book_notes WHERE user_id = ?1 AND book_id = ?2 ORDER BY created_at DESC LIMIT 200',
    )
      .bind(user.id, book.id)
      .all()
      .catch(() => ({ results: [] }))
    for (const n of nRows?.results ?? []) {
      notes.push({
        id: String(n.id),
        sectionIdx: Number(n.section_idx ?? 0),
        highlightId: n.highlight_id ? String(n.highlight_id) : null,
        kind: String(n.kind || 'note'),
        body: String(n.body || ''),
        createdAt: Number(n.created_at ?? 0),
        updatedAt: Number(n.updated_at ?? 0),
      })
    }
  }

  if (!isPdf && row.access_mode !== 'link') {
    const aiRows = await env.DB.prepare('SELECT section_id, kind, payload_json FROM book_ai_cache WHERE book_id = ?1 AND lang = ?2')
      .bind(row.id, lang)
      .all()
      .catch(() => ({ results: [] }))
    for (const a of aiRows?.results ?? []) {
      try {
        const payload = JSON.parse(String(a.payload_json))
        const valid = normaliseReaderAi(String(a.kind) as ReaderAiKind, lang, payload)
        if (!valid) continue
        const key = String(Number(a.section_id ?? 0))
        if (!ai[key]) ai[key] = {}
        ai[key][String(a.kind)] = valid
      } catch {
        /* skip a corrupt cache row */
      }
    }
  }

  return reply(
    {
      ok: true,
      lang,
      book,
      sections,
      progress,
      highlights,
      notes,
      ai,
      glossary: localizeGlossary(String(row.glossary_json || '[]'), lang),
      questions: localizeQuestions(String(row.questions_json || '[]'), lang),
      isPdf,
      pdf: isPdf ? { ...pdfOut(pdf), pages: undefined } : null,
    },
    200,
    request,
  )
}

async function requireReaderBook(env: Env, user: SessionUser, idOrSlug: string): Promise<ResolvedBook | null> {
  const resolved = await resolveBook(env, user, idOrSlug)
  if (!resolved) return null
  if (!resolved.isPdf) {
    const row = resolved.row
    if (row.access_mode === 'link' || String(row.tier) === 'C' || String(row.status) !== 'published') return null
  }
  return resolved
}

export async function apiBooks(request: Request, env: Env, path: string): Promise<Response> {
  const url = new URL(request.url)
  const rest = path.slice('/api/books/'.length)
  const parts = rest.split('/')
  const idOrSlug = decodeURIComponent(parts[0] || '')
  const action = parts[1] || ''
  const subId = parts[2] ? decodeURIComponent(parts[2]) : ''
  if (!idOrSlug) return fail(400, 'bad_request', 'Book id is required.', request)

  if (!action) {
    if (request.method !== 'GET') return fail(405, 'method_not_allowed', 'Use GET.', request)
    return await getBook(request, env, url, idOrSlug)
  }

  if (action === 'ai') return await apiBookAi(request, env, idOrSlug)

  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Sign in to keep your reading notes and progress.', request)

  // ── progress ──
  if (action === 'progress') {
    if (request.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.', request)
    const resolved = await requireReaderBook(env, user, idOrSlug)
    if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
    const bookId = String(resolved.row.id)
    const body = await readJson(request)
    const sectionIndex = Math.max(0, Math.min(9999, Math.floor(Number(body?.sectionIndex) || 0)))
    const charOffset = Math.max(0, Math.min(1_000_000, Math.floor(Number(body?.charOffset) || 0)))
    const rawPct = Number(body?.percent)
    const percent = Math.max(0, Math.min(1, Number.isFinite(rawPct) ? (rawPct > 1 ? rawPct / 100 : rawPct) : 0))
    const finished = body?.finished ? 1 : 0
    const minutes = Math.max(0, Math.min(100_000, Math.floor(Number(body?.minutes) || 0)))
    const now = Date.now()
    await env.DB.prepare(
      `INSERT INTO user_book_progress (user_id, book_id, section_index, char_offset, percent, finished, minutes, last_read_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
       ON CONFLICT(user_id, book_id) DO UPDATE SET section_index=excluded.section_index, char_offset=excluded.char_offset,
         percent=excluded.percent, finished=excluded.finished, minutes=MAX(user_book_progress.minutes, excluded.minutes),
         last_read_at=excluded.last_read_at`,
    )
      .bind(user.id, bookId, sectionIndex, charOffset, percent, finished, minutes, now)
      .run()
    return reply(
      { ok: true, progress: { bookId, sectionIndex, charOffset, percent, finished: finished === 1, minutes, lastReadAt: now } },
      200,
      request,
    )
  }

  // ── highlights ──
  if (action === 'highlights') {
    if (request.method === 'POST' && !subId) {
      const resolved = await requireReaderBook(env, user, idOrSlug)
      if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
      const bookId = String(resolved.row.id)
      const body = await readJson(request)
      const quote = str(body?.quote, 800)
      if (!quote) return fail(400, 'bad_request', 'quote is required.', request)
      const color = ['sage', 'gold', 'rose', 'sky'].includes(String(body?.color)) ? String(body.color) : 'sage'
      const sectionIdx = Math.max(0, Math.min(9999, Math.floor(Number(body?.sectionIdx) || 0)))
      const startOffset = Math.max(0, Math.floor(Number(body?.startOffset) || 0))
      const endOffset = Math.max(startOffset, Math.floor(Number(body?.endOffset) || 0))
      const page = body?.page === undefined || body?.page === null ? null : Math.max(1, Math.floor(Number(body.page) || 1))
      const rects = str(body?.rects, 4000)
      const id = newId()
      const now = Date.now()
      await env.DB.prepare(
        `INSERT INTO user_book_highlights (id, user_id, book_id, section_idx, quote, start_offset, end_offset, color, page, rects_json, created_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`,
      )
        .bind(id, user.id, bookId, sectionIdx, quote, startOffset, endOffset, color, page, rects, now)
        .run()
      return reply(
        { ok: true, highlight: { id, sectionIdx, quote, startOffset, endOffset, color, page, rects, createdAt: now } },
        200,
        request,
      )
    }
    if (request.method === 'DELETE' && subId) {
      const resolved = await resolveBook(env, user, idOrSlug)
      if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
      const res = await env.DB.prepare('DELETE FROM user_book_highlights WHERE id = ?1 AND user_id = ?2 AND book_id = ?3')
        .bind(subId, user.id, String(resolved.row.id))
        .run()
      if (Number(res?.meta?.changes ?? 0) === 0) return fail(404, 'highlight_not_found', 'That highlight was not found.', request)
      return reply({ ok: true, deleted: subId }, 200, request)
    }
    return fail(405, 'method_not_allowed', 'Use POST or DELETE.', request)
  }

  // ── notes ──
  if (action === 'notes') {
    if (request.method === 'POST' && !subId) {
      const resolved = await requireReaderBook(env, user, idOrSlug)
      if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
      const bookId = String(resolved.row.id)
      const body = await readJson(request)
      const text = str(body?.body, 8000)
      if (!text) return fail(400, 'bad_request', 'body is required.', request)
      const kind = ['note', 'summary', 'bookmark'].includes(String(body?.kind)) ? String(body.kind) : 'note'
      const sectionIdx = Math.max(0, Math.min(9999, Math.floor(Number(body?.sectionIdx) || 0)))
      let highlightId: string | null = body?.highlightId ? str(body.highlightId, 80) : null
      if (highlightId) {
        const owns = await env.DB.prepare('SELECT id FROM user_book_highlights WHERE id = ?1 AND user_id = ?2 AND book_id = ?3')
          .bind(highlightId, user.id, bookId)
          .first()
          .catch(() => null)
        if (!owns) highlightId = null
      }
      const id = newId()
      const now = Date.now()
      await env.DB.prepare(
        `INSERT INTO user_book_notes (id, user_id, book_id, section_idx, highlight_id, kind, body, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8)`,
      )
        .bind(id, user.id, bookId, sectionIdx, highlightId, kind, text, now)
        .run()
      return reply(
        { ok: true, note: { id, sectionIdx, highlightId, kind, body: text, createdAt: now, updatedAt: now } },
        200,
        request,
      )
    }
    if (request.method === 'DELETE' && subId) {
      const resolved = await resolveBook(env, user, idOrSlug)
      if (!resolved) return fail(404, 'book_not_found', 'That book was not found.', request)
      const res = await env.DB.prepare('DELETE FROM user_book_notes WHERE id = ?1 AND user_id = ?2 AND book_id = ?3')
        .bind(subId, user.id, String(resolved.row.id))
        .run()
      if (Number(res?.meta?.changes ?? 0) === 0) return fail(404, 'note_not_found', 'That note was not found.', request)
      return reply({ ok: true, deleted: subId }, 200, request)
    }
    return fail(405, 'method_not_allowed', 'Use POST or DELETE.', request)
  }

  return fail(404, 'not_found', `No route for ${request.method} ${path}`, request)
}

/** Export for account deletion: list every R2 key under `user-pdfs/{userId}/` (best effort). */
export async function userPdfKeys(env: Env, userId: string): Promise<string[]> {
  const keys = new Set<string>()
  try {
    const rows = await env.DB.prepare('SELECT r2_key FROM user_uploaded_pdfs WHERE user_id = ?1').bind(userId).all()
    for (const r of rows?.results ?? []) if (r?.r2_key) keys.add(String(r.r2_key))
  } catch {
    /* table not created yet */
  }
  const bucket = env.UPLOADS
  if (bucket && typeof bucket.list === 'function') {
    try {
      let cursor: string | undefined
      for (let page = 0; page < 10; page++) {
        const listed = await bucket.list({ prefix: `user-pdfs/${userId}/`, cursor, limit: 1000 })
        for (const o of listed?.objects ?? []) if (o?.key) keys.add(String(o.key))
        if (!listed?.truncated) break
        cursor = listed.cursor
      }
    } catch {
      /* best effort */
    }
  }
  return [...keys]
}
