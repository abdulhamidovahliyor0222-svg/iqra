/**
 * Iqra Reader — API client and shared types for the Library (`/api/library`) and Reader
 * (`/api/books/:id`) endpoints. Mirrors worker/src/reader.ts.
 */
import { API_BASE } from './api'
import type { UiLang } from './store'

const TOKEN_KEY = 'kiip-uz.token.v1'

function token(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export class ReaderError extends Error {
  code: string
  status: number
  payload: any
  constructor(message: string, code = 'error', status = 0, payload: any = null) {
    super(message)
    this.code = code
    this.status = status
    this.payload = payload
  }
}

async function req<T>(path: string, init: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; form?: FormData; timeoutMs?: number } = {}): Promise<T> {
  const base = API_BASE || ''
  const headers: Record<string, string> = {}
  const t = token()
  if (t) headers.Authorization = `Bearer ${t}`
  let body: BodyInit | undefined
  if (init.form) body = init.form
  else if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(init.body)
  }
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), init.timeoutMs ?? 30_000)
  try {
    const res = await fetch(base + path, { method: init.method ?? 'GET', headers, body, signal: controller.signal })
    const data: any = await res.json().catch(() => ({}))
    if (!res.ok) {
      const message = data?.message ?? data?.error ?? (res.status === 401 ? 'Sign in required.' : `Server error (${res.status}).`)
      throw new ReaderError(message, data?.error ?? 'http', res.status, data)
    }
    return data as T
  } catch (error) {
    if (error instanceof ReaderError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new ReaderError('Request timed out.', 'timeout')
    throw new ReaderError('Could not reach the server.', 'offline')
  } finally {
    window.clearTimeout(timer)
  }
}

/* ── types ─────────────────────────────────────────────────────────────────── */

export type ReaderAccessMode = 'reader' | 'link' | 'pdf'
export type ReaderAiKind = 'summary' | 'flashcards' | 'exercises'

export interface LibraryBook {
  id: string
  slug: string
  kind: string
  tier: string
  access_mode: ReaderAccessMode
  source: string
  source_url: string
  external_url: string
  requires_login: boolean
  title_ko: string
  title: string
  author: string
  description: string
  license_code: string
  license_url: string
  attribution: string
  license_evidence: string
  verified_at: string
  host_allowed: boolean
  derivatives_allowed: boolean
  translate_allowed: boolean
  ai_allowed: boolean
  level: number
  track: string
  lang_mode: string
  word_count: number
  minutes: number
  section_count: number
  cover_hue: number
}

export interface PdfMeta {
  id: string
  bookId: string
  title: string
  author: string
  sizeBytes: number
  pageCount: number
  ocrStatus: string
  createdAt: number
}

export interface ProgressRow {
  bookId: string
  sectionIndex: number
  charOffset: number
  percent: number
  finished: boolean
  minutes: number
  lastReadAt: number
}

export interface ContinueReading {
  ref: string
  id: string
  slug?: string
  title_ko: string
  title: string
  author: string
  level?: number
  sectionIndex: number
  sectionCount: number
  percent: number
  kind: 'book' | 'pdf'
  cover_hue?: number
}

export interface LibraryReply {
  ok: true
  lang: UiLang
  books: LibraryBook[]
  progress: ProgressRow[]
  pdfs: PdfMeta[]
  continueReading: ContinueReading | null
  counts: { books: number; hosted: number; link: number; sections: number }
}

export interface BookSection {
  idx: number
  title_ko: string
  title: string
  content_ko: string
  content: string
  intro: string
  word_count: number
}

export interface BookHighlight {
  id: string
  sectionIdx: number
  quote: string
  startOffset: number
  endOffset: number
  color: string
  page: number | null
  rects: string
  createdAt: number
}

export interface BookNote {
  id: string
  sectionIdx: number
  highlightId: string | null
  kind: 'note' | 'summary' | 'bookmark'
  body: string
  createdAt: number
  updatedAt: number
}

export interface BookGlossaryEntry {
  ko: string
  gloss: string
  ro: string
}

export interface BookQuestion {
  q_ko: string
  q: string
  options: string[]
  answer: number
  why: string
}

export interface SummaryPayload {
  summary: string
  key_points: string[]
  vocab: { ko: string; gloss: string; example_ko: string }[]
}
export interface FlashcardsPayload {
  cards: { ko: string; gloss: string; example_ko: string; example_gloss: string }[]
}
export interface ExercisesPayload {
  items: { type: string; q_ko: string; q: string; options: string[]; answer: number; why: string }[]
}

export interface BookDetailReply {
  ok: true
  lang: UiLang
  book: LibraryBook
  sections: BookSection[]
  progress: ProgressRow | null
  highlights: BookHighlight[]
  notes: BookNote[]
  ai: Record<string, Partial<Record<ReaderAiKind, SummaryPayload | FlashcardsPayload | ExercisesPayload>>>
  glossary: BookGlossaryEntry[]
  questions: BookQuestion[]
  isPdf: boolean
  pdf: PdfMeta | null
}

/* ── endpoints ─────────────────────────────────────────────────────────────── */

export const fetchLibrary = (lang: UiLang) => req<LibraryReply>(`/api/library?lang=${lang}`, { timeoutMs: 20_000 })

export const fetchBook = (idOrSlug: string, lang: UiLang) =>
  req<BookDetailReply>(`/api/books/${encodeURIComponent(idOrSlug)}?lang=${lang}`, { timeoutMs: 25_000 })

export const saveBookProgress = (
  idOrSlug: string,
  data: { sectionIndex: number; charOffset?: number; percent: number; finished?: boolean; minutes?: number },
) => req<{ ok: true; progress: ProgressRow }>(`/api/books/${encodeURIComponent(idOrSlug)}/progress`, { method: 'POST', body: data, timeoutMs: 10_000 })

export const createHighlight = (
  idOrSlug: string,
  data: { sectionIdx: number; quote: string; startOffset: number; endOffset: number; color: string; page?: number; rects?: string },
) => req<{ ok: true; highlight: BookHighlight }>(`/api/books/${encodeURIComponent(idOrSlug)}/highlights`, { method: 'POST', body: data, timeoutMs: 10_000 })

export const deleteHighlight = (idOrSlug: string, hid: string) =>
  req<{ ok: true; deleted: string }>(`/api/books/${encodeURIComponent(idOrSlug)}/highlights/${encodeURIComponent(hid)}`, { method: 'DELETE', timeoutMs: 10_000 })

export const createNote = (
  idOrSlug: string,
  data: { sectionIdx: number; highlightId?: string | null; kind: 'note' | 'summary' | 'bookmark'; body: string },
) => req<{ ok: true; note: BookNote }>(`/api/books/${encodeURIComponent(idOrSlug)}/notes`, { method: 'POST', body: data, timeoutMs: 10_000 })

export const deleteNote = (idOrSlug: string, nid: string) =>
  req<{ ok: true; deleted: string }>(`/api/books/${encodeURIComponent(idOrSlug)}/notes/${encodeURIComponent(nid)}`, { method: 'DELETE', timeoutMs: 10_000 })

export const askReaderAi = (idOrSlug: string, data: { kind: ReaderAiKind; sectionId: number; lang: UiLang; text?: string }) =>
  req<{ ok: true; cached: boolean; kind: ReaderAiKind; lang: UiLang; sectionId: number; payload: any; model?: string; provider?: string }>(
    `/api/books/${encodeURIComponent(idOrSlug)}/ai`,
    { method: 'POST', body: data, timeoutMs: 45_000 },
  )

export const uploadReaderPdf = (file: File, title?: string) => {
  const form = new FormData()
  form.append('file', file)
  if (title) form.append('title', title)
  return req<{ ok: true; pdf: PdfMeta; usedBytes: number; quotaBytes: number }>('/api/library/pdfs', { method: 'POST', form, timeoutMs: 60_000 })
}

export const fetchReaderPdf = (id: string) =>
  req<{ ok: true; pdf: PdfMeta & { pages: { page: number; text: string }[] } }>(`/api/library/pdfs/${encodeURIComponent(id)}`, { timeoutMs: 15_000 })

export const deleteReaderPdf = (id: string) =>
  req<{ ok: true; deleted: string; usedBytes: number; quotaBytes: number }>(`/api/library/pdfs/${encodeURIComponent(id)}`, { method: 'DELETE', timeoutMs: 15_000 })

export const requestPdfOcr = (id: string) =>
  req<{ ok: true; pdf: PdfMeta & { pages: { page: number; text: string }[] } }>(`/api/library/pdfs/${encodeURIComponent(id)}/ocr`, { method: 'POST', timeoutMs: 90_000 })

export const savePdfPageText = (id: string, page: number, text: string) =>
  req<{ ok: true; pages: { page: number; text: string }[] }>(`/api/library/pdfs/${encodeURIComponent(id)}/text`, { method: 'POST', body: { page, text }, timeoutMs: 15_000 })

/** Owner-only PDF bytes as a blob URL for <embed>/<iframe> (the endpoint requires the bearer token). */
export async function fetchReaderPdfBlobUrl(id: string): Promise<string> {
  const base = API_BASE || ''
  const res = await fetch(`${base}/api/library/pdfs/${encodeURIComponent(id)}/file`, {
    headers: token() ? { Authorization: `Bearer ${token()}` } : undefined,
  })
  if (!res.ok) throw new ReaderError('PDF could not be loaded.', 'pdf_load', res.status)
  const blob = await res.blob()
  return URL.createObjectURL(blob)
}

/** Human licence label for a badge pill. */
export function licenseLabel(code: string): string {
  const map: Record<string, string> = {
    PD: 'PD',
    CC0: 'CC0',
    'CC-BY-4.0': 'CC BY 4.0',
    'CC-BY-SA-4.0': 'CC BY-SA 4.0',
    'CC-BY-SA-2.0-KR': 'CC BY-SA 2.0 KR',
    'KOGL-1': 'KOGL 1',
    'KOGL-2': 'KOGL 2',
    'KOGL-3': 'KOGL 3',
    'KOGL-4': 'KOGL 4',
    'CC-BY-NC-4.0': 'CC BY-NC 4.0',
    'CC-BY-NC-SA-4.0': 'CC BY-NC-SA 4.0',
    'CC-BY-ND-4.0': 'CC BY-ND 4.0',
    'CC-BY-NC-ND-4.0': 'CC BY-NC-ND 4.0',
    ARR: 'All rights reserved',
    IQRA: 'Iqra',
    'BYO-PDF': 'PDF',
  }
  return map[code] ?? code
}
