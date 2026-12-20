import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  MoreHorizontal,
  PenLine,
  Star,
  StickyNote,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import { cx } from '../components/ui'
import { useUiLang } from '../lib/i18n'
import { SPRING_PRESS } from '../lib/spring'
import { actions, useApp, type ReaderFace, type ReaderLine, type ReaderMode, type UiLang } from '../lib/store'
import { playKo } from '../lib/audio'
import { lookupKo } from '../lib/dict'
import {
  askReaderAi,
  createHighlight,
  createNote,
  deleteHighlight,
  deleteNote,
  fetchBook,
  fetchReaderPdfBlobUrl,
  requestPdfOcr,
  saveBookProgress,
  savePdfPageText,
  type BookDetailReply,
  type BookHighlight,
  type BookNote,
  type BookSection,
  type ReaderAiKind,
} from '../lib/reader'
import {
  HIGHLIGHT_COLORS,
  highlightBackground,
  READER_PAPER,
  type ReaderPaper,
} from '../lib/readerLang'
import { licenseLabel } from '../lib/reader'

const FONT_PX: Record<number, number> = { 1: 15, 2: 17, 3: 19, 4: 21 }
const LINE_HEIGHT: Record<ReaderLine, number> = { compact: 1.55, normal: 1.75, relaxed: 1.95 }
const READER_FONT: Record<ReaderFace, string> = {
  serif: "'Noto Serif KR', 'Noto Serif CJK KR', 'AppleMyungjo', 'Nanum Myeongjo', Georgia, serif",
  sans: "'Noto Sans KR', 'Noto Sans CJK KR', 'Inter Variable', ui-sans-serif, system-ui, sans-serif",
}
/** Gap between paginated columns (px) — Kindle-style page step = column width + gap. */
const PAGE_GAP = 40

/* ── parsing the overlay ref ("slug:section" or "pdf:<uid>:<pdfId>:<section>") ── */

function parseRef(raw: string): { id: string; section: number | null } {
  const ref = raw || ''
  if (ref.startsWith('pdf:')) {
    const parts = ref.split(':')
    if (parts.length >= 4) return { id: parts.slice(0, 3).join(':'), section: Number(parts[3]) || 0 }
    return { id: ref, section: null }
  }
  const [id, sec] = ref.split(':')
  return { id, section: sec !== undefined && sec !== '' ? Number(sec) || 0 : null }
}

/* ── text helpers ─────────────────────────────────────────────────────────── */

function locateQuote(content: string, quote: string): { start: number; end: number } | null {
  const q = quote.replace(/\s+/g, ' ').trim()
  if (!q) return null
  const exact = content.indexOf(q)
  if (exact >= 0) return { start: exact, end: exact + q.length }
  // collapsed-whitespace fallback with an index map back to the original string
  let norm = ''
  const map: number[] = []
  let lastSpace = false
  for (let i = 0; i < content.length; i++) {
    const ch = content[i]
    if (/\s/.test(ch)) {
      if (!lastSpace) {
        norm += ' '
        map.push(i)
        lastSpace = true
      }
    } else {
      norm += ch
      map.push(i)
      lastSpace = false
    }
  }
  const at = norm.toLowerCase().indexOf(q.toLowerCase())
  if (at < 0) return null
  const start = map[at]
  const end = (map[at + q.length - 1] ?? start) + 1
  return { start, end }
}

const cleanWord = (raw: string): string => raw.replace(/^[\s"'“”‘’()\[\]{}.,!?…·~-]+|[\s"'“”‘’()\[\]{}.,!?…·~-]+$/g, '')

/* ── small building blocks ────────────────────────────────────────────────── */

function TappableWords({ text, onWord }: { text: string; onWord: (raw: string) => void }) {
  const parts = text.split(/(\s+)/)
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null
        if (/^\s+$/.test(p)) return <span key={i}>{p}</span>
        if (!/[가-힣]/.test(p)) return <span key={i}>{p}</span>
        return (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              const sel = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : ''
              if (sel) return
              onWord(p)
            }}
            className="inline rounded-[5px] transition-colors hover:bg-black/[0.05] focus-visible:bg-black/[0.06]"
          >
            {p}
          </button>
        )
      })}
    </>
  )
}

function renderMarked(
  para: string,
  pStart: number,
  highlights: BookHighlight[],
  night: boolean,
  onWord: (raw: string) => void,
  onMark: (h: BookHighlight) => void,
) {
  const pEnd = pStart + para.length
  const rel = highlights
    .filter((h) => h.endOffset > pStart && h.startOffset < pEnd)
    .sort((a, b) => a.startOffset - b.startOffset)
  const out: React.ReactNode[] = []
  let cursor = pStart
  for (const h of rel) {
    const hs = Math.max(h.startOffset, pStart)
    const he = Math.min(h.endOffset, pEnd)
    if (he <= cursor) continue
    const s = Math.max(hs, cursor)
    if (s > cursor) {
      out.push(<TappableWords key={`t-${cursor}`} text={para.slice(cursor - pStart, s - pStart)} onWord={onWord} />)
    }
    out.push(
      <mark
        key={h.id}
        data-hl-id={h.id}
        data-testid={`hl-${h.id}`}
        onClick={(e) => {
          e.stopPropagation()
          const sel = window.getSelection()?.toString().trim()
          if (sel) return
          onMark(h)
        }}
        style={{
          background: highlightBackground(h.color, night),
          color: 'inherit',
          borderRadius: 4,
          padding: '1px 0',
          cursor: 'pointer',
        }}
      >
        {para.slice(s - pStart, he - pStart)}
      </mark>,
    )
    cursor = he
  }
  if (cursor < pEnd) {
    out.push(<TappableWords key={`t-${cursor}`} text={para.slice(cursor - pStart)} onWord={onWord} />)
  }
  return out
}

/* ── the Reader screen ────────────────────────────────────────────────────── */

export function BookReader({
  bookRef,
  onBack,
  onOpenSozlar,
}: {
  bookRef: string
  onBack: () => void
  onOpenSozlar?: () => void
}) {
  const lang = useUiLang()
  const s = useApp()
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  const parsed = useMemo(() => parseRef(bookRef), [bookRef])
  const bookId = parsed.id
  const initSection = parsed.section

  const [detail, setDetail] = useState<BookDetailReply | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sectionIdx, setSectionIdx] = useState(initSection ?? 0)
  const [highlights, setHighlights] = useState<BookHighlight[]>([])
  const [notes, setNotes] = useState<BookNote[]>([])
  const [aiBySec, setAiBySec] = useState<Record<number, Partial<Record<ReaderAiKind, any>>>>({})
  const [paper, setPaper] = useState<ReaderPaper>(() => (s.reader?.theme as ReaderPaper) ?? 'day')
  const [fontScale, setFontScale] = useState<number>(() => Number(s.reader?.fontScale) || 2)
  const [mode, setMode] = useState<ReaderMode>(() => (s.reader?.mode as ReaderMode) ?? 'pages')
  const [face, setFace] = useState<ReaderFace>(() => (s.reader?.font as ReaderFace) ?? 'serif')
  const [lineSpacing, setLineSpacing] = useState<ReaderLine>(() => (s.reader?.lineSpacing as ReaderLine) ?? 'normal')
  const [aaOpen, setAaOpen] = useState(false)
  const [pageIdx, setPageIdx] = useState(0)
  const [pageCount, setPageCount] = useState(1)
  const [metrics, setMetrics] = useState({ w: 0, h: 0 })
  const [chromeVisible, setChromeVisible] = useState(true)
  const [drawer, setDrawer] = useState<null | 'toc' | 'highlights' | 'notes' | 'appearance' | 'info'>(null)
  const [railTab, setRailTab] = useState<'toc' | 'highlights' | 'notes'>('toc')
  const [percent, setPercent] = useState(0)
  const [word, setWord] = useState<{ ko: string; raw: string; gloss: string; ro: string; example: string } | null>(null)
  const [wordSaved, setWordSaved] = useState(false)
  const [selection, setSelection] = useState<{ quote: string; start: number; end: number } | null>(null)
  const [noteCompose, setNoteCompose] = useState<{ start: number; end: number; quote: string; color: string } | null>(null)
  const [noteText, setNoteText] = useState('')
  const [activeHl, setActiveHl] = useState<BookHighlight | null>(null)
  const [hlNote, setHlNote] = useState('')
  const [aiSheet, setAiSheet] = useState<null | { kind: ReaderAiKind; loading: boolean; error: string; payload: any }>(null)
  const [toast, setToast] = useState('')
  const [pdfUrl, setPdfUrl] = useState('')
  const [pdfBusy, setPdfBusy] = useState('')
  const [pdfPaste, setPdfPaste] = useState('')
  const [showPdfPaste, setShowPdfPaste] = useState(false)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const lastScroll = useRef(0)
  const saveTimer = useRef<number | null>(null)
  const toastTimer = useRef<number | null>(null)
  const pageOuterRef = useRef<HTMLDivElement | null>(null)
  const pageClipRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  const metricsRef = useRef({ w: 0, h: 0 })
  const pendingPageRef = useRef<number | 'last' | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const lastSwipeAt = useRef(0)

  const paperCfg = READER_PAPER[paper]
  const night = paper === 'night'

  const flash = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2600)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchBook(bookId, lang)
      setDetail(res)
      setHighlights(res.highlights)
      setNotes(res.notes)
      setAiBySec((res.ai as Record<number, Partial<Record<ReaderAiKind, any>>>) || {})
      setSectionIdx((cur) => {
        const total = Math.max(1, res.sections.length || res.book.section_count || 1)
        if (initSection !== null && cur === initSection) return Math.min(initSection, total - 1)
        if (cur > 0 && cur < total) return cur
        return Math.min(Math.max(0, res.progress?.sectionIndex ?? 0), total - 1)
      })
    } catch (e) {
      const err = e as { code?: string; message?: string }
      setError(err.code === 'book_not_found' ? pick('Kitob topilmadi.', 'Book not found.') : String(err.message || pick('Kitobni yuklab bo‘lmadi.', 'Could not load the book.')))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, lang])

  useEffect(() => {
    void load()
  }, [load])

  // Cleanup on unmount: save progress, revoke blob URL, stop timers.
  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfUrl])

  const sections: BookSection[] = detail?.sections ?? []
  const total = Math.max(1, sections.length || detail?.book.section_count || 1)
  const section = sections[Math.min(sectionIdx, sections.length - 1)] || null
  const book = detail?.book ?? null

  const canAi = Boolean(book && (book.access_mode === 'pdf' || (book.derivatives_allowed && book.ai_allowed && book.access_mode === 'reader')))
  const pdf = detail?.pdf ?? null
  const isPdf = Boolean(detail?.isPdf)
  const isLink = book?.access_mode === 'link'
  /** Kindle-style paginated reading view is the default for hosted (and OCR'd) books. */
  const isPages = mode === 'pages' && !isLink && Boolean(section) && !(isPdf && sections.length === 0)

  /* ── progress persistence ── */

  const persistProgress = useCallback(
    (idx: number, pct: number, finished = false) => {
      if (!book) return
      const safePct = Math.max(0, Math.min(1, pct))
      const titleStr = book.title || book.title_ko
      actions.setReaderLast({
        ref: book.id,
        title_ko: book.title_ko,
        title_uz: lang === 'uz' ? titleStr : book.title_ko,
        title_en: lang === 'en' ? titleStr : book.title_ko,
        sectionIndex: idx,
        sectionCount: total,
        percent: safePct,
      })
      void saveBookProgress(book.id, { sectionIndex: idx, percent: safePct, finished, minutes: Math.max(1, book.minutes / total) }).catch(() => undefined)
    },
    [book, lang, total],
  )

  // Jump to a section, scroll top, save progress, remember the place.
  const goSection = (nextIdx: number, finished = false) => {
    const idx = Math.max(0, Math.min(total - 1, nextIdx))
    setSectionIdx(idx)
    setSelection(null)
    setActiveHl(null)
    if (scrollRef.current) scrollRef.current.scrollTo({ top: 0 })
    lastScroll.current = 0
    setChromeVisible(true)
    const pending = pendingPageRef.current
    setPageIdx(typeof pending === 'number' ? pending : 0)
    pendingPageRef.current = null
    const pct = finished ? 1 : idx / total
    setPercent(pct)
    persistProgress(idx, pct, finished)
  }

  // Update percent when detail / section changes without saving on first render.
  useEffect(() => {
    if (!detail) return
    const base = total > 1 ? sectionIdx / total : 0
    setPercent(base)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, total])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const top = el.scrollTop
    if (top > lastScroll.current + 18) setChromeVisible(false)
    else if (top < lastScroll.current - 14 || top < 24) setChromeVisible(true)
    lastScroll.current = top
    const max = Math.max(1, el.scrollHeight - el.clientHeight)
    const frac = Math.max(0, Math.min(1, top / max))
    const pct = Math.max(0, Math.min(1, (sectionIdx + frac) / total))
    setPercent(pct)
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => persistProgress(sectionIdx, pct, false), 1500)
  }

  /* ── reading selection → highlight toolbar ── */

  const captureSelection = () => {
    window.setTimeout(() => {
      const sel = window.getSelection()
      const text = sel?.toString().trim() || ''
      if (!sel || sel.isCollapsed || !text || text.length < 2 || !contentRef.current) {
        setSelection(null)
        return
      }
      const anchorNode = sel.anchorNode
      if (anchorNode && !contentRef.current.contains(anchorNode)) {
        setSelection(null)
        return
      }
      if (!section) return
      const loc = locateQuote(section.content, text) ?? { start: 0, end: Math.min(section.content.length, text.length) }
      setSelection({ quote: text.slice(0, 600), start: loc.start, end: loc.end })
      setActiveHl(null)
    }, 10)
  }

  const clearSelection = () => {
    setSelection(null)
    try {
      window.getSelection()?.removeAllRanges()
    } catch {
      /* no selection */
    }
  }

  const addHighlight = async (color: string) => {
    if (!selection || !book) return
    const sel = selection
    const tempId = `tmp-${Date.now().toString(36)}`
    const temp: BookHighlight = {
      id: tempId,
      sectionIdx,
      quote: sel.quote,
      startOffset: sel.start,
      endOffset: sel.end,
      color,
      page: null,
      rects: '',
      createdAt: Date.now(),
    }
    setHighlights((prev) => [...prev, temp])
    clearSelection()
    try {
      const res = await createHighlight(book.id, { sectionIdx, quote: sel.quote, startOffset: sel.start, endOffset: sel.end, color })
      setHighlights((prev) => prev.map((h) => (h.id === tempId ? res.highlight : h)))
    } catch (e) {
      if ((e as { code?: string }).code === 'unauthorized') flash(pick('Belgini saqlash uchun hisobingizga kiring.', 'Sign in to save highlights.'))
    }
  }

  const openNoteCompose = (color = 'sage') => {
    if (!selection) return
    setNoteCompose({ ...selection, color })
    setNoteText('')
    clearSelection()
  }

  const saveCompose = async () => {
    if (!noteCompose || !book) return
    const body = noteText.trim()
    if (!body) return
    const comp = noteCompose
    setNoteCompose(null)
    // create the highlight first, then link the note to it
    try {
      const hres = await createHighlight(book.id, { sectionIdx, quote: comp.quote, startOffset: comp.start, endOffset: comp.end, color: comp.color })
      setHighlights((prev) => [...prev, hres.highlight])
      const nres = await createNote(book.id, { sectionIdx, highlightId: hres.highlight.id, kind: 'note', body })
      setNotes((prev) => [nres.note, ...prev])
      flash(pick('Izoh saqlandi', 'Note saved'))
    } catch (e) {
      if ((e as { code?: string }).code === 'unauthorized') flash(pick('Saqlash uchun hisobingizga kiring.', 'Sign in to save notes.'))
    }
  }

  const addHighlightNote = async () => {
    if (!activeHl || !book) return
    const body = hlNote.trim()
    if (!body) return
    try {
      const res = await createNote(book.id, { sectionIdx: activeHl.sectionIdx, highlightId: activeHl.id, kind: 'note', body })
      setNotes((prev) => [res.note, ...prev])
      setHlNote('')
      flash(pick('Izoh qo‘shildi', 'Note added'))
    } catch (e) {
      if ((e as { code?: string }).code === 'unauthorized') flash(pick('Saqlash uchun hisobingizga kiring.', 'Sign in to save notes.'))
    }
  }

  const removeHighlight = async (h: BookHighlight) => {
    setHighlights((prev) => prev.filter((x) => x.id !== h.id))
    setActiveHl(null)
    if (!book) return
    if (!h.id.startsWith('tmp-')) await deleteHighlight(book.id, h.id).catch(() => undefined)
  }

  const removeNote = async (n: BookNote) => {
    setNotes((prev) => prev.filter((x) => x.id !== n.id))
    if (!book || n.id.startsWith('tmp-')) return
    await deleteNote(book.id, n.id).catch(() => undefined)
  }

  const toggleBookmark = async () => {
    if (!book) return
    const existing = notes.find((n) => n.kind === 'bookmark' && n.sectionIdx === sectionIdx)
    if (existing) {
      await removeNote(existing)
      flash(pick('Belgi olib tashlandi', 'Bookmark removed'))
      return
    }
    const body = section?.title || `${sectionIdx + 1}`
    const temp: BookNote = { id: `tmp-${Date.now().toString(36)}`, sectionIdx, highlightId: null, kind: 'bookmark', body, createdAt: Date.now(), updatedAt: Date.now() }
    setNotes((prev) => [temp, ...prev])
    flash(pick('Belgi qo‘yildi', 'Bookmarked'))
    try {
      const res = await createNote(book.id, { sectionIdx, highlightId: null, kind: 'bookmark', body })
      setNotes((prev) => prev.map((n) => (n.id === temp.id ? res.note : n)))
    } catch {
      setNotes((prev) => prev.filter((n) => n.id !== temp.id))
    }
  }

  /* ── tap-to-gloss ── */

  const onWord = (raw: string) => {
    if (Date.now() - lastSwipeAt.current < 350) return
    const ko = cleanWord(raw)
    if (!ko) return
    const g = detail?.glossary.find((x) => x.ko === ko || ko.startsWith(x.ko) || x.ko.startsWith(ko))
    let gloss = g?.gloss || ''
    let ro = g?.ro || ''
    if (!gloss) {
      const info = lookupKo(ko)
      if (info) {
        const active = lang === 'en' ? info.en : info.uz
        // only use a gloss written in the active language (never the other UI language's prose)
        if (active && (lang === 'en' ? !/[‘’ʻʼ]/.test(active) && /[A-Za-z]/.test(active) : true)) gloss = active
        if (!ro) ro = info.ro || ''
      }
    }
    let example = ''
    const firstPara = section?.content.split('\n\n').find((p) => p.includes(ko)) || ''
    if (firstPara) {
      const m = firstPara.match(new RegExp(`[^.!?\\n]*${ko.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.!?\\n]*[.!?]?`))
      example = (m?.[0] || firstPara).trim().slice(0, 220)
    }
    setWordSaved(false)
    setWord({ ko, raw, gloss, ro, example })
  }

  const saveWord = () => {
    if (!word || !book) return
    actions.addCustomWord({
      ko: word.ko,
      ro: word.ro,
      uz: word.gloss || word.ko,
      example_ko: word.example || section?.content.slice(0, 200) || '',
      example_uz: '',
      level: 2,
      unit: `reader:${book.id}:${sectionIdx}`,
    })
    setWordSaved(true)
    flash(pick('Kartochkaga qo‘shildi', 'Added to your cards'))
  }

  /* ── AI Study Bar ── */

  const runAi = async (kind: ReaderAiKind) => {
    if (!book || !section) return
    const cached = aiBySec[sectionIdx]?.[kind]
    if (cached) {
      setAiSheet({ kind, loading: false, error: '', payload: cached })
      return
    }
    setAiSheet({ kind, loading: true, error: '', payload: null })
    try {
      const res = await askReaderAi(book.id, { kind, sectionId: sectionIdx, lang, text: book.access_mode === 'pdf' ? section.content : undefined })
      setAiBySec((prev) => ({ ...prev, [sectionIdx]: { ...(prev[sectionIdx] || {}), [kind]: res.payload } }))
      setAiSheet({ kind, loading: false, error: '', payload: res.payload })
    } catch (e) {
      const err = e as { code?: string; message?: string }
      const msg =
        err.code === 'licence'
          ? pick('Bu kitob litsenziyasi AI mashqlariga ruxsat bermaydi.', 'This book’s licence does not allow AI study tools.')
          : err.code === 'unauthorized'
            ? pick('AI mashqlari uchun hisobingizga kiring.', 'Sign in to use AI study tools.')
            : err.code === 'ai_credits_exhausted'
              ? pick('Bugungi AI limiti tugadi.', 'Today’s AI limit is used up.')
              : String(err.message || pick('AI javob bera olmadi. Qayta urinib ko‘ring.', 'The AI could not answer. Try again.'))
      setAiSheet({ kind, loading: false, error: msg, payload: null })
    }
  }

  const addFlashcardsToSrs = (cards: { ko: string; gloss: string; example_ko: string; example_gloss: string }[]) => {
    if (!book) return
    let n = 0
    for (const c of cards) {
      const id = actions.addCustomWord({
        ko: c.ko,
        uz: c.gloss,
        example_ko: c.example_ko,
        example_uz: c.example_gloss,
        level: 2,
        unit: `reader:${book.id}:${sectionIdx}`,
      })
      if (id) n += 1
    }
    flash(
      pick(
        `${n} kartochka takrorlashga qo‘shildi`,
        `${n} cards added to review`,
      ),
    )
  }

  const saveSummaryNote = async (payload: any) => {
    if (!book) return
    const body = JSON.stringify({ summary: payload.summary, key_points: payload.key_points, vocab: payload.vocab })
    try {
      const res = await createNote(book.id, { sectionIdx, highlightId: null, kind: 'summary', body })
      setNotes((prev) => [res.note, ...prev])
      flash(pick('Xulosa saqlandi', 'Summary saved'))
    } catch (e) {
      if ((e as { code?: string }).code === 'unauthorized') flash(pick('Saqlash uchun hisobingizga kiring.', 'Sign in to save notes.'))
    }
  }

  /* ── PDF helpers ── */

  useEffect(() => {
    if (!isPdf || !pdf?.id) return
    let revoked = ''
    void fetchReaderPdfBlobUrl(pdf.id)
      .then((url) => {
        revoked = url
        setPdfUrl(url)
      })
      .catch(() => setPdfUrl(''))
    return () => {
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [isPdf, pdf?.id])

  const runOcr = async () => {
    if (!pdf) return
    setPdfBusy('ocr')
    try {
      await requestPdfOcr(pdf.id)
      await load()
      flash(pick('Matn aniqlandi', 'Text recognised'))
    } catch (e) {
      flash(String((e as { message?: string }).message || pick('OCR ishlamadi.', 'OCR failed.')))
    } finally {
      setPdfBusy('')
    }
  }

  const savePdfPaste = async () => {
    if (!pdf || !pdfPaste.trim()) return
    setPdfBusy('paste')
    try {
      await savePdfPageText(pdf.id, 1, pdfPaste.trim())
      setPdfPaste('')
      setShowPdfPaste(false)
      await load()
      flash(pick('Matn saqlandi', 'Text saved'))
    } catch {
      flash(pick('Saqlab bo‘lmadi.', 'Could not save.'))
    } finally {
      setPdfBusy('')
    }
  }

  /* ── v22 · Kindle-style pagination: the section flows into viewport-height CSS columns ── */

  const measurePages = useCallback(() => {
    const clip = pageClipRef.current
    const track = columnsRef.current
    if (!clip || !track) return
    const w = Math.round(clip.clientWidth)
    const h = Math.round(clip.clientHeight)
    if (w < 60 || h < 60) return
    const cur = metricsRef.current
    if (cur.w !== w || cur.h !== h) {
      // First apply the measured box (width/height/column-width) — the effect re-runs to count pages.
      metricsRef.current = { w, h }
      setMetrics({ w, h })
      return
    }
    const count = Math.max(1, Math.round((track.scrollWidth + PAGE_GAP) / (w + PAGE_GAP)))
    setPageCount((prev) => (prev === count ? prev : count))
    const pending = pendingPageRef.current
    if (pending === 'last') {
      pendingPageRef.current = null
      setPageIdx(Math.max(0, count - 1))
    } else if (typeof pending === 'number') {
      pendingPageRef.current = null
      setPageIdx(Math.max(0, Math.min(count - 1, pending)))
    } else {
      setPageIdx((prev) => Math.min(prev, count - 1))
    }
  }, [])

  useLayoutEffect(() => {
    if (!isPages) return
    const clip = pageClipRef.current
    if (!clip) return
    const run = () => measurePages()
    run()
    const ro = new ResizeObserver(run)
    ro.observe(clip)
    const t = window.setTimeout(run, 90)
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(run).catch(() => undefined)
    }
    return () => {
      window.clearTimeout(t)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPages, sectionIdx, fontScale, lineSpacing, face, metrics.w, metrics.h, highlights.length, loading, detail])

  // Estimated book-wide page position (Pages X / Y) from the measured chars-per-page of this section.
  const { pagesBefore, estTotalPages } = useMemo(() => {
    if (!isPages || sections.length === 0) return { pagesBefore: 0, estTotalPages: Math.max(1, pageCount) }
    const curLen = Math.max(1, (sections[sectionIdx]?.content || '').length)
    const charsPerPage = Math.max(40, curLen / Math.max(1, pageCount))
    let before = 0
    let after = 0
    for (let i = 0; i < sections.length; i++) {
      const len = Math.max(1, (sections[i]?.content || '').length)
      const est = i === sectionIdx ? Math.max(1, pageCount) : Math.max(1, Math.ceil(len / charsPerPage))
      if (i < sectionIdx) before += est
      else if (i > sectionIdx) after += est
    }
    return { pagesBefore: before, estTotalPages: Math.max(1, before + Math.max(1, pageCount) + after) }
  }, [isPages, sections, sectionIdx, pageCount])

  const safePage = Math.min(Math.max(0, pageIdx), Math.max(0, pageCount - 1))
  const bookPage = Math.min(estTotalPages, pagesBefore + safePage + 1)
  const pagePercent = isPages ? Math.max(0, Math.min(1, bookPage / Math.max(1, estTotalPages))) : 0
  const displayPercent = isPages ? pagePercent : percent
  const minutesLeft = Math.max(1, Math.ceil((book?.minutes || 1) * (1 - displayPercent)))
  const atBookStart = sectionIdx === 0 && safePage === 0
  const atBookEnd = sectionIdx + 1 >= total && safePage + 1 >= pageCount

  // Persist the page position in Pages mode (debounced like the scroll saver).
  useEffect(() => {
    if (!isPages || !book) return
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    const pct = Math.max(0, Math.min(1, bookPage / Math.max(1, estTotalPages)))
    saveTimer.current = window.setTimeout(() => persistProgress(sectionIdx, pct, false), 450)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPages, bookPage, estTotalPages, sectionIdx])

  const turnPage = (dir: 1 | -1) => {
    if (!isPages) return
    if (dir > 0) {
      if (safePage + 1 < pageCount) {
        setPageIdx(safePage + 1)
      } else if (sectionIdx + 1 < total) {
        pendingPageRef.current = 0
        goSection(sectionIdx + 1, false)
      } else {
        setPercent(1)
        persistProgress(sectionIdx, 1, true)
        flash(pick('Kitob tugadi', 'Book finished'))
      }
    } else if (safePage > 0) {
      setPageIdx(safePage - 1)
    } else if (sectionIdx > 0) {
      pendingPageRef.current = 'last'
      goSection(sectionIdx - 1, false)
    }
  }

  const onPageTouchStart = (e: React.TouchEvent) => {
    if (!isPages) return
    const tt = e.touches[0]
    if (tt) touchStartRef.current = { x: tt.clientX, y: tt.clientY }
  }

  const onPageTouchEnd = (e: React.TouchEvent) => {
    if (!isPages) return
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start) return
    const tt = e.changedTouches[0]
    if (!tt) return
    const dx = tt.clientX - start.x
    const dy = tt.clientY - start.y
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.2) return
    if (window.getSelection()?.toString().trim()) return
    lastSwipeAt.current = Date.now()
    turnPage(dx < 0 ? 1 : -1)
  }

  /* ── keyboard: ← / → page turn, Esc closes sheets ── */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (isPages) turnPage(1)
        else if (sectionIdx + 1 < total) goSection(sectionIdx + 1, false)
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (isPages) turnPage(-1)
        else if (sectionIdx > 0) goSection(sectionIdx - 1, false)
      } else if (e.key === 'Escape') {
        setAaOpen(false)
        setDrawer(null)
        setAiSheet(null)
        setWord(null)
        setActiveHl(null)
        setNoteCompose(null)
        setSelection(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPages, pageIdx, pageCount, sectionIdx, total, estTotalPages, pagesBefore])

  /* ── render ── */

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-canvas" data-testid="reader-loading">
        <BookOpenText size={28} className="text-accent" />
        <p className="t-secondary mt-3 text-ink2">{pick('Kitob yuklanmoqda…', 'Loading book…')}</p>
      </div>
    )
  }

  if (error || !detail || !book) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-canvas" data-testid="reader-error">
        <div className="mx-auto w-full max-w-[560px] px-6 pt-[calc(env(safe-area-inset-top)+12px)]">
          <button type="button" onClick={onBack} aria-label={pick('Orqaga', 'Back')} className="tap grid h-11 w-11 place-items-center rounded-full text-ink">
            <ArrowLeft size={20} />
          </button>
          <h1 className="t-title mt-4">{pick('Kitobni ochib bo‘lmadi', 'Could not open the book')}</h1>
          <p className="t-secondary mt-1 text-ink2">{error || pick('Qayta urinib ko‘ring.', 'Try again.')}</p>
          <button type="button" onClick={() => void load()} className="btn-quiet tap mt-4 min-h-[44px] px-4 text-[13px]">
            {pick('Qayta urinish', 'Retry')}
          </button>
        </div>
      </div>
    )
  }

  const bookmarked = notes.some((n) => n.kind === 'bookmark' && n.sectionIdx === sectionIdx)
  const sectionHighlights = highlights.filter((h) => h.sectionIdx === sectionIdx)
  const paragraphs = (section?.content || '').split(/\n\s*\n/).filter((p) => p.trim().length > 0)
  const pStarts: number[] = []
  {
    let acc = 0
    const raw = section?.content || ''
    for (const p of paragraphs) {
      const at = raw.indexOf(p, acc)
      pStarts.push(at >= 0 ? at : acc)
      acc = (at >= 0 ? at : acc) + p.length
    }
  }
  const highlightedIdsWithNotes = new Set(notes.filter((n) => n.highlightId).map((n) => n.highlightId))

  const glassBg = paper === 'night' ? 'rgba(18,22,31,0.88)' : paper === 'sepia' ? 'rgba(244,235,221,0.9)' : 'rgba(250,248,245,0.88)'

  const PAPER_SWATCH: Record<ReaderPaper, string> = { day: '#FAF8F5', sepia: '#F4EBDD', night: '#12161F' }

  const paperBtn = (p: ReaderPaper, uz: string, en: string) => (
    <button
      key={p}
      type="button"
      onClick={() => {
        setPaper(p)
        actions.setReaderTheme(p)
      }}
      aria-pressed={paper === p}
      data-testid={`paper-${p}`}
      className={cx(
        'tap inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[12px] border text-[12.5px] font-semibold',
        paper === p ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
      )}
    >
      <span
        aria-hidden
        className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
        style={{ background: PAPER_SWATCH[p] }}
      />
      {pick(uz, en)}
    </button>
  )

  const segCls = (on: boolean) =>
    cx(
      'tap inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-[10px] px-2 text-[12px] font-semibold transition-colors',
      on ? 'bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,.10)]' : 'text-ink2',
    )

  const appearancePanel = (
    <div className="space-y-4" data-testid="appearance-panel">
      {/* Paper — White / Sepia / Night */}
      <div>
        <p className="t-caption mb-1.5 font-semibold text-ink3">{pick('QOG‘OZ', 'PAPER')}</p>
        <div className="flex gap-2">
          {paperBtn('day', 'Oq', 'White')}
          {paperBtn('sepia', 'Sepiya', 'Sepia')}
          {paperBtn('night', 'Tun', 'Night')}
        </div>
      </div>

      {/* Font — Serif / Sans */}
      <div>
        <p className="t-caption mb-1.5 font-semibold text-ink3">{pick('SHRIFT', 'FONT')}</p>
        <div className="flex gap-1.5 rounded-[13px] bg-inset p-1">
          <button
            type="button"
            onClick={() => {
              setFace('serif')
              actions.setReaderFace('serif')
            }}
            aria-pressed={face === 'serif'}
            data-testid="font-serif"
            className={segCls(face === 'serif')}
          >
            <span style={{ fontFamily: READER_FONT.serif }}>Serif</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFace('sans')
              actions.setReaderFace('sans')
            }}
            aria-pressed={face === 'sans'}
            data-testid="font-sans"
            className={segCls(face === 'sans')}
          >
            <span style={{ fontFamily: READER_FONT.sans }}>Sans</span>
          </button>
        </div>
      </div>

      {/* Font size — A− / A+ */}
      <div>
        <p className="t-caption mb-1.5 font-semibold text-ink3">{pick('SHRIFT O‘LCHAMI', 'FONT SIZE')}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const n = Math.max(1, fontScale - 1) as 1 | 2 | 3 | 4
              setFontScale(n)
              actions.setReaderFont(n)
            }}
            disabled={fontScale <= 1}
            aria-label={pick('Shriftni kichraytirish', 'Decrease font size')}
            data-testid="font-down"
            className="tap h-11 flex-1 rounded-[12px] border border-hairline bg-card text-[15px] font-bold text-ink disabled:opacity-40"
          >
            A−
          </button>
          <span className="num w-16 text-center text-[13px] font-semibold text-ink2" data-testid="font-size-value">
            {FONT_PX[fontScale]}px
          </span>
          <button
            type="button"
            onClick={() => {
              const n = Math.min(4, fontScale + 1) as 1 | 2 | 3 | 4
              setFontScale(n)
              actions.setReaderFont(n)
            }}
            disabled={fontScale >= 4}
            aria-label={pick('Shriftni kattalashtirish', 'Increase font size')}
            data-testid="font-up"
            className="tap h-11 flex-1 rounded-[12px] border border-hairline bg-card text-[17px] font-bold text-ink disabled:opacity-40"
          >
            A+
          </button>
        </div>
      </div>

      {/* Line spacing — Compact / Normal / Relaxed */}
      <div>
        <p className="t-caption mb-1.5 font-semibold text-ink3">{pick('QATOR ORALIG‘I', 'LINE SPACING')}</p>
        <div className="flex gap-1.5 rounded-[13px] bg-inset p-1">
          {(
            [
              ['compact', pick('Zich', 'Compact')],
              ['normal', pick('Normal', 'Normal')],
              ['relaxed', pick('Keng', 'Relaxed')],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setLineSpacing(k)
                actions.setReaderLine(k)
              }}
              aria-pressed={lineSpacing === k}
              data-testid={`lh-${k}`}
              className={segCls(lineSpacing === k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Reading mode — Pages / Scroll */}
      <div>
        <p className="t-caption mb-1.5 font-semibold text-ink3">{pick('O‘QISH REJIMI', 'READING MODE')}</p>
        <div className="flex gap-1.5 rounded-[13px] bg-inset p-1">
          <button
            type="button"
            onClick={() => {
              setMode('pages')
              actions.setReaderMode('pages')
              setPageIdx(0)
              pendingPageRef.current = 0
            }}
            aria-pressed={mode === 'pages'}
            data-testid="mode-pages"
            className={segCls(mode === 'pages')}
          >
            <BookOpenText size={14} aria-hidden />
            {pick('Sahifa', 'Pages')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('scroll')
              actions.setReaderMode('scroll')
            }}
            aria-pressed={mode === 'scroll'}
            data-testid="mode-scroll"
            className={segCls(mode === 'scroll')}
          >
            <Layers size={14} aria-hidden />
            {pick('Varoq', 'Scroll')}
          </button>
        </div>
      </div>
    </div>
  )

  const licencePanel = (
    <div className="space-y-2 text-ink2" data-testid="licence-panel">
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip-grey px-2 py-[3px] text-[10.5px]">{licenseLabel(book.license_code)}</span>
        <span className="t-caption text-ink3" lang="ko">{book.title_ko}</span>
      </div>
      {book.attribution && <p className="t-caption leading-[17px]">{book.attribution}</p>}
      {book.source_url && (
        <a href={book.source_url} target="_blank" rel="noopener noreferrer" className="t-caption inline-flex items-center gap-1 font-semibold text-accent">
          {pick('Manba', 'Source')} <ExternalLink size={12} />
        </a>
      )}
      {!canAi && !isLink && (
        <p className="t-caption leading-[17px] text-ink3">
          {pick('Litsenziya: faqat o‘qish (o‘zgartirishga yo‘l qo‘yilmaydi).', 'Licence: read only (no changes or AI derivatives allowed).')}
        </p>
      )}
    </div>
  )

  const tocList = (
    <div className="space-y-1" data-testid="toc-list">
      {sections.map((sec) => {
        const on = sec.idx === sectionIdx
        return (
          <button
            key={sec.idx}
            type="button"
            onClick={() => {
              goSection(sec.idx, false)
              setDrawer(null)
            }}
            data-testid={`toc-item-${sec.idx}`}
            className={cx(
              'tap flex min-h-[44px] w-full items-center gap-2 rounded-[12px] px-3 py-2 text-left text-[13px]',
              on ? 'bg-accentSoft font-semibold text-accent' : 'text-ink2 hover:bg-inset',
            )}
          >
            <span className="num w-6 shrink-0 text-[11px] text-ink3">{sec.idx + 1}</span>
            <span className="min-w-0 flex-1 truncate" lang={/[가-힣]/.test(sec.title) ? 'ko' : undefined}>{sec.title}</span>
            {highlights.some((h) => h.sectionIdx === sec.idx) && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden />}
          </button>
        )
      })}
    </div>
  )

  const highlightsList = (
    <div className="space-y-2" data-testid="highlights-list">
      {sectionHighlightsAll(highlights).length === 0 && (
        <p className="t-secondary text-ink2">{pick('Hali belgi yo‘q — matndan bo‘lak tanlab, rang bering.', 'No highlights yet — select text and pick a colour.')}</p>
      )}
      {sectionHighlightsAll(highlights).map((h) => (
        <div key={h.id} className="flex items-start gap-2 rounded-[12px] border border-hairline bg-card p-2.5">
          <button
            type="button"
            onClick={() => {
              goSection(h.sectionIdx, false)
              setDrawer(null)
            }}
            className="tap min-w-0 flex-1 text-left"
          >
            <span className="mb-1 block h-2 w-2 rounded-full" style={{ background: highlightBackground(h.color, false) }} />
            <span className="t-secondary line-clamp-3 block" lang="ko">{h.quote}</span>
            <span className="t-caption mt-1 block text-ink3">
              {pick('Bo‘lim', 'Section')} {h.sectionIdx + 1}
              {highlightedIdsWithNotes.has(h.id) ? pick(' · izohli', ' · with note') : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void removeHighlight(h)}
            aria-label={pick('Belgini o‘chirish', 'Delete highlight')}
            className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  )

  const contentLang = lang === 'en' && book.lang_mode === 'ko-en' && book.source === 'kimchi' ? 'en' : 'ko'
  const onMarkClick = (h: BookHighlight) => {
    setActiveHl(h)
    setHlNote('')
    setWord(null)
  }
  const renderedParagraphs = paragraphs.map((p, i) => (
    <p key={i} className="reader-p" data-testid={`reader-p-${i}`}>
      {renderMarked(p, pStarts[i] ?? 0, highlights, night, onWord, onMarkClick)}
    </p>
  ))
  const introDuplicatesDescription = sectionIdx === 0 && Boolean(book?.description) && section?.intro?.trim() === book?.description?.trim()
  const introAside = section?.intro && !introDuplicatesDescription ? (
    <aside
      className="mb-5 rounded-[14px] border-l-[3px] px-3.5 py-2.5 text-[13px] leading-[20px]"
      style={{
        borderColor: paper === 'night' ? '#38B2AC' : '#1E6F73',
        background: paper === 'night' ? 'rgba(56,178,172,0.08)' : paper === 'sepia' ? 'rgba(42,36,27,0.05)' : 'rgba(30,111,115,0.06)',
        color: paperCfg.ink2,
      }}
      data-testid="reader-intro"
    >
      {section.intro}
    </aside>
  ) : null

  const notesList = (
    <div className="space-y-2" data-testid="notes-list">
      {notes.length === 0 && (
        <p className="t-secondary text-ink2">{pick('Hali izoh yo‘q — belgi yoki matn tanlab izoh qo‘shing.', 'No notes yet — add one from a highlight or a selection.')}</p>
      )}
      {notes.map((n) => (
        <div key={n.id} className="rounded-[12px] border border-hairline bg-card p-2.5" data-testid={`note-${n.id}`}>
          <div className="flex items-center gap-2">
            <span className="chip-grey px-2 py-[2px] text-[10px]">
              {n.kind === 'summary' ? pick('Xulosa', 'Summary') : n.kind === 'bookmark' ? pick('Belgi', 'Bookmark') : pick('Izoh', 'Note')}
            </span>
            <button
              type="button"
              onClick={() => {
                goSection(n.sectionIdx, false)
                setDrawer(null)
              }}
              className="t-caption min-w-0 flex-1 truncate text-left font-semibold text-accent"
            >
              {pick('Bo‘lim', 'Section')} {n.sectionIdx + 1}
            </button>
            <button
              type="button"
              onClick={() => void removeNote(n)}
              aria-label={pick('Izohni o‘chirish', 'Delete note')}
              className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <NoteBody note={n} />
        </div>
      ))}
    </div>
  )

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden"
      style={{ background: paperCfg.bg, color: paperCfg.ink }}
      data-testid="reader-screen"
      data-paper={paper}
      data-mode={mode}
      data-lang={lang}
      data-book={book.id}
    >
      {/* Auto-hiding top bar (glass surface 1 of 2) */}
      <header
        className={cx(
          'reader-glass absolute inset-x-0 top-0 z-30 border-b transition-transform duration-300',
          chromeVisible ? 'translate-y-0' : '-translate-y-full',
        )}
        style={{ background: glassBg, borderColor: paperCfg.hairline, paddingTop: 'env(safe-area-inset-top)' }}
        data-testid="reader-topbar"
      >
        <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-1 px-2 sm:px-4">
          <button
            type="button"
            onClick={onBack}
            aria-label={pick('Orqaga', 'Back')}
            data-testid="reader-back"
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full active:bg-black/5"
            style={{ color: paperCfg.ink }}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-bold leading-[19px]" lang="ko">{book.title_ko}</p>
            <p className="t-caption num truncate" style={{ color: paperCfg.ink2 }}>
              L{book.level} · {Math.min(total, sectionIdx + 1)}/{total} · {Math.round(displayPercent * 100)}%
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDrawer(null)
              setAaOpen((v) => !v)
            }}
            aria-label={pick('Ko‘rinish', 'Appearance')}
            aria-expanded={aaOpen}
            data-testid="reader-appearance-btn"
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-[15px] font-bold active:bg-black/5"
            style={{ color: aaOpen ? (paper === 'night' ? '#38B2AC' : '#1E6F73') : paperCfg.ink2 }}
          >
            Aa
          </button>
          <button
            type="button"
            onClick={() => void toggleBookmark()}
            aria-label={bookmarked ? pick('Belgini olib tashlash', 'Remove bookmark') : pick('Belgi qo‘yish', 'Bookmark')}
            aria-pressed={bookmarked}
            data-testid="reader-bookmark-btn"
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full active:bg-black/5"
            style={{ color: bookmarked ? '#C9A227' : paperCfg.ink2 }}
          >
            <Bookmark size={19} fill={bookmarked ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => {
              setAaOpen(false)
              setDrawer('toc')
            }}
            aria-label={pick('Mundarija va izohlar', 'Contents and notes')}
            data-testid="reader-menu-btn"
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full active:bg-black/5"
            style={{ color: paperCfg.ink2 }}
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
        <div className="h-[3px] w-full" style={{ background: paperCfg.hairline }} aria-hidden>
          <div className="h-full" style={{ width: `${Math.max(2, Math.round(displayPercent * 100))}%`, background: paper === 'night' ? '#38B2AC' : '#1E6F73', transition: 'width 200ms linear' }} data-testid="reader-progress-bar" />
        </div>
      </header>

      {/* v22 · Aa appearance popover (Kindle controls) — anchored under the top bar */}
      <AnimatePresence>
        {aaOpen && (
          <>
            <motion.div
              key="aa-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAaOpen(false)}
              className="fixed inset-0 z-[34] bg-black/10"
              aria-hidden
            />
            <motion.section
              key="aa-popover"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+60px)] z-[46] mx-auto w-auto max-w-[420px] rounded-card border border-hairline bg-card p-3.5 text-ink shadow-lift sm:left-auto sm:right-4 sm:mx-0 sm:w-[360px]"
              data-testid="aa-popover"
              role="dialog"
              aria-label={pick('Ko‘rinish', 'Appearance')}
            >
              {appearancePanel}
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* Reading area — paginated Pages (default) or continuous Scroll */}
      <div
        ref={scrollRef}
        onScroll={isPages ? undefined : onScroll}
        className={cx('flex-1', isPages ? 'overflow-hidden' : 'overflow-y-auto')}
        data-testid={isPages ? 'reader-pages-wrap' : 'reader-scroll'}
      >
        <div
          className={cx(
            'mx-auto grid w-full max-w-[1240px] grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,680px)_280px]',
            isPages
              ? 'h-full px-0 pb-[calc(env(safe-area-inset-bottom)+68px)] pt-[calc(env(safe-area-inset-top)+64px)] lg:px-6 lg:pb-4'
              : 'px-5 pb-[calc(env(safe-area-inset-bottom)+150px)] pt-[calc(env(safe-area-inset-top)+76px)] sm:px-6 lg:pb-16',
          )}
        >

          {/* LEFT rail (desktop): ToC / Highlights / Notes */}
          <aside className={cx('hidden lg:block', isPages && 'min-h-0 overflow-y-auto')} data-testid="reader-left-rail">
            <div className="sticky top-[88px] max-h-[calc(100dvh-120px)] overflow-y-auto pr-1">
              <div className="mb-2 flex rounded-full bg-inset p-1 text-[12px]">
                {(['toc', 'highlights', 'notes'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRailTab(t)}
                    className={cx('tap min-h-[36px] flex-1 rounded-full px-1 font-semibold', railTab === t ? 'bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,.10)]' : 'text-ink2')}
                  >
                    {t === 'toc' ? pick('Mundarija', 'Contents') : t === 'highlights' ? pick('Belgilar', 'Highlights') : pick('Izohlar', 'Notes')}
                  </button>
                ))}
              </div>
              {railTab === 'toc' && tocList}
              {railTab === 'highlights' && highlightsList}
              {railTab === 'notes' && notesList}
            </div>
          </aside>

          {/* CENTER reading column */}
          <article className={cx('mx-auto w-full min-w-0 max-w-[680px]', isPages && 'flex h-full min-h-0 flex-col')}>
            {/* Link-only book info */}
            {isLink && (
              <div className="card p-5" data-testid="reader-link-card">
                <h1 className="t-title" lang="ko">{book.title_ko}</h1>
                <p className="t-secondary mt-1 text-ink2">{book.title !== book.title_ko ? book.title : book.author}</p>
                {book.description && <p className="t-body mt-3 text-ink2">{book.description}</p>}
                <div className="mt-4">{licencePanel}</div>
                <a href={book.external_url || book.source_url} target="_blank" rel="noopener noreferrer" className="btn-primary tap mt-4 min-h-[48px] text-[14px]">
                  <ExternalLink size={16} /> {pick('Rasmiy saytda ochish', 'Open on the official site')}
                </a>
              </div>
            )}

            {/* PDF reader when the PDF has no extracted text yet */}
            {isPdf && sections.length === 0 && !isLink && (
              <div className="space-y-4" data-testid="reader-pdf-empty">
                <div>
                  <h1 className="t-[22px] text-[22px] font-bold leading-[28px]" lang="ko">{book.title_ko}</h1>
                  <p className="t-caption mt-1 text-ink3">
                    {pick('Shaxsiy PDF · faqat siz ko‘rasiz', 'Private PDF · only you can see it')}
                  </p>
                </div>
                {pdfUrl ? (
                  <iframe src={pdfUrl} title={book.title_ko} className="h-[68vh] w-full rounded-[13px] border border-hairline bg-white" data-testid="reader-pdf-frame" />
                ) : (
                  <div className="card p-5 text-center">
                    <FileText size={22} className="mx-auto text-ink3" />
                    <p className="t-secondary mt-2 text-ink2">{pick('PDF ko‘rsatilmoqda…', 'Opening PDF…')}</p>
                  </div>
                )}
                <div className="card p-4">
                  <p className="t-headline">{pick('AI uchun matn qo‘shing', 'Add text for AI study tools')}</p>
                  <p className="t-caption mt-1 text-ink3">
                    {pick('Sahifa matnini nusxalab qo‘ying yoki OCR orqali aniqlang.', 'Paste the page text or run OCR on the PDF.')}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={pdfBusy === 'ocr'} onClick={() => void runOcr()} data-testid="pdf-ocr-btn" className="btn-quiet tap min-h-[44px] px-4 text-[13px] disabled:opacity-50">
                      {pdfBusy === 'ocr' ? pick('Aniqlanmoqda…', 'Recognising…') : pick('Matnni aniqlash (OCR)', 'Recognise text (OCR)')}
                    </button>
                    <button type="button" onClick={() => setShowPdfPaste((v) => !v)} data-testid="pdf-paste-toggle" className="btn-quiet tap min-h-[44px] px-4 text-[13px]">
                      {pick('Matnni qo‘lda qo‘shish', 'Paste text manually')}
                    </button>
                  </div>
                  {showPdfPaste && (
                    <div className="mt-3">
                      <textarea
                        value={pdfPaste}
                        onChange={(e) => setPdfPaste(e.target.value)}
                        rows={5}
                        placeholder={pick('PDF sahifasidagi matnni shu yerga qo‘ying…', 'Paste the text of a PDF page here…')}
                        data-testid="pdf-paste-input"
                        className="field min-h-[120px]"
                      />
                      <button type="button" disabled={pdfBusy === 'paste' || !pdfPaste.trim()} onClick={() => void savePdfPaste()} data-testid="pdf-paste-save" className="btn-primary tap mt-2 min-h-[44px] text-[13px] disabled:opacity-50">
                        {pick('Saqlash', 'Save')}
                      </button>
                    </div>
                  )}
                </div>
                <div>{licencePanel}</div>
              </div>
            )}

            {/* Hosted / OCR'd / private-text reading view */}
            {!isLink && section && (
              isPages ? (
                /* ── v22 · Kindle-style paginated pages (default) ── */
                <div className="flex h-full min-h-0 flex-col" data-testid="reader-pages" data-page={safePage + 1} data-pages={pageCount}>
                  <div
                    ref={pageOuterRef}
                    className="relative flex min-h-0 flex-1 overflow-hidden px-11 lg:px-0"
                    onTouchStart={onPageTouchStart}
                    onTouchEnd={onPageTouchEnd}
                    data-testid="page-outer"
                  >
                    <div ref={pageClipRef} className="relative min-h-0 min-w-0 flex-1 overflow-hidden" data-testid="page-clip">
                      <div
                        ref={(el) => {
                          columnsRef.current = el
                          contentRef.current = el
                        }}
                        className="reader-prose reader-flow select-text"
                        style={{
                          width: metrics.w || '100%',
                          height: metrics.h || '100%',
                          columnWidth: metrics.w || undefined,
                          columnGap: PAGE_GAP,
                          columnFill: 'auto',
                          transform: `translate3d(-${safePage * (metrics.w + PAGE_GAP)}px, 0, 0)`,
                          transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
                          willChange: 'transform',
                          ['--reader-fs' as string]: `${FONT_PX[fontScale]}px`,
                          ['--reader-lh' as string]: String(LINE_HEIGHT[lineSpacing]),
                          ['--reader-font' as string]: READER_FONT[face],
                          color: paperCfg.ink,
                        }}
                        onMouseUp={captureSelection}
                        onTouchEnd={captureSelection}
                        data-testid="reader-content"
                        data-mode="pages"
                        lang={contentLang}
                      >
                        <div className="mb-4" data-testid="reader-flow-head">
                          {sectionIdx === 0 && (
                            <div className="mb-5">
                              <p className="t-micro" style={{ color: paperCfg.ink2 }}>
                                {pick('IQRA KUTUBXONASI', 'IQRA LIBRARY')} · L{book.level}
                              </p>
                              <h1
                                className="mt-1 font-extrabold tracking-[-0.03em]"
                                style={{ fontSize: 'calc(var(--reader-fs, 17px) * 1.6)', lineHeight: 1.24 }}
                                lang="ko"
                                data-testid="reader-title"
                              >
                                {book.title_ko}
                              </h1>
                              <p className="mt-1.5 text-[14px] leading-[20px]" style={{ color: paperCfg.ink2 }}>
                                {book.author}
                                {book.title !== book.title_ko ? ` · ${book.title}` : ''}
                              </p>
                              {book.description && (
                                <p className="mt-3 text-[14.5px] leading-[23px]" style={{ color: paperCfg.ink2 }} data-testid="reader-description">
                                  {book.description}
                                </p>
                              )}
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <span className="t-micro" style={{ color: paperCfg.ink2 }}>
                              {section.title}
                            </span>
                            <span className="h-px flex-1" style={{ background: paperCfg.hairline }} aria-hidden />
                            <span className="t-caption num" style={{ color: paperCfg.ink2 }}>
                              {sectionIdx + 1}/{total}
                            </span>
                          </div>
                        </div>
                        {introAside}
                        {renderedParagraphs}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => turnPage(-1)}
                      disabled={atBookStart}
                      aria-label={pick('Oldingi sahifa', 'Previous page')}
                      data-testid="page-edge-prev"
                      className="absolute inset-y-0 left-0 z-10 w-11 active:bg-black/[0.03] disabled:opacity-0 lg:hidden"
                    />
                    <button
                      type="button"
                      onClick={() => turnPage(1)}
                      disabled={atBookEnd}
                      aria-label={pick('Keyingi sahifa', 'Next page')}
                      data-testid="page-edge-next"
                      className="absolute inset-y-0 right-0 z-10 w-11 active:bg-black/[0.03] disabled:opacity-0 lg:hidden"
                    />
                  </div>
                  <footer
                    className="flex h-11 shrink-0 items-center justify-center gap-0.5"
                    data-testid="page-footer"
                    style={{ color: paperCfg.ink2 }}
                  >
                    <button
                      type="button"
                      onClick={() => turnPage(-1)}
                      disabled={atBookStart}
                      aria-label={pick('Oldingi sahifa', 'Previous page')}
                      data-testid="page-prev"
                      className="tap grid h-11 w-11 place-items-center rounded-full active:bg-black/5 disabled:opacity-30"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span className="num px-1 text-center text-[12px] font-medium tabular-nums" data-testid="page-indicator">
                      {pick(`Sahifa ${bookPage} / ${estTotalPages}`, `Page ${bookPage} / ${estTotalPages}`)}
                      <span className="opacity-70"> · {pick(`~${minutesLeft} daqiqa qoldi`, `~${minutesLeft} min left`)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => turnPage(1)}
                      disabled={atBookEnd}
                      aria-label={pick('Keyingi sahifa', 'Next page')}
                      data-testid="page-next"
                      className="tap grid h-11 w-11 place-items-center rounded-full active:bg-black/5 disabled:opacity-30"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </footer>
                </div>
              ) : (
                /* ── Scroll mode (Varoq) ── */
                <div>
                  {/* Book heading on first section */}
                  {sectionIdx === 0 && (
                    <div className="mb-6">
                      <p className="t-micro" style={{ color: paperCfg.ink2 }}>
                        {pick('IQRA KUTUBXONASI', 'IQRA LIBRARY')} · L{book.level}
                      </p>
                      <h1 className="mt-1 text-[28px] font-extrabold leading-[35px] tracking-[-0.03em]" lang="ko" data-testid="reader-title">
                        {book.title_ko}
                      </h1>
                      <p className="t-secondary mt-1.5" style={{ color: paperCfg.ink2 }}>
                        {book.author}
                        {book.title !== book.title_ko ? ` · ${book.title}` : ''}
                      </p>
                      {book.description && (
                        <p className="t-body mt-3 leading-[24px]" style={{ color: paperCfg.ink2 }} data-testid="reader-description">
                          {book.description}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mb-3 flex items-center gap-2">
                    <span className="t-micro" style={{ color: paperCfg.ink2 }}>
                      {section.title}
                    </span>
                    <span className="h-px flex-1" style={{ background: paperCfg.hairline }} aria-hidden />
                    <span className="t-caption num" style={{ color: paperCfg.ink2 }}>
                      {sectionIdx + 1}/{total}
                    </span>
                  </div>

                  {introAside}

                  <div
                    ref={contentRef}
                    className="reader-prose select-text"
                    style={{
                      ['--reader-fs' as string]: `${FONT_PX[fontScale]}px`,
                      ['--reader-lh' as string]: String(LINE_HEIGHT[lineSpacing]),
                      ['--reader-font' as string]: READER_FONT[face],
                    }}
                    onMouseUp={captureSelection}
                    onTouchEnd={captureSelection}
                    data-testid="reader-content"
                    data-mode="scroll"
                    lang={contentLang}
                  >
                    {renderedParagraphs}
                  </div>

                  {sectionHighlights.length === 0 && sectionIdx === 0 && (
                    <p className="t-caption mt-5" style={{ color: paperCfg.ink2 }}>
                      {pick('So‘zga bosing — tarjima, talaffuz va kartochka. Matnni belgilasangiz — rang va izoh.', 'Tap a word for its gloss, sound and flashcard. Select text to highlight it and add a note.')}
                    </p>
                  )}

                  {/* Prev / Next */}
                  <nav className="mt-8 flex items-center justify-between gap-3" data-testid="reader-pager">
                    <button
                      type="button"
                      disabled={sectionIdx === 0}
                      onClick={() => goSection(sectionIdx - 1, false)}
                      data-testid="reader-prev"
                      className="tap inline-flex h-11 items-center gap-1 rounded-full border px-4 text-[13px] font-semibold disabled:opacity-35"
                      style={{ borderColor: paperCfg.hairline, color: paperCfg.ink }}
                    >
                      <ChevronLeft size={16} /> {pick('Oldingi', 'Previous')}
                    </button>
                    {sectionIdx + 1 < total ? (
                      <button
                        type="button"
                        onClick={() => goSection(sectionIdx + 1, false)}
                        data-testid="reader-next"
                        className="tap inline-flex h-11 items-center gap-1 rounded-full px-4 text-[13px] font-bold text-white"
                        style={{ background: paper === 'night' ? '#2F9E97' : '#1E6F73' }}
                      >
                        {pick('Keyingi', 'Next')} <ChevronRight size={16} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => goSection(total - 1, true)}
                        data-testid="reader-finish"
                        className="tap inline-flex h-11 items-center gap-1 rounded-full bg-good px-4 text-[13px] font-bold text-white"
                      >
                        <Check size={16} /> {pick('Tugatish', 'Finish')}
                      </button>
                    )}
                  </nav>
                </div>
              )
            )}
          </article>

          {/* RIGHT rail (desktop): appearance + glossary + AI study tools */}
          <aside className={cx('hidden lg:block', isPages && 'min-h-0 overflow-y-auto')} data-testid="reader-right-rail">
            <div className="sticky top-[88px] space-y-4">
              <div className="card p-3.5">{appearancePanel}</div>
              {detail.glossary.length > 0 && (
                <div className="card p-3.5" data-testid="reader-glossary-rail">
                  <p className="t-micro mb-2 text-ink3">{pick('LUG‘AT', 'GLOSSARY')}</p>
                  <div className="max-h-[210px] space-y-1 overflow-y-auto pr-1">
                    {detail.glossary.map((g, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          const first = detail.glossary[i]
                          onWord(first.ko)
                        }}
                        className="tap flex min-h-[36px] w-full items-center gap-2 rounded-[10px] px-2 text-left hover:bg-inset"
                      >
                        <span className="text-[13.5px] font-semibold text-ink" lang="ko">{g.ko}</span>
                        <span className="t-caption min-w-0 flex-1 truncate text-ink2">{g.gloss}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {canAi && section && (
                <div className="card p-3.5" data-testid="reader-ai-rail">
                  <p className="t-micro mb-2 text-ink3">{pick('AI O‘QUV', 'AI STUDY')}</p>
                  <div className="space-y-2">
                    <AiButton kind="summary" onRun={runAi} label={pick('Xulosa', 'Summary')} sub={pick('Asosiy fikr va lug‘at', 'Main idea and vocabulary')} icon={<Star size={16} />} />
                    <AiButton kind="flashcards" onRun={runAi} label={pick('Kartochkalar', 'Flashcards')} sub={pick('SRS to‘plamiga qo‘shish', 'Add to your SRS deck')} icon={<Layers size={16} />} />
                    <AiButton kind="exercises" onRun={runAi} label={pick('Mashqlar', 'Exercises')} sub={pick('5 savol · darhol tekshirish', '5 questions · instant check')} icon={<PenLine size={16} />} />
                  </div>
                </div>
              )}
              <div className="card p-3.5">{licencePanel}</div>
            </div>
          </aside>
        </div>
      </div>

      {/* Floating selection toolbar */}
      <AnimatePresence>
        {selection && (
          <motion.div
            key="sel-bar"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-40 mx-auto max-w-[430px] lg:bottom-6"
            data-testid="selection-toolbar"
            role="toolbar"
            aria-label={pick('Belgilash', 'Highlight')}
          >
            <div className="glassbar flex items-center gap-1 rounded-[20px] border border-hairline p-1.5 shadow-lift">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => void addHighlight(c.key)}
                  aria-label={pick(c.uz, c.en)}
                  data-testid={`hl-color-${c.key}`}
                  className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full active:scale-90"
                >
                  <span className="h-6 w-6 rounded-full border border-black/10" style={{ background: `rgb(${c.rgb})` }} />
                </button>
              ))}
              <span className="mx-0.5 h-7 w-px bg-hairline" aria-hidden />
              <button type="button" onClick={() => openNoteCompose('sage')} data-testid="sel-note-btn" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset" aria-label={pick('Izoh', 'Note')}>
                <StickyNote size={18} />
              </button>
              <button type="button" onClick={() => playKo(selection.quote)} data-testid="sel-listen-btn" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset" aria-label={pick('Tinglash', 'Listen')}>
                <Volume2 size={18} />
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(selection.quote).catch(() => undefined)
                  flash(pick('Nusxalandi', 'Copied'))
                  clearSelection()
                }}
                data-testid="sel-copy-btn"
                className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
                aria-label={pick('Nusxa', 'Copy')}
              >
                <Copy size={17} />
              </button>
              <button type="button" onClick={clearSelection} data-testid="sel-cancel-btn" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset" aria-label={pick('Bekor qilish', 'Cancel')}>
                <X size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom AI Study Bar (mobile/tablet) — glass surface 2 of 2 */}
      {canAi && section && (
        <div
          className="reader-glass fixed inset-x-0 bottom-0 z-30 border-t px-3 pb-[calc(env(safe-area-inset-bottom)+8px)] pt-2 lg:hidden"
          style={{ background: glassBg, borderColor: paperCfg.hairline }}
          data-testid="reader-ai-bar"
        >
          <div className="mx-auto flex max-w-[560px] items-center gap-2">
            <AiBarButton kind="summary" onRun={runAi} label={pick('Xulosa', 'Summary')} icon={<Star size={17} />} ink={paperCfg.ink} />
            <AiBarButton kind="flashcards" onRun={runAi} label={pick('Kartochkalar', 'Flashcards')} icon={<Layers size={17} />} ink={paperCfg.ink} />
            <AiBarButton kind="exercises" onRun={runAi} label={pick('Mashqlar', 'Exercises')} icon={<PenLine size={17} />} ink={paperCfg.ink} />
          </div>
        </div>
      )}
      {!canAi && !isLink && section && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] lg:hidden" data-testid="reader-licence-caption">
          <p className="chip-grey max-w-[420px] text-center text-[11px] leading-[15px]">
            {pick('Litsenziya: faqat o‘qish (AI va o‘zgartirishga yo‘l qo‘yilmaydi).', 'Licence: read only (no AI or changes allowed).')}
          </p>
        </div>
      )}

      {/* Word gloss sheet */}
      <AnimatePresence>
        {word && (
          <motion.div
            key="word-sheet"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-50 mx-auto max-w-[430px] lg:bottom-6"
            data-testid="word-sheet"
            role="dialog"
            aria-label={word.ko}
          >
            <div className="glassbar rounded-[20px] border border-hairline p-4 shadow-lift">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[22px] font-extrabold leading-[28px] text-ink" lang="ko">{word.ko}</p>
                  {word.ro && <p className="t-caption text-ink3">[{word.ro}]</p>}
                  <p className="t-secondary mt-1 font-semibold text-ink" data-testid="word-gloss">
                    {word.gloss || pick('Bu so‘z lug‘atda hozircha yo‘q — baribir kartochkaga qo‘shishingiz mumkin.', 'Not in this book’s glossary yet — you can still add it to your cards.')}
                  </p>
                  {word.example && (
                    <p className="t-caption mt-1.5 line-clamp-2 text-ink2" lang="ko">{word.example}</p>
                  )}
                </div>
                <button type="button" onClick={() => setWord(null)} aria-label={pick('Yopish', 'Close')} data-testid="word-close" className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full bg-inset text-ink2">
                  <X size={15} />
                </button>
              </div>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void playKo(word.ko)} data-testid="word-listen" className="btn-quiet tap h-11 min-h-0 px-3.5 text-[12.5px]">
                  <Volume2 size={15} className="text-accent" /> {pick('Eshitish', 'Listen')}
                </button>
                <button
                  type="button"
                  onClick={saveWord}
                  disabled={wordSaved}
                  data-testid="word-add-srs"
                  className={cx(
                    'tap inline-flex h-11 min-h-0 flex-1 items-center justify-center gap-1.5 rounded-btn px-3.5 text-[12.5px] font-bold',
                    wordSaved ? 'bg-goodSoft text-good' : 'bg-accent text-white',
                  )}
                >
                  {wordSaved ? <Check size={15} /> : <Layers size={15} />}
                  {wordSaved ? pick('Kartochkaga qo‘shildi ✓', 'Added to cards ✓') : pick('Kartochkaga qo‘shish', 'Add to SRS deck')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Highlight detail + inline note sheet */}
      <AnimatePresence>
        {activeHl && (
          <SheetShell onClose={() => setActiveHl(null)} testId="highlight-sheet" title={pick('Belgi va izoh', 'Highlight and note')}>
            <div className="flex items-start gap-2 rounded-[12px] border border-hairline bg-inset p-3">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: highlightBackground(activeHl.color, false) }} />
              <p className="t-secondary min-w-0 flex-1" lang="ko">{activeHl.quote}</p>
            </div>
            <div className="mt-3">
              <textarea
                value={hlNote}
                onChange={(e) => setHlNote(e.target.value)}
                rows={3}
                placeholder={pick('Bu belgi haqida izohingiz…', 'Your note about this highlight…')}
                data-testid="highlight-note-input"
                className="field"
              />
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={!hlNote.trim()} onClick={() => void addHighlightNote()} data-testid="highlight-note-save" className="btn-primary tap h-11 min-h-0 flex-1 text-[13px] disabled:opacity-50">
                  {pick('Izohni saqlash', 'Save note')}
                </button>
                <button type="button" onClick={() => void removeHighlight(activeHl)} data-testid="highlight-delete" className="btn-quiet tap h-11 min-h-0 px-3.5 text-[13px] text-bad">
                  <Trash2 size={15} /> {pick('O‘chirish', 'Delete')}
                </button>
              </div>
            </div>
            {notes.filter((n) => n.highlightId === activeHl.id).length > 0 && (
              <div className="mt-3 space-y-2">
                {notes
                  .filter((n) => n.highlightId === activeHl.id)
                  .map((n) => (
                    <div key={n.id} className="rounded-[12px] border border-hairline bg-card p-2.5">
                      <NoteBody note={n} />
                    </div>
                  ))}
              </div>
            )}
          </SheetShell>
        )}
      </AnimatePresence>

      {/* Compose note for a fresh selection */}
      <AnimatePresence>
        {noteCompose && (
          <SheetShell onClose={() => setNoteCompose(null)} testId="note-compose-sheet" title={pick('Izoh qo‘shish', 'Add note')}>
            <p className="t-secondary line-clamp-3 rounded-[12px] bg-inset p-3" lang="ko">{noteCompose.quote}</p>
            <div className="mt-3 flex gap-2">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setNoteCompose({ ...noteCompose, color: c.key })}
                  aria-label={pick(c.uz, c.en)}
                  aria-pressed={noteCompose.color === c.key}
                  className={cx('tap grid h-11 w-11 place-items-center rounded-full border-2', noteCompose.color === c.key ? 'border-ink' : 'border-transparent')}
                >
                  <span className="h-6 w-6 rounded-full" style={{ background: `rgb(${c.rgb})` }} />
                </button>
              ))}
            </div>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={3}
              autoFocus
              placeholder={pick('Izohingizni yozing…', 'Write your note…')}
              data-testid="note-compose-input"
              className="field mt-3"
            />
            <button type="button" disabled={!noteText.trim()} onClick={() => void saveCompose()} data-testid="note-compose-save" className="btn-primary tap mt-3 h-11 min-h-0 text-[13px] disabled:opacity-50">
              {pick('Saqlash', 'Save')}
            </button>
          </SheetShell>
        )}
      </AnimatePresence>

      {/* Drawer (mobile/tablet): ToC / Highlights / Notes / Appearance / Licence */}
      <AnimatePresence>
        {drawer && (
          <SheetShell
            onClose={() => setDrawer(null)}
            testId="reader-drawer"
            title={
              drawer === 'toc' ? pick('Mundarija', 'Contents') : drawer === 'highlights' ? pick('Belgilar', 'Highlights') : drawer === 'notes' ? pick('Izohlar', 'Notes') : drawer === 'appearance' ? pick('Ko‘rinish', 'Appearance') : pick('Litsenziya', 'Licence')
            }
          >
            <div className="lg:hidden">
              <div className="scrollbar-none mb-3 flex gap-1.5 overflow-x-auto pb-1" data-testid="drawer-tabs">
                {(
                  [
                    ['toc', pick('Mundarija', 'ToC')],
                    ['highlights', pick('Belgilar', 'Highlights')],
                    ['notes', pick('Izohlar', 'Notes')],
                    ['appearance', pick('Ko‘rinish', 'Appearance')],
                    ['info', pick('Litsenziya', 'Licence')],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDrawer(k)}
                    data-testid={`drawer-tab-${k}`}
                    className={cx(
                      'tap h-11 shrink-0 rounded-full px-3.5 text-[12.5px] font-semibold',
                      drawer === k ? 'bg-accent text-white' : 'bg-inset text-ink2',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {drawer === 'toc' && <div className="lg:hidden">{tocList}</div>}
            {drawer === 'highlights' && <div className="lg:hidden">{highlightsList}</div>}
            {drawer === 'notes' && <div className="lg:hidden">{notesList}</div>}
            {drawer === 'appearance' && appearancePanel}
            {drawer === 'info' && licencePanel}
            {/* On desktop the drawer is only used for Appearance / Licence */}
            {(drawer === 'toc' || drawer === 'highlights' || drawer === 'notes') && (
              <div className="hidden lg:block">{drawer === 'toc' ? tocList : drawer === 'highlights' ? highlightsList : notesList}</div>
            )}
          </SheetShell>
        )}
      </AnimatePresence>

      {/* AI Study sheet */}
      <AnimatePresence>
        {aiSheet && section && book && (
          <SheetShell
            onClose={() => setAiSheet(null)}
            testId="ai-sheet"
            title={
              aiSheet.kind === 'summary' ? pick('Xulosa', 'Summary') : aiSheet.kind === 'flashcards' ? pick('Kartochkalar', 'Flashcards') : pick('Mashqlar', 'Exercises')
            }
          >
            {aiSheet.loading && (
              <div className="py-8 text-center" data-testid="ai-loading">
                <Star size={22} className="mx-auto animate-pulse text-accent" />
                <p className="t-secondary mt-2 text-ink2">{pick('AI o‘quv to‘plamini tayyorlayapti…', 'Preparing your study set…')}</p>
              </div>
            )}
            {!aiSheet.loading && aiSheet.error && (
              <div className="py-4 text-center" data-testid="ai-error">
                <p className="t-secondary text-ink2">{aiSheet.error}</p>
                <button type="button" onClick={() => void runAi(aiSheet.kind)} className="btn-quiet tap mt-3 h-11 min-h-0 px-4 text-[13px]">
                  {pick('Qayta urinish', 'Try again')}
                </button>
              </div>
            )}
            {!aiSheet.loading && !aiSheet.error && aiSheet.payload && aiSheet.kind === 'summary' && (
              <SummaryView
                payload={aiSheet.payload}
                lang={lang}
                onSave={() => void saveSummaryNote(aiSheet.payload)}
                onWord={(ko, gloss) => {
                  setAiSheet(null)
                  setWord({ ko, raw: ko, gloss, ro: '', example: '' })
                  setWordSaved(false)
                }}
              />
            )}
            {!aiSheet.loading && !aiSheet.error && aiSheet.payload && aiSheet.kind === 'flashcards' && (
              <FlashcardsView
                payload={aiSheet.payload}
                lang={lang}
                onAddAll={() => addFlashcardsToSrs(aiSheet.payload.cards)}
                onReview={onOpenSozlar}
              />
            )}
            {!aiSheet.loading && !aiSheet.error && aiSheet.payload && aiSheet.kind === 'exercises' && (
              <ExercisesView payload={aiSheet.payload} lang={lang} />
            )}
          </SheetShell>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+150px)] z-[70] flex justify-center px-6 lg:bottom-8"
            role="status"
          >
            <p className="pointer-events-auto chip bg-ink text-canvas shadow-pill" data-testid="reader-toast">{toast}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ── helper components ────────────────────────────────────────────────────── */

function sectionHighlightsAll(highlights: BookHighlight[]): BookHighlight[] {
  return [...highlights].sort((a, b) => b.createdAt - a.createdAt)
}

function NoteBody({ note }: { note: BookNote }) {
  if (note.kind === 'summary') {
    try {
      const j = JSON.parse(note.body)
      return (
        <div className="mt-1.5">
          <p className="t-secondary text-ink">{j.summary}</p>
          {Array.isArray(j.key_points) && j.key_points.length > 0 && (
            <ul className="t-caption mt-1.5 list-disc space-y-0.5 pl-4 text-ink2">
              {j.key_points.map((k: string, i: number) => (
                <li key={i}>{k}</li>
              ))}
            </ul>
          )}
        </div>
      )
    } catch {
      /* plain text fallback below */
    }
  }
  return <p className="t-secondary mt-1.5 whitespace-pre-wrap text-ink">{note.body}</p>
}

function SheetShell({
  children,
  onClose,
  title,
  testId,
}: {
  children: React.ReactNode
  onClose: () => void
  title: string
  testId: string
}) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[60] bg-black/35"
        aria-hidden
      />
      <motion.section
        initial={{ opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed inset-x-0 bottom-0 z-[65] mx-auto flex max-h-[84dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-[24px] border border-hairline bg-card shadow-lift lg:bottom-auto lg:top-[10dvh] lg:max-h-[80dvh] lg:rounded-card"
        data-testid={testId}
        role="dialog"
        aria-label={title}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-hairline px-4 py-2.5">
          <h2 className="t-headline min-w-0 flex-1 truncate">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" data-testid={`${testId}-close`} className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3 lg:pb-4">{children}</div>
      </motion.section>
    </>
  )
}

function AiBarButton({
  kind,
  onRun,
  label,
  icon,
  ink,
}: {
  kind: ReaderAiKind
  onRun: (k: ReaderAiKind) => void
  label: string
  icon: React.ReactNode
  ink: string
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      transition={SPRING_PRESS}
      onClick={() => onRun(kind)}
      data-testid={`ai-btn-${kind}`}
      className="tap inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border border-hairline bg-card px-2 text-[12px] font-semibold"
      style={{ color: ink }}
    >
      <span className="text-accent">{icon}</span>
      <span className="truncate">{label}</span>
    </motion.button>
  )
}

function AiButton({
  kind,
  onRun,
  label,
  sub,
  icon,
}: {
  kind: ReaderAiKind
  onRun: (k: ReaderAiKind) => void
  label: string
  sub: string
  icon: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={() => onRun(kind)}
      data-testid={`ai-rail-${kind}`}
      className="tap flex min-h-[48px] w-full items-center gap-2.5 rounded-[12px] border border-hairline bg-card px-3 py-2 text-left hover:bg-inset/60"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accentSoft text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-ink">{label}</span>
        <span className="t-caption block truncate text-ink3">{sub}</span>
      </span>
      <ChevronRight size={15} className="shrink-0 text-ink3" />
    </button>
  )
}

function SummaryView({ payload, lang, onSave, onWord }: { payload: any; lang: UiLang; onSave: () => void; onWord: (ko: string, gloss: string) => void }) {
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  return (
    <div data-testid="ai-summary-view">
      <p className="t-body leading-[23px] text-ink" data-testid="ai-summary-text">{payload.summary}</p>
      {Array.isArray(payload.key_points) && payload.key_points.length > 0 && (
        <div className="mt-4">
          <p className="t-micro mb-1.5 text-ink3">{pick('ASOSIY FIKRLAR', 'KEY POINTS')}</p>
          <ul className="space-y-1.5">
            {payload.key_points.map((k: string, i: number) => (
              <li key={i} className="flex gap-2 text-[13.5px] leading-[20px] text-ink">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                <span>{k}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {Array.isArray(payload.vocab) && payload.vocab.length > 0 && (
        <div className="mt-4">
          <p className="t-micro mb-1.5 text-ink3">{pick('LUG‘AT', 'VOCABULARY')}</p>
          <div className="card overflow-hidden">
            {payload.vocab.map((v: any, i: number) => (
              <button
                key={i}
                type="button"
                onClick={() => onWord(v.ko, v.gloss)}
                className={cx('tap flex min-h-[52px] w-full items-center gap-2 px-3 py-2 text-left hover:bg-inset/60', i > 0 && 'border-t border-hairline')}
              >
                <span className="shrink-0 text-[15px] font-bold text-ink" lang="ko">{v.ko}</span>
                <span className="t-secondary min-w-0 flex-1 truncate text-ink2">{v.gloss}</span>
                <Volume2 size={15} className="shrink-0 text-ink3" />
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" onClick={onSave} data-testid="ai-summary-save" className="btn-primary tap mt-4 h-11 min-h-0 text-[13px]">
        {pick('Xulosani saqlash', 'Save summary')}
      </button>
    </div>
  )
}

function FlashcardsView({
  payload,
  lang,
  onAddAll,
  onReview,
}: {
  payload: any
  lang: UiLang
  onAddAll: () => void
  onReview?: () => void
}) {
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  const cards = Array.isArray(payload.cards) ? payload.cards : []
  return (
    <div data-testid="ai-flashcards-view">
      <div className="card overflow-hidden">
        {cards.map((c: any, i: number) => (
          <div key={i} className={cx('px-3 py-2.5', i > 0 && 'border-t border-hairline')} data-testid={`flashcard-${i}`}>
            <div className="flex items-baseline gap-2">
              <p className="text-[16px] font-bold text-ink" lang="ko">{c.ko}</p>
              <button type="button" onClick={() => void playKo(c.ko)} aria-label={pick('Eshitish', 'Listen')} className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset">
                <Volume2 size={14} />
              </button>
              <p className="t-secondary min-w-0 flex-1 text-ink2">{c.gloss}</p>
            </div>
            {c.example_ko && (
              <p className="t-caption mt-1 text-ink3" lang="ko">
                {c.example_ko}
                {c.example_gloss ? ` — ${c.example_gloss}` : ''}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onAddAll} data-testid="ai-cards-add" className="btn-primary tap h-11 min-h-0 flex-1 text-[13px]">
          <Layers size={15} /> {pick(`Barchasini kartochkalarga qo‘shish (${cards.length})`, `Add all to SRS deck (${cards.length})`)}
        </button>
        {onReview && (
          <button type="button" onClick={onReview} data-testid="ai-cards-review" className="btn-quiet tap h-11 min-h-0 px-4 text-[13px]">
            {pick('Takrorlash', 'Review')}
          </button>
        )}
      </div>
    </div>
  )
}

function ExercisesView({ payload, lang }: { payload: any; lang: UiLang }) {
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  const items = Array.isArray(payload.items) ? payload.items : []
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const awarded = useRef(false)
  const item = items[idx]
  const done = idx >= items.length

  if (!items.length) return <p className="t-secondary text-ink2">{pick('Mashqlar topilmadi.', 'No exercises were produced.')}</p>

  if (done) {
    return (
      <div className="py-6 text-center" data-testid="ai-exercises-done">
        <p className="t-title">{correct}/{items.length}</p>
        <p className="t-secondary mt-1 text-ink2">{pick('Mashqlar tugadi!', 'Exercises complete!')}</p>
        <button type="button" onClick={() => { setIdx(0); setPicked(null); setCorrect(0) }} className="btn-quiet tap mt-4 h-11 min-h-0 px-4 text-[13px]">
          {pick('Yana takrorlash', 'Try again')}
        </button>
      </div>
    )
  }

  const choose = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    const ok = i === item.answer
    if (ok) setCorrect((c) => c + 1)
  }
  const next = () => {
    const nxt = idx + 1
    setIdx(nxt)
    setPicked(null)
    if (nxt >= items.length && !awarded.current) {
      awarded.current = true
      actions.award({ xp: 4, correct: 1 })
    }
  }

  return (
    <div data-testid="ai-exercises-view">
      <div className="flex items-center justify-between">
        <span className="t-caption font-semibold text-ink3">{idx + 1}/{items.length}</span>
        <span className="chip-grey px-2 py-[2px] text-[10px]">{item.type}</span>
      </div>
      {item.q_ko && (
        <p className="mt-2 text-[16px] font-bold leading-[24px] text-ink" lang="ko">{item.q_ko}</p>
      )}
      <p className="t-secondary mt-1 text-ink2" data-testid="ai-ex-question">{item.q}</p>
      <div className="mt-3 space-y-2">
        {item.options.map((opt: string, i: number) => {
          const isPicked = picked === i
          const isAnswer = i === item.answer
          const show = picked !== null
          return (
            <button
              key={i}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(i)}
              data-testid={`ai-ex-option-${i}`}
              className={cx(
                'tap flex min-h-[48px] w-full items-center gap-2 rounded-[13px] border px-3.5 py-2 text-left text-[13.5px] font-medium',
                !show && 'border-hairline bg-card text-ink',
                show && isAnswer && 'border-good bg-goodSoft text-good',
                show && isPicked && !isAnswer && 'border-bad bg-badSoft text-bad',
                show && !isAnswer && !isPicked && 'border-hairline bg-card text-ink3',
              )}
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-[11px] font-bold">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="min-w-0 flex-1">{opt}</span>
              {show && isAnswer && <Check size={16} />}
              {show && isPicked && !isAnswer && <X size={16} />}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className="mt-3 rounded-[13px] bg-inset p-3" data-testid="ai-ex-feedback">
          <p className="t-secondary font-bold text-ink">
            {picked === item.answer ? pick('To‘g‘ri! ✓', 'Correct! ✓') : pick('Yana urinib ko‘ring', 'Not quite')}
          </p>
          {item.why && <p className="t-caption mt-1 leading-[17px] text-ink2">{item.why}</p>}
          <button type="button" onClick={next} data-testid="ai-ex-next" className="btn-primary tap mt-3 h-11 min-h-0 text-[13px]">
            {idx + 1 >= items.length ? pick('Tugatish', 'Finish') : pick('Keyingi savol', 'Next question')} <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
