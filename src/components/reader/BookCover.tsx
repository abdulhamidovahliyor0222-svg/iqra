/**
 * Editorial book covers for the Iqra Library (v22).
 *
 * Each cover is a designed book jacket instead of a flat colour block:
 *   · one of six crisp, harmonious colourways (deep cobalt, warm cream paper with dark ink,
 *     forest emerald, rich burgundy, slate navy, warm terracotta) — no muddy olive/brown,
 *   · a subtle book-spine crease on the left edge,
 *   · a publisher / series header with a hairline rule,
 *   · a clean geometric / Suzani medallion emblem (inline SVG, no external assets),
 *   · the bold Korean title with a subtle localized subtitle,
 *   · a tidy bottom footer with the author, licence and level — no floating overlapping pills.
 *
 * The palette is picked deterministically from the book id / source, so the same book always keeps
 * the same jacket across sessions, filters and languages.
 */
import type { UiLang } from '../../lib/store'
import { licenseLabel } from '../../lib/reader'

export type CoverThemeKey = 'cobalt' | 'cream' | 'emerald' | 'burgundy' | 'slate' | 'terracotta'

export interface CoverTheme {
  key: CoverThemeKey
  bg: string
  ink: string
  inkSoft: string
  inkFaint: string
  accent: string
  rule: string
  spine: string
  spineLine: string
  glow: string
  badgeBg: string
  badgeInk: string
  emblem: string
  emblemSoft: string
}

export const COVER_THEMES: Record<CoverThemeKey, CoverTheme> = {
  cobalt: {
    key: 'cobalt',
    bg: 'linear-gradient(152deg, #1F3F86 0%, #17306A 58%, #0F2150 100%)',
    ink: '#F5F7FC',
    inkSoft: '#C9D6F2',
    inkFaint: '#A9BBE2',
    accent: '#EBCB73',
    rule: 'rgba(235,203,115,0.34)',
    spine: 'linear-gradient(90deg, rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.16) 55%, rgba(255,255,255,0.10) 100%)',
    spineLine: 'rgba(255,255,255,0.16)',
    glow: 'radial-gradient(120% 75% at 88% 6%, rgba(140,176,255,0.26) 0%, rgba(140,176,255,0) 62%)',
    badgeBg: '#EBCB73',
    badgeInk: '#14265A',
    emblem: '#EBCB73',
    emblemSoft: 'rgba(235,203,115,0.16)',
  },
  cream: {
    key: 'cream',
    bg: 'linear-gradient(152deg, #F8EFDD 0%, #F1E3C8 58%, #E9D8B6 100%)',
    ink: '#2A2318',
    inkSoft: '#57493A',
    inkFaint: '#6B5B47',
    accent: '#9A3B26',
    rule: 'rgba(42,35,24,0.22)',
    spine: 'linear-gradient(90deg, rgba(42,35,24,0.22) 0%, rgba(42,35,24,0.06) 55%, rgba(255,255,255,0.35) 100%)',
    spineLine: 'rgba(42,35,24,0.16)',
    glow: 'radial-gradient(120% 75% at 88% 6%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 60%)',
    badgeBg: '#9A3B26',
    badgeInk: '#FBF3E4',
    emblem: '#9A3B26',
    emblemSoft: 'rgba(154,59,38,0.10)',
  },
  emerald: {
    key: 'emerald',
    bg: 'linear-gradient(152deg, #1C6A55 0%, #14523F 58%, #0B3A2D 100%)',
    ink: '#F3FAF5',
    inkSoft: '#BFE3D2',
    inkFaint: '#9CCBB6',
    accent: '#EFD489',
    rule: 'rgba(239,212,137,0.32)',
    spine: 'linear-gradient(90deg, rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.16) 55%, rgba(255,255,255,0.10) 100%)',
    spineLine: 'rgba(255,255,255,0.14)',
    glow: 'radial-gradient(120% 75% at 88% 6%, rgba(120,230,180,0.20) 0%, rgba(120,230,180,0) 62%)',
    badgeBg: '#EFD489',
    badgeInk: '#0F3D30',
    emblem: '#EFD489',
    emblemSoft: 'rgba(239,212,137,0.16)',
  },
  burgundy: {
    key: 'burgundy',
    bg: 'linear-gradient(152deg, #7A2635 0%, #5C1B28 58%, #43121C 100%)',
    ink: '#FCF3F2',
    inkSoft: '#EFCBCB',
    inkFaint: '#DDB0B3',
    accent: '#F0CE93',
    rule: 'rgba(240,206,147,0.32)',
    spine: 'linear-gradient(90deg, rgba(0,0,0,0.46) 0%, rgba(0,0,0,0.18) 55%, rgba(255,255,255,0.09) 100%)',
    spineLine: 'rgba(255,255,255,0.13)',
    glow: 'radial-gradient(120% 75% at 88% 6%, rgba(255,170,150,0.18) 0%, rgba(255,170,150,0) 62%)',
    badgeBg: '#F0CE93',
    badgeInk: '#4A1520',
    emblem: '#F0CE93',
    emblemSoft: 'rgba(240,206,147,0.15)',
  },
  slate: {
    key: 'slate',
    bg: 'linear-gradient(152deg, #33465F 0%, #243347 58%, #182333 100%)',
    ink: '#F2F5F9',
    inkSoft: '#C3D0E0',
    inkFaint: '#9FB1C8',
    accent: '#9FD9D3',
    rule: 'rgba(159,217,211,0.30)',
    spine: 'linear-gradient(90deg, rgba(0,0,0,0.46) 0%, rgba(0,0,0,0.17) 55%, rgba(255,255,255,0.10) 100%)',
    spineLine: 'rgba(255,255,255,0.14)',
    glow: 'radial-gradient(120% 75% at 88% 6%, rgba(140,190,255,0.20) 0%, rgba(140,190,255,0) 62%)',
    badgeBg: '#9FD9D3',
    badgeInk: '#1A2738',
    emblem: '#9FD9D3',
    emblemSoft: 'rgba(159,217,211,0.15)',
  },
  terracotta: {
    key: 'terracotta',
    bg: 'linear-gradient(152deg, #C8613A 0%, #AC4A2A 58%, #8C3820 100%)',
    ink: '#FFF7EE',
    inkSoft: '#FFE2C8',
    inkFaint: '#F3CBA9',
    accent: '#FCE6C2',
    rule: 'rgba(252,230,194,0.36)',
    spine: 'linear-gradient(90deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.14) 55%, rgba(255,255,255,0.12) 100%)',
    spineLine: 'rgba(255,255,255,0.18)',
    glow: 'radial-gradient(120% 75% at 88% 6%, rgba(255,220,170,0.26) 0%, rgba(255,220,170,0) 62%)',
    badgeBg: '#FCE6C2',
    badgeInk: '#7A2F1A',
    emblem: '#FCE6C2',
    emblemSoft: 'rgba(252,230,194,0.16)',
  },
}

const hashOf = (s: string): number => {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

/** Deterministic jacket colourway for a book — crisp palette only, never a muddy hue. */
export function coverThemeFor(book: { id?: string; source?: string }): CoverTheme {
  const id = String(book.id || '')
  if (book.source === 'iqra') {
    if (id.includes('vol2')) return COVER_THEMES.emerald
    if (id.includes('vol3')) return COVER_THEMES.burgundy
    return COVER_THEMES.cobalt
  }
  if (book.source === 'kimchi') return COVER_THEMES.slate
  if (book.source === 'gsf') return hashOf(id) % 2 === 0 ? COVER_THEMES.terracotta : COVER_THEMES.emerald
  // Public-domain classics rotate through the crisp palette (no olive / brown).
  const order: CoverThemeKey[] = ['slate', 'cream', 'burgundy', 'emerald', 'cobalt', 'terracotta']
  return COVER_THEMES[order[hashOf(id) % order.length]]
}

/** Series / publisher header on the jacket — localized, brand names kept as-is. */
export function coverSeries(book: { source?: string }, lang: UiLang): string {
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  if (book.source === 'iqra') return pick('IQRA ASARLARI', 'IQRA ORIGINALS')
  if (book.source === 'wikisource') return pick('MUMTOZ ADABIYOT', 'KOREAN CLASSICS')
  if (book.source === 'gsf') return pick('HIKOYALAR', 'STORYBOOKS')
  if (book.source === 'kimchi') return pick('GRAMMATIKA', 'GRAMMAR')
  return pick('IQRA KUTUBXONASI', 'IQRA LIBRARY')
}

/** Cover footer author: the first credit (full credits stay under the cover). */
export function coverAuthor(author: string): string {
  return String(author || '').split('·')[0].trim() || String(author || '')
}

/** Level shown in the footer: the flagship Vol. 1 spans L0–L1. */
export function coverLevel(book: { id?: string; level?: number }): string {
  if (book.id === 'orig-vol1-hangul-daily') return 'L0–L1'
  return `L${book.level ?? 1}`
}

type EmblemKey = 'girih' | 'suzani' | 'lotus' | 'crescent' | 'lattice' | 'sun'

const EMBLEM_BY_THEME: Record<CoverThemeKey, EmblemKey> = {
  cobalt: 'girih',
  cream: 'suzani',
  emerald: 'lotus',
  burgundy: 'crescent',
  slate: 'lattice',
  terracotta: 'sun',
}

/** Clean geometric / Suzani medallion drawn as inline SVG. */
export function CoverEmblem({ theme, size = 56 }: { theme: CoverTheme; size?: number }) {
  const c = theme.emblem
  const soft = theme.emblemSoft
  const kind = EMBLEM_BY_THEME[theme.key]
  const common = { fill: 'none', stroke: c, strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="block"
      data-testid={`cover-emblem-${kind}`}
      style={{ overflow: 'visible' }}
    >
      <circle cx="32" cy="32" r="30" fill={soft} />
      <circle cx="32" cy="32" r="30" fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="0.8" />
      {kind === 'girih' && (
        <g {...common}>
          <rect x="17" y="17" width="30" height="30" />
          <rect x="17" y="17" width="30" height="30" transform="rotate(45 32 32)" />
          <circle cx="32" cy="32" r="5.5" />
          <circle cx="32" cy="32" r="1.6" fill={c} stroke="none" />
          <circle cx="32" cy="7.5" r="1.3" fill={c} stroke="none" />
          <circle cx="32" cy="56.5" r="1.3" fill={c} stroke="none" />
          <circle cx="7.5" cy="32" r="1.3" fill={c} stroke="none" />
          <circle cx="56.5" cy="32" r="1.3" fill={c} stroke="none" />
        </g>
      )}
      {kind === 'suzani' && (
        <g {...common}>
          <path d="M32 9 C38.5 16.5 38.5 25.5 32 32 C25.5 25.5 25.5 16.5 32 9 Z" />
          <path d="M32 9 C38.5 16.5 38.5 25.5 32 32 C25.5 25.5 25.5 16.5 32 9 Z" transform="rotate(90 32 32)" />
          <path d="M32 9 C38.5 16.5 38.5 25.5 32 32 C25.5 25.5 25.5 16.5 32 9 Z" transform="rotate(180 32 32)" />
          <path d="M32 9 C38.5 16.5 38.5 25.5 32 32 C25.5 25.5 25.5 16.5 32 9 Z" transform="rotate(270 32 32)" />
          <rect x="27.2" y="27.2" width="9.6" height="9.6" transform="rotate(45 32 32)" />
          <circle cx="13" cy="13" r="1.3" fill={c} stroke="none" />
          <circle cx="51" cy="13" r="1.3" fill={c} stroke="none" />
          <circle cx="13" cy="51" r="1.3" fill={c} stroke="none" />
          <circle cx="51" cy="51" r="1.3" fill={c} stroke="none" />
        </g>
      )}
      {kind === 'lotus' && (
        <g {...common}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <path key={deg} d="M32 8 C36.2 15 36.2 21.5 32 27.5 C27.8 21.5 27.8 15 32 8 Z" transform={`rotate(${deg} 32 32)`} />
          ))}
          <circle cx="32" cy="32" r="4" />
          <circle cx="32" cy="32" r="1.4" fill={c} stroke="none" />
        </g>
      )}
      {kind === 'crescent' && (
        <g {...common}>
          <path d="M37.5 11 A 17 17 0 1 0 37.5 41 A 13.4 13.4 0 1 1 37.5 11 Z" />
          <path d="M11 48.5 Q 17.5 44.5 24 48.5 T 37 48.5 T 50 48.5" />
          <path d="M15 56 Q 20.5 53 26 56 T 37 56 T 48 56" strokeOpacity="0.7" />
          <circle cx="45" cy="19" r="1.3" fill={c} stroke="none" />
          <circle cx="49.5" cy="26" r="1" fill={c} stroke="none" />
        </g>
      )}
      {kind === 'lattice' && (
        <g {...common}>
          <rect x="8" y="8" width="48" height="48" rx="3" />
          <rect x="18.5" y="18.5" width="27" height="27" transform="rotate(45 32 32)" />
          <rect x="27.5" y="27.5" width="9" height="9" transform="rotate(45 32 32)" />
          <circle cx="32" cy="32" r="1.5" fill={c} stroke="none" />
        </g>
      )}
      {kind === 'sun' && (
        <g {...common}>
          <circle cx="32" cy="32" r="10.5" />
          <circle cx="32" cy="32" r="3" fill={c} stroke="none" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="32" y1="8.5" x2="32" y2="14.5" transform={`rotate(${deg} 32 32)`} />
          ))}
        </g>
      )}
    </svg>
  )
}

/** One editorial cover card (2:3) for the Library shelf. */
export function BookCover({
  book,
  lang,
  pct = 0,
}: {
  book: {
    id: string
    title_ko: string
    title: string
    author: string
    level: number
    license_code: string
    source?: string
  }
  lang: UiLang
  pct?: number
}) {
  const t = coverThemeFor(book)
  const subtitle = book.title && book.title !== book.title_ko ? book.title : ''
  const level = coverLevel(book)
  return (
    <div
      className="relative aspect-[2/3] w-full overflow-hidden rounded-[13px] shadow-card"
      style={{ background: t.bg, color: t.ink }}
      data-cover-theme={t.key}
    >
      {/* soft light + spine crease on the left edge */}
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: t.glow }} />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[9px]" style={{ background: t.spine }} />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-[9px] w-px" style={{ background: t.spineLine }} />

      <div className="relative flex h-full flex-col pb-[10px] pl-[19px] pr-[10px] pt-[10px]">
        {/* publisher / series header */}
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[8px] font-bold uppercase tracking-[0.16em]" style={{ color: t.accent }}>
            {coverSeries(book, lang)}
          </span>
          <span aria-hidden className="h-[5px] w-[5px] shrink-0 rotate-45" style={{ background: t.accent }} />
        </div>
        <span aria-hidden className="mt-[7px] block h-px w-full" style={{ background: t.rule }} />

        {/* medallion emblem */}
        <div className="flex min-h-0 flex-1 items-center justify-center py-1.5">
          <span className="block w-[54%] max-w-[72px] [&>svg]:h-auto [&>svg]:w-full">
            <CoverEmblem theme={t} size={72} />
          </span>
        </div>

        {/* Korean title + localized subtitle */}
        <p
          className="line-clamp-3 text-[15px] font-extrabold leading-[1.22] tracking-[-0.02em]"
          lang="ko"
          style={{ color: t.ink }}
        >
          {book.title_ko}
        </p>
        {subtitle && (
          <p className="mt-[3px] line-clamp-2 text-[9.5px] font-medium leading-[13px]" style={{ color: t.inkSoft }}>
            {subtitle}
          </p>
        )}

        {/* tidy footer: author · licence · level */}
        <div className="mt-[7px] flex items-end justify-between gap-1.5 border-t pt-[6px]" style={{ borderColor: t.rule }}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[8px] font-bold uppercase tracking-[0.1em]" style={{ color: t.inkSoft }}>
              {coverAuthor(book.author)}
            </span>
            <span className="mt-[1px] block truncate text-[8px] font-semibold" style={{ color: t.inkFaint }}>
              {licenseLabel(book.license_code)}
            </span>
          </span>
          <span
            className="shrink-0 rounded-[5px] px-[5px] py-[2px] text-[8.5px] font-extrabold leading-none tracking-[0.02em]"
            style={{ background: t.badgeBg, color: t.badgeInk }}
          >
            {level}
          </span>
        </div>
      </div>

      {pct > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-[3px] bg-black/25">
          <i className="block h-full" style={{ width: `${Math.min(100, Math.max(4, pct))}%`, background: t.accent }} />
        </span>
      )}
    </div>
  )
}
