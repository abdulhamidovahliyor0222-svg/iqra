import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  BookOpenText,
  ChevronRight,
  ExternalLink,
  FileText,
  Lock,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { cx } from '../components/ui'
import { useUiLang } from '../lib/i18n'
import { SPRING_PRESS } from '../lib/spring'
import { actions, useApp } from '../lib/store'
import {
  deleteReaderPdf,
  fetchLibrary,
  licenseLabel,
  uploadReaderPdf,
  type LibraryBook,
  type LibraryReply,
  type ProgressRow,
} from '../lib/reader'
import { pickLang } from '../lib/readerLang'

type Filter = 'all' | 'l0' | 'l2' | 'l4' | 'pdfs'

const FILTERS: { key: Filter; uz: string; en: string }[] = [
  { key: 'all', uz: 'Barchasi', en: 'All' },
  { key: 'l0', uz: 'L0–L1', en: 'L0–L1' },
  { key: 'l2', uz: 'L2–L3', en: 'L2–L3' },
  { key: 'l4', uz: 'L4–L5', en: 'L4–L5' },
  { key: 'pdfs', uz: "PDF'larim", en: 'My PDFs' },
]

const inFilter = (b: LibraryBook, f: Filter): boolean => {
  if (f === 'all' || f === 'pdfs') return true
  if (f === 'l0') return b.level <= 1
  if (f === 'l2') return b.level === 2 || b.level === 3
  return b.level >= 4
}

/** Cover gradient hue per book from its level/source hue. */
function coverStyle(hue: number): React.CSSProperties {
  const h = ((hue % 360) + 360) % 360
  return {
    background: `linear-gradient(155deg, hsl(${h} 34% 34%) 0%, hsl(${h} 38% 22%) 100%)`,
  }
}

const fmtSize = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function Library({
  onBack,
  onOpenBook,
}: {
  onBack: () => void
  onOpenBook: (ref: string, sectionIndex?: number) => void
}) {
  const lang = useUiLang()
  const s = useApp()
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  const [data, setData] = useState<LibraryReply | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [busyPdf, setBusyPdf] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const load = async () => {
    setError('')
    setLoading(true)
    try {
      const res = await fetchLibrary(lang)
      setData(res)
      // Hydrate the local Continue-Reading slot from the server when it is newer or local is empty.
      if (res.continueReading && !s.reader?.last) {
        actions.setReaderLast({
          ref: res.continueReading.ref,
          title_ko: res.continueReading.title_ko,
          title_uz: res.continueReading.kind === 'pdf' ? res.continueReading.title_ko : res.continueReading.title,
          title_en: res.continueReading.kind === 'pdf' ? res.continueReading.title_ko : res.continueReading.title,
          sectionIndex: res.continueReading.sectionIndex,
          sectionCount: res.continueReading.sectionCount,
          percent: res.continueReading.percent,
        })
      }
    } catch (e) {
      setError(String((e as Error)?.message || e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  const progressByBook = useMemo(() => {
    const map = new Map<string, ProgressRow>()
    for (const p of data?.progress ?? []) map.set(p.bookId, p)
    return map
  }, [data])

  const books = useMemo(() => {
    const list = data?.books ?? []
    const q = query.trim().toLowerCase()
    return list.filter((b) => inFilter(b, filter)).filter((b) => {
      if (!q) return true
      return [b.title, b.title_ko, b.author, b.description].some((x) => String(x || '').toLowerCase().includes(q))
    })
  }, [data, filter, query])

  const hosted = useMemo(() => books.filter((b) => b.access_mode === 'reader'), [books])
  const links = useMemo(() => books.filter((b) => b.access_mode === 'link'), [books])
  const pdfs = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = data?.pdfs ?? []
    return q ? list.filter((p) => p.title.toLowerCase().includes(q)) : list
  }, [data, query])

  const showPdfs = true

  const localLast = s.reader?.last ?? null
  const cr = data?.continueReading ?? null
  const hero = cr
    ? {
        ref: cr.ref,
        title: cr.title || cr.title_ko,
        title_ko: cr.title_ko,
        meta: `${cr.level ? `L${cr.level} · ` : ''}${Math.min(cr.sectionCount, cr.sectionIndex + 1)}/${cr.sectionCount} · ${Math.round(cr.percent * 100)}%`,
        percent: cr.percent,
        sectionIndex: cr.sectionIndex,
      }
    : localLast
      ? {
          ref: localLast.ref,
          title: pickLang(lang, localLast.title_ko, localLast.title_uz, localLast.title_en),
          title_ko: localLast.title_ko,
          meta: `${Math.min(localLast.sectionCount, localLast.sectionIndex + 1)}/${localLast.sectionCount} · ${Math.round(localLast.percent * 100)}%`,
          percent: localLast.percent,
          sectionIndex: localLast.sectionIndex,
        }
      : null

  const onPickFile = async (file: File | null | undefined) => {
    setUploadError('')
    if (!file) return
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
    if (!isPdf) {
      setUploadError(pick('Faqat PDF fayl yuklang.', 'Only PDF files are accepted.'))
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadError(pick('PDF 25 MB dan oshmasligi kerak.', 'The PDF must be 25 MB or smaller.'))
      return
    }
    setUploading(true)
    try {
      const res = await uploadReaderPdf(file)
      setData((prev) => (prev ? { ...prev, pdfs: [res.pdf, ...prev.pdfs] } : prev))
      setUploading(false)
      onOpenBook(res.pdf.bookId)
    } catch (e) {
      const err = e as { code?: string; message?: string }
      const msg =
        err.code === 'quota_exceeded'
          ? pick('1 GB joyingiz to‘ldi — avval bitta faylni o‘chiring.', 'Your 1 GB vault is full — delete a file first.')
          : err.code === 'persist_offline'
            ? pick('Hisobga kirib, PDF ni saqlang.', 'Sign in to save a PDF.')
            : err.code === 'unauthorized'
              ? pick('PDF yuklash uchun hisobingizga kiring.', 'Sign in to upload a PDF.')
              : String(err.message || pick('PDF yuklab bo‘lmadi.', 'The PDF could not be uploaded.'))
      setUploadError(msg)
      setUploading(false)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const removePdf = async (id: string) => {
    setBusyPdf(id)
    try {
      await deleteReaderPdf(id)
      setData((prev) => (prev ? { ...prev, pdfs: prev.pdfs.filter((p) => p.id !== id) } : prev))
      if (localLast?.ref.startsWith('pdf:') && localLast.ref.endsWith(`:${id}`)) actions.setReaderLast(null)
    } catch {
      /* keep the row; a retry is one tap away */
    } finally {
      setBusyPdf('')
    }
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="library-screen">
      <div className="mx-auto w-full max-w-[1120px] px-5 pb-[calc(env(safe-area-inset-bottom)+40px)] sm:px-6">
        {/* Sticky glass masthead (blur surface 1 of 2) */}
        <header
          className="glassbar sticky top-0 z-20 -mx-5 mb-4 flex items-center gap-2 border-b border-hairline px-3 pb-2.5 sm:-mx-6 sm:px-4"
          style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}
        >
          <button
            type="button"
            onClick={onBack}
            aria-label={pick('Orqaga', 'Back')}
            data-testid="library-back"
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="t-title truncate">{pick('Kutubxona', 'Library')}</h1>
            <p className="t-caption truncate text-ink3">
              {data
                ? pick(
                    `${data.counts.books} kitob · ${data.counts.sections} bo‘lim · L0–L5`,
                    `${data.counts.books} books · ${data.counts.sections} sections · L0–L5`,
                  )
                : pick('Yuklanmoqda…', 'Loading…')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={pick('Qidiruv', 'Search')}
            aria-pressed={searchOpen}
            data-testid="library-search-toggle"
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
          >
            {searchOpen ? <X size={19} /> : <Search size={19} />}
          </button>
        </header>

        {searchOpen && (
          <div className="mb-4">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={pick('Kitob yoki muallif qidirish', 'Search books or authors')}
              aria-label={pick('Qidiruv', 'Search')}
              data-testid="library-search"
              className="field"
            />
          </div>
        )}

        {/* Filter chips (scroll-x on phone) */}
        <div className="scrollbar-none -mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0" data-testid="library-filters">
          {FILTERS.map((f) => {
            const on = filter === f.key
            return (
              <motion.button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                whileTap={{ scale: 0.95 }}
                transition={SPRING_PRESS}
                aria-pressed={on}
                data-testid={`library-filter-${f.key}`}
                className={cx(
                  'tap inline-flex h-11 shrink-0 items-center rounded-full border px-2.5 text-[11.5px] font-semibold',
                  on ? 'border-accent bg-accent text-white' : 'border-hairline bg-card text-ink2',
                )}
              >
                {pick(f.uz, f.en)}
              </motion.button>
            )
          })}
        </div>

        {/* Continue reading hero */}
        {hero && filter !== 'pdfs' && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 22 }}
            className="relative mt-4 overflow-hidden rounded-card text-white shadow-hero"
            style={{ background: 'linear-gradient(138deg,#14383A 0%,#1E6F73 55%,#2F9E97 100%)' }}
            data-testid="library-continue-card"
          >
            <div className="p-4 sm:p-5">
              <p className="t-micro text-[#A8E6DC]">{pick('DAVOM ETTIRISH', 'CONTINUE READING')}</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2 className="min-w-0 truncate text-[21px] font-extrabold leading-[28px] tracking-[-0.02em]" lang="ko">
                  {hero.title_ko}
                </h2>
                <span className="t-caption num text-white/80">{hero.meta}</span>
              </div>
              {hero.title && hero.title !== hero.title_ko && (
                <p className="t-secondary mt-0.5 line-clamp-1 text-white/80">{hero.title}</p>
              )}
              <div className="mt-3 flex items-center gap-3">
                <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-white/25">
                  <i className="block h-full rounded-full bg-white" style={{ width: `${Math.round(Math.max(4, hero.percent * 100))}%` }} />
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_PRESS}
                  onClick={() => onOpenBook(hero.ref, hero.sectionIndex)}
                  data-testid="library-continue-btn"
                  className="tap inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-white px-4 text-[13px] font-bold text-[#14383A]"
                >
                  {pick('Davom ettirish', 'Continue')}
                  <ChevronRight size={16} />
                </motion.button>
              </div>
            </div>
          </motion.section>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4" data-testid="library-skeleton">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[2/3] w-full rounded-[13px] bg-inset" />
                <div className="mt-2 h-3.5 w-3/4 rounded-full bg-inset" />
                <div className="mt-1.5 h-3 w-1/2 rounded-full bg-inset" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="card mt-6 p-5 text-center" data-testid="library-error">
            <p className="t-headline">{pick('Kutubxonani yuklab bo‘lmadi', 'Couldn’t load the library')}</p>
            <p className="t-secondary mt-1 text-ink2">
              {pick('Internetni tekshirib, qayta urinib ko‘ring.', 'Check your connection and try again.')}
            </p>
            <button type="button" onClick={() => void load()} className="btn-quiet tap mt-4 min-h-[44px] px-4 text-[13px]">
              {pick('Qayta urinish', 'Retry')}
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Hosted shelf */}
            <section className="mt-6" data-testid="library-shelf">
              <div className="flex items-baseline justify-between">
                <span className="t-micro text-ink3">{pick('IQRA KUTUBXONASI', 'IQRA LIBRARY')}</span>
                <span className="t-caption font-semibold text-ink3">{hosted.length}</span>
              </div>
              {hosted.length === 0 ? (
                <div className="card mt-3 p-5 text-center">
                  <p className="t-secondary text-ink2">
                    {pick('Bu darajada kitob yo‘q — boshqa darajani tanlang yoki PDF yuklang.', 'No books at this level — pick another level or upload a PDF.')}
                  </p>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-x-3.5 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
                  {hosted.map((b) => {
                    const p = progressByBook.get(b.id)
                    const pct = p ? Math.round(p.percent * 100) : 0
                    return (
                      <motion.button
                        key={b.id}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_PRESS}
                        onClick={() => onOpenBook(b.id, p && !p.finished ? p.sectionIndex : 0)}
                        data-testid={`shelf-card-${b.id}`}
                        data-license={b.license_code}
                        className="tap group min-w-0 text-left"
                      >
                        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[13px] shadow-card" style={coverStyle(b.cover_hue)}>
                          <span className="absolute left-2 top-2 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                            L{b.level}
                          </span>
                          <span className="absolute right-2 top-2 rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-semibold text-white/90">
                            {licenseLabel(b.license_code)}
                          </span>
                          <div className="flex h-full flex-col justify-end p-3">
                            <p className="line-clamp-3 text-[15px] font-extrabold leading-[20px] tracking-[-0.02em] text-white" lang="ko">
                              {b.title_ko}
                            </p>
                          </div>
                          {pct > 0 && (
                            <span className="absolute inset-x-0 bottom-0 h-[4px] bg-black/25">
                              <i className="block h-full bg-white/90" style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
                            </span>
                          )}
                        </div>
                        <p className="mt-2 line-clamp-2 text-[13.5px] font-semibold leading-[18px] text-ink">{b.title}</p>
                        <p className="t-caption mt-0.5 truncate text-ink3">
                          {b.author}
                          {pct > 0 ? ` · ${pct}%` : ''}
                        </p>
                      </motion.button>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Link-only official textbooks */}
            {links.length > 0 && (
              <section className="mt-8" data-testid="library-links">
                <div className="flex items-baseline justify-between">
                  <span className="t-micro text-ink3">{pick('RASMIY SAYTDA (HAVOLA)', 'OFFICIAL SITES (LINKS)')}</span>
                  <span className="t-caption font-semibold text-ink3">{links.length}</span>
                </div>
                <div className="card mt-3 overflow-hidden">
                  {links.map((b, i) => (
                    <a
                      key={b.id}
                      href={b.external_url || b.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`link-row-${b.id}`}
                      className={cx('row tap px-4 hover:bg-inset/60', i > 0 && 'border-t border-hairline')}
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset">
                        {b.requires_login ? <Lock size={17} className="text-ink2" /> : <ExternalLink size={17} className="text-ink2" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="t-headline min-w-0 truncate" lang="ko">{b.title_ko}</span>
                          <span className="chip-grey shrink-0 px-2 py-[2px] text-[10px]">{licenseLabel(b.license_code)}</span>
                        </span>
                        <span className="t-secondary mt-0.5 line-clamp-2 block text-ink2">{b.title !== b.title_ko ? b.title : b.description}</span>
                        {b.description && b.title !== b.title_ko && (
                          <span className="t-caption mt-0.5 line-clamp-2 block text-ink3">{b.description}</span>
                        )}
                        <span className="t-caption mt-0.5 block text-ink3">
                          {b.requires_login ? pick('Rasmiy saytda ro‘yxatdan o‘tish kerak', 'Login required on the official site') : pick('Rasmiy saytda ochiladi', 'Opens on the official site')}
                        </span>
                      </span>
                      <ExternalLink size={16} className="shrink-0 text-ink3" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* My PDFs */}
            {showPdfs && (
              <section className="mt-8" data-testid="library-pdfs">
                <div className="flex items-baseline justify-between">
                  <span className="t-micro text-ink3">{pick("MENING PDF'LARIM", 'MY PDFS')}</span>
                  <span className="t-caption font-semibold text-ink3">{pdfs.length}</span>
                </div>

                {filter !== 'pdfs' && !(data?.pdfs.length) ? null : filter === 'pdfs' && pdfs.length === 0 ? (
                  <div className="card mt-3 p-5 text-center">
                    <p className="t-secondary text-ink2">
                      {pick('Hali PDF yuklamagansiz — o‘zingizga tegishli kitobni qo‘shing.', 'No PDFs yet — add a book you own.')}
                    </p>
                  </div>
                ) : null}

                {(pdfs.length > 0) && (
                  <div className="card mt-3 overflow-hidden">
                    {pdfs.map((p, i) => (
                      <div key={p.id} className={cx('flex items-center gap-2 px-4 py-2.5', i > 0 && 'border-t border-hairline')} data-testid={`pdf-row-${p.id}`}>
                        <button
                          type="button"
                          onClick={() => onOpenBook(p.bookId)}
                          className="tap flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset">
                            <FileText size={17} className="text-accent" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="t-headline block truncate">{p.title}</span>
                            <span className="t-caption block truncate text-ink3">
                              {fmtSize(p.sizeBytes)} · {p.pageCount} {pick('sahifa', 'pages')} · {pick('shaxsiy', 'private')}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void removePdf(p.id)}
                          disabled={busyPdf === p.id}
                          aria-label={pick('PDF ni o‘chirish', 'Delete PDF')}
                          data-testid={`pdf-delete-${p.id}`}
                          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset disabled:opacity-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Upload tile */}
                <div className="mt-3">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    data-testid="pdf-file-input"
                    onChange={(e) => void onPickFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    data-testid="pdf-upload-tile"
                    className="tap flex min-h-[76px] w-full items-center gap-3 rounded-card border-2 border-dashed border-hairline bg-card/60 px-4 py-3 text-left disabled:opacity-60"
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-accentSoft text-accent">
                      {uploading ? <Upload size={18} className="animate-pulse" /> : <Upload size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-headline block">{uploading ? pick('Yuklanmoqda…', 'Uploading…') : pick('+ PDF yuklash', '+ Upload PDF')}</span>
                      <span className="t-caption block text-ink3">
                        {pick('Faqat siz ko‘radigan shaxsiy nusxa · 1 GB joy', 'Private copy only you can see · 1 GB vault')}
                      </span>
                    </span>
                  </button>
                  {uploadError && (
                    <p className="t-caption mt-2 font-semibold text-bad" role="alert" data-testid="pdf-upload-error">
                      {uploadError}
                    </p>
                  )}
                </div>
              </section>
            )}

            <p className="t-caption mt-8 text-center text-ink3">
              {pick(
                'Barcha kitoblar litsenziyasi tekshirilgan manbalardan. Huquq egasi bo‘lsangiz, olib tashlash uchun bog‘laning.',
                'Every book comes from a licence-verified source. Rights holders can ask for removal at any time.',
              )}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

/** Small cover thumbnail used by the Continue Reading card on Bugun. */
export function MiniCover({ hue, size = 52 }: { hue: number; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[10px]"
      style={{ width: size, height: Math.round(size * 1.4), ...coverStyle(hue) }}
    >
      <BookOpenText size={18} className="text-white/90" />
    </span>
  )
}
