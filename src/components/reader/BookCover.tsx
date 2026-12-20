/**
 * Editorial book covers for the Iqra Library (v23).
 *
 * Every hosted book in the catalog gets its own designed jacket — there is no shared
 * medallion / circle template and no geometric-religious emblem. Sixteen books, sixteen
 * distinct compositions mixing bold typographic posters, Penguin-style tri-bands,
 * custom literary / storybook SVG illustrations, botanical art, folk waves, portraits
 * and flash-card grids.
 *
 *   · Artwork is inline SVG (no external assets) and scales with the card.
 *   · Typography is sized in container query units (`cqw`) so the same jacket stays
 *     crisp at 2-column phone width and 4-column desktop width.
 *   · Every text colour is paired with a solid background at ≥ 4.5:1 contrast.
 *   · The blueprints are keyed by book id; unknown books fall back to a deterministic
 *     typographic poster chosen from the book id hash (never a medallion).
 */
import type { CSSProperties } from 'react'
import type { UiLang } from '../../lib/store'
import { licenseLabel } from '../../lib/reader'

export interface CoverBook {
  id: string
  slug?: string
  title_ko: string
  title: string
  author: string
  level: number
  license_code: string
  source?: string
}

const q = (n: number): string => `${n}cqw`

const SERIF = "'AppleMyungjo', 'Noto Serif KR', 'Nanum Myeongjo', Georgia, 'Times New Roman', serif"

/* ── shared helpers ───────────────────────────────────────────────────────── */

export function coverAuthor(author: string): string {
  return String(author || '').split('·')[0].trim() || String(author || '')
}

/** Level shown on the jacket: the flagship Vol. 1 spans L0–L1. */
export function coverLevel(book: { id?: string; level?: number }): string {
  if (book.id === 'orig-vol1-hangul-daily') return 'L0–L1'
  return `L${book.level ?? 1}`
}

/** Series / imprint line on the jacket — localized, brand names kept as-is. */
export function coverSeries(book: { source?: string }, lang: UiLang): string {
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  if (book.source === 'iqra') return pick('IQRA ASARLARI', 'IQRA ORIGINALS')
  if (book.source === 'wikisource') return pick('MUMTOZ ADABIYOT', 'KOREAN CLASSICS')
  if (book.source === 'gsf') return pick('HIKOYALAR', 'STORYBOOKS')
  if (book.source === 'kimchi') return pick('GRAMMATIKA', 'GRAMMAR')
  return pick('IQRA KUTUBXONASI', 'IQRA LIBRARY')
}

/** Localized title used as the jacket subtitle, when it differs from the Korean title. */
function coverSubtitle(book: { title?: string; title_ko?: string }): string {
  const t = String(book.title || '').trim()
  const ko = String(book.title_ko || '').trim()
  return t && t !== ko ? t : ''
}

interface TitleSplit {
  lines: string[]
  extra: string
}

/** Hand-tuned display lines for each bespoke jacket (Korean title stays verbatim). */
const TITLE_LINES: Record<string, TitleSplit> = {
  'orig-vol1-hangul-daily': { lines: ['한글 & 일상', '한국어 1'], extra: '' },
  'orig-vol2-living-korea': { lines: ['한국 생활', '한국어 2'], extra: '' },
  'orig-vol3-folktales': { lines: ['한국 설화집'], extra: '심청전 & 흥부와 놀부' },
  'pd-unusu-joeun-nal': { lines: ['운수 좋은', '날'], extra: '' },
  'pd-dongbaekkkot': { lines: ['동백꽃'], extra: '' },
  'pd-bombom': { lines: ['봄·봄'], extra: '' },
  'pd-memilkkot': { lines: ['메밀꽃 필', '무렵'], extra: '' },
  'pd-nalgae': { lines: ['날', '개'], extra: '' },
  'pd-b-sagamt': { lines: ['B사감과', '러브레터'], extra: '' },
  'pd-gohyang': { lines: ['고향'], extra: '' },
  'pd-chisuk': { lines: ['치숙'], extra: '' },
  'pd-gwangyeom-sonata': { lines: ['광염', '소나타'], extra: '' },
  'pd-gyeonghui': { lines: ['경희'], extra: '瓊姬' },
  'oer-gsb-0087': { lines: ['나는 책 읽기를', '좋아해요!'], extra: '' },
  'oer-gsb-0156': { lines: ['배고픈', '악어'], extra: '' },
  'oer-kimchi-grammar': { lines: ['Kimchi', 'Grammar'], extra: '한국어 문법' },
}

function splitTitle(book: CoverBook): TitleSplit {
  const tuned = TITLE_LINES[book.id]
  if (tuned) return tuned
  const raw = String(book.title_ko || book.title || '').replace(/\s*[—–]\s*/g, ' ').trim()
  const words = raw.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (next.length > 8 && cur) {
      lines.push(cur)
      cur = w
    } else {
      cur = next
    }
  }
  if (cur) lines.push(cur)
  return { lines: lines.slice(0, 3), extra: '' }
}

/* ── shared footer & meta primitives ──────────────────────────────────────── */

interface MetaProps {
  p: CoverCtx
  bg: string
  ink: string
  soft: string
  badgeBg: string
  badgeInk: string
  pad?: string
}

function MetaBar({ p, bg, ink, soft, badgeBg, badgeInk, pad = '3.1cqw 6cqw 3.3cqw' }: MetaProps) {
  return (
    <div
      className="relative z-10 mt-auto flex shrink-0 items-end justify-between"
      style={{ background: bg, color: ink, padding: pad, gap: q(2) }}
    >
      <span className="min-w-0 flex-1">
        <span
          className="block truncate font-extrabold uppercase"
          style={{ fontSize: q(4.4), letterSpacing: '0.08em', lineHeight: 1.16, color: ink }}
        >
          {p.author}
        </span>
        <span className="block truncate font-semibold" style={{ fontSize: q(4.3), lineHeight: 1.16, marginTop: q(0.25), color: soft }}>
          {p.license}
        </span>
      </span>
      <span
        className="shrink-0 font-extrabold leading-none"
        data-cover-level
        style={{ background: badgeBg, color: badgeInk, fontSize: q(4.6), padding: '1.4cqw 2.3cqw', borderRadius: q(1.4) }}
      >
        {p.level}
      </span>
    </div>
  )
}

function Series({
  text,
  color,
  size = 4.4,
  tracking = '0.16em',
  style,
}: {
  text: string
  color: string
  size?: number
  tracking?: string
  style?: CSSProperties
}) {
  return (
    <span
      className="block truncate font-extrabold uppercase"
      style={{ color, fontSize: q(size), letterSpacing: tracking, lineHeight: 1.15, ...style }}
    >
      {text}
    </span>
  )
}

interface CoverCtx {
  book: CoverBook
  series: string
  author: string
  license: string
  level: string
  subtitle: string
  lines: string[]
  extra: string
}

/* ── 01 · orig-vol1-hangul-daily — cobalt + coral Hangul letter blocks ────── */

function CoverHangul({ p }: { p: CoverCtx }) {
  const cobalt = '#173AC4'
  const cream = '#FFF3D6'
  const coral = '#CC3A1E'
  const yellow = '#FFD45A'
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: cobalt, color: '#FFFFFF' }}>
      {/* top series */}
      <div className="relative z-10" style={{ padding: `${q(5.2)} ${q(6)} 0` }}>
        <Series text={p.series} color={yellow} tracking="0.18em" />
      </div>

      {/* Bauhaus letter tiles */}
      <div aria-hidden className="relative min-h-0 flex-1" style={{ marginTop: q(2.5) }}>
        <span
          className="absolute grid place-items-center font-black"
          style={{
            left: q(6),
            top: q(7),
            width: q(40),
            height: q(40),
            background: cream,
            color: cobalt,
            borderRadius: q(2.6),
            fontSize: q(26),
            lineHeight: 1,
            transform: 'rotate(-4deg)',
            boxShadow: `0 ${q(1.1)} 0 rgba(7,17,66,0.35)`,
          }}
        >
          가
        </span>
        <span
          className="absolute grid place-items-center font-black"
          style={{
            right: q(5),
            top: q(3),
            width: q(35),
            height: q(35),
            background: coral,
            color: '#FFF6EA',
            borderRadius: q(2.6),
            fontSize: q(23),
            lineHeight: 1,
            transform: 'rotate(5deg)',
            boxShadow: `0 ${q(1.1)} 0 rgba(7,17,66,0.35)`,
          }}
        >
          나
        </span>
        <span
          className="absolute grid place-items-center font-black"
          style={{
            left: q(35),
            top: q(37),
            width: q(28),
            height: q(28),
            background: yellow,
            color: '#12246E',
            borderRadius: q(2.4),
            fontSize: q(18),
            lineHeight: 1,
            transform: 'rotate(-2deg)',
            boxShadow: `0 ${q(1.1)} 0 rgba(7,17,66,0.35)`,
          }}
        >
          다
        </span>
        <span
          className="absolute"
          style={{
            right: q(8),
            top: q(47),
            width: q(13),
            height: q(13),
            background: '#3A5BE0',
            borderRadius: q(1.6),
            transform: 'rotate(12deg)',
          }}
        />
        <span
          className="absolute"
          style={{
            left: q(7),
            top: q(53),
            width: q(18),
            height: q(4.5),
            background: yellow,
            borderRadius: q(2.2),
            transform: 'rotate(-4deg)',
          }}
        />
      </div>

      {/* title */}
      <div className="relative z-10" style={{ padding: `0 ${q(6)} ${q(3.4)}` }}>
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(10.6), lineHeight: 1.12, letterSpacing: '-0.025em', color: '#FFFFFF', margin: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p
            className="line-clamp-2 font-semibold"
            style={{ fontSize: q(4.7), lineHeight: 1.28, color: '#D6E2FF', marginTop: q(2), marginBottom: 0 }}
          >
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#0E2585" ink="#FFFFFF" soft="#C9D8FF" badgeBg={yellow} badgeInk="#12246E" />
    </div>
  )
}

/* ── 02 · orig-vol2-living-korea — Busan bridge skyline at dusk ───────────── */

function CoverBusan({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#0A3644', color: '#FFFDF5' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="busanSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0A3644" />
            <stop offset="46%" stopColor="#0E5C6E" />
            <stop offset="70%" stopColor="#1E8B93" />
            <stop offset="80%" stopColor="#F2A94A" />
            <stop offset="83%" stopColor="#0B4756" />
            <stop offset="100%" stopColor="#072F3A" />
          </linearGradient>
        </defs>
        <rect width="200" height="300" fill="url(#busanSky)" />
        {/* warm dusk sun (full disc) */}
        <circle cx="148" cy="205" r="34" fill="#FFC15A" opacity="0.16" />
        <circle cx="148" cy="205" r="24" fill="#FFC15A" />
        {/* distant hills */}
        <path d="M0 214 L34 200 L66 210 L100 198 L140 212 L200 202 L200 220 L0 220 Z" fill="#0A414F" />
        {/* city skyline */}
        <g fill="#062C38">
          <rect x="4" y="192" width="12" height="20" />
          <rect x="18" y="184" width="9" height="28" />
          <rect x="29" y="196" width="14" height="16" />
          <rect x="46" y="188" width="10" height="24" />
          <rect x="158" y="190" width="11" height="22" />
          <rect x="171" y="182" width="10" height="30" />
          <rect x="183" y="194" width="14" height="18" />
        </g>
        {/* Gwangan-style suspension bridge */}
        <g fill="none" stroke="#062C38" strokeLinecap="round">
          <path d="M0 210 H200" strokeWidth="3.2" />
          <path d="M52 210 V158 M58 210 V158 M136 210 V158 M142 210 V158" strokeWidth="2.2" />
          <path d="M0 194 Q26 176 52 160 Q98 198 136 160 Q168 176 200 194" strokeWidth="1.7" />
          <path d="M18 187 V210 M33 180 V210 M45 171 V210 M70 183 V210 M84 189 V210 M98 192 V210 M112 189 V210 M124 181 V210 M152 172 V210 M164 180 V210 M180 187 V210" strokeWidth="0.9" />
        </g>
        {/* window lights */}
        <g fill="#FFC15A">
          <rect x="21" y="190" width="2" height="2.4" />
          <rect x="50" y="194" width="2" height="2.4" />
          <rect x="174" y="188" width="2" height="2.4" />
          <rect x="188" y="199" width="2" height="2.4" />
        </g>
        {/* water reflections */}
        <g strokeLinecap="round">
          <path d="M92 228 H126 M84 238 H132 M100 248 H150 M72 258 H112 M118 266 H164" stroke="#F2A94A" strokeWidth="1.6" opacity="0.42" />
          <path d="M40 234 H72 M140 242 H176 M52 270 H96 M148 274 H182" stroke="#7FD6CF" strokeWidth="1.1" opacity="0.28" />
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#FFC15A" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(11.4), lineHeight: 1.12, letterSpacing: '-0.025em', color: '#FFFDF5', marginTop: q(2.2), marginBottom: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(4.8), lineHeight: 1.28, color: '#C7EBE6', marginTop: q(1.8), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#05252F" ink="#FFFDF5" soft="#A9D9D4" badgeBg="#FFC15A" badgeInk="#062730" />
    </div>
  )
}

/* ── 03 · orig-vol3-folktales — vermilion folk waves + lotus / cloud ──────── */

function CoverFolk({ p }: { p: CoverCtx }) {
  const wave = (y: number, r: number, offset = 0) => {
    let d = `M ${-r + offset} 300 V ${y}`
    for (let x = -r + offset; x < 200 + r; x += 2 * r) d += ` q ${r} ${-r * 1.15} ${2 * r} 0`
    d += ' V 300 Z'
    return d
  }
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#BE2C1B', color: '#FFF4DD' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* folk waves layered */}
        <path d={wave(232, 16, 0)} fill="#E8452A" />
        <path d={wave(246, 16, 16)} fill="#FFF4DD" />
        <path d={wave(260, 16, 0)} fill="#8E1C0F" />
        <path d={wave(274, 16, 16)} fill="#FFD15A" opacity="0.9" />
        {/* stylized cloud swirls */}
        <g fill="none" stroke="#FFF0C4" strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
          <path d="M22 186 q6 -10 16 -4 q4 -12 16 -4 q8 2 4 10 H24" />
          <path d="M156 168 q5 -8 13 -3 q4 -9 13 -3 q6 2 3 8 H158" />
        </g>
        {/* clean folk lotus, lower right */}
        <g transform="translate(146 208)">
          {[-56, -28, 0, 28, 56].map((a) => (
            <path key={a} d="M0 12 C -10 -2 -9 -18 0 -30 C 9 -18 10 -2 0 12 Z" transform={`rotate(${a})`} fill={a === 0 ? '#FFD15A' : '#FFF4DD'} />
          ))}
          {[-38, 38].map((a) => (
            <path key={a} d="M0 14 C -7 4 -6 -8 0 -16 C 6 -8 7 4 0 14 Z" transform={`rotate(${a})`} fill="#E8452A" />
          ))}
        </g>
        <g transform="translate(38 214) scale(0.72)">
          {[-56, -28, 0, 28, 56].map((a) => (
            <path key={a} d="M0 12 C -10 -2 -9 -18 0 -30 C 9 -18 10 -2 0 12 Z" transform={`rotate(${a})`} fill={a === 0 ? '#FFD15A' : '#FFF4DD'} />
          ))}
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#FFF0C4" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(12.2), lineHeight: 1.12, letterSpacing: '-0.025em', color: '#FFF4DD', marginTop: q(2.2), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.extra && (
          <span
            className="inline-block font-bold"
            style={{ background: '#8E1C0F', color: '#FFF4DD', fontSize: q(5.1), lineHeight: 1.2, padding: '1.2cqw 2.6cqw', borderRadius: q(1.5), marginTop: q(2.2) }}
            lang="ko"
          >
            {p.extra}
          </span>
        )}
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(4.8), lineHeight: 1.3, color: '#FFE2BC', marginTop: q(2), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#7C170C" ink="#FFF4DD" soft="#FFD9A8" badgeBg="#FFD15A" badgeInk="#5E1007" />
    </div>
  )
}

/* ── 04 · pd-unusu-joeun-nal — rainy indigo + amber streetlamp ────────────── */

function CoverRainLamp({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#0D1535', color: '#F7F8FF' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="rainSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D1535" />
            <stop offset="55%" stopColor="#1A2856" />
            <stop offset="100%" stopColor="#0B1230" />
          </linearGradient>
          <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFB648" stopOpacity="0.62" />
            <stop offset="45%" stopColor="#FFB648" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFB648" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="200" height="300" fill="url(#rainSky)" />
        {/* lamp glow */}
        <circle cx="148" cy="124" r="64" fill="url(#lampGlow)" />
        {/* streetlamp */}
        <path d="M148 132 V244" stroke="#050A1C" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M148 138 Q148 128 136 128" fill="none" stroke="#050A1C" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="121" y="114" width="18" height="22" rx="3.5" fill="#FFB648" />
        <rect x="123.5" y="116.5" width="13" height="17" rx="2.2" fill="#FFE0A8" />
        <path d="M119 114 H141 L138 108 H122 Z" fill="#050A1C" />
        {/* falling rain */}
        {Array.from({ length: 44 }, (_, i) => {
          const x = (i * 37 + 13) % 214 - 6
          const y = (i * 53 + 11) % 226
          const len = 10 + (i % 4) * 3
          return (
            <line
              key={i}
              x1={x}
              y1={y}
              x2={x - len * 0.34}
              y2={y + len}
              stroke="#A9BDED"
              strokeOpacity={i % 3 === 0 ? 0.44 : 0.26}
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          )
        })}
        {/* wet ground + amber puddle reflection */}
        <ellipse cx="148" cy="248" rx="36" ry="5" fill="#FFB648" opacity="0.22" />
        <path d="M0 254 Q50 246 100 252 T200 248 V300 H0 Z" fill="#080D24" />
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#FFB648" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(13), lineHeight: 1.12, letterSpacing: '-0.03em', color: '#F7F8FF', marginTop: q(2.6), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(5.1), lineHeight: 1.28, color: '#C3CFF2', marginTop: q(2.2), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#070C22" ink="#F7F8FF" soft="#A9B8E0" badgeBg="#FFB648" badgeInk="#141B3C" />
    </div>
  )
}

/* ── 05 · pd-dongbaekkkot — warm ivory + crimson camellia ─────────────────── */

function CoverCamellia({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#FCF4E4', color: '#2B1410' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* branch + leaves */}
        <path d="M210 250 Q150 230 118 202 Q88 176 78 136" fill="none" stroke="#2F4A2E" strokeWidth="2.6" strokeLinecap="round" />
        <g fill="#1E5B3C">
          <ellipse cx="82" cy="176" rx="20" ry="8" transform="rotate(-36 82 176)" />
          <ellipse cx="150" cy="224" rx="21" ry="8.5" transform="rotate(18 150 224)" />
          <ellipse cx="121" cy="196" rx="17" ry="7" transform="rotate(58 121 196)" />
          <ellipse cx="172" cy="242" rx="16" ry="7" transform="rotate(-10 172 242)" fill="#17492F" />
        </g>
        {/* main camellia bloom */}
        <g transform="translate(128 196)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-27" rx="17" ry="26" fill="#D01B31" transform={`rotate(${a})`} />
          ))}
          {[36, 108, 180, 252, 324].map((a) => (
            <ellipse key={a} cx="0" cy="-15" rx="11" ry="16" fill="#A01023" transform={`rotate(${a})`} />
          ))}
          <circle r="9.5" fill="#F4C542" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} cx={Math.cos((i * Math.PI) / 4) * 5.4} cy={Math.sin((i * Math.PI) / 4) * 5.4} r="1.7" fill="#B8860B" />
          ))}
        </g>
        {/* bud */}
        <g transform="translate(62 128) rotate(-28)">
          <ellipse cx="0" cy="0" rx="8" ry="13" fill="#D01B31" />
          <ellipse cx="0" cy="-6" rx="4.6" ry="6.6" fill="#A01023" />
          <path d="M-6 8 Q0 16 6 8" fill="#1E5B3C" />
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#B3142A" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(15), lineHeight: 1.12, letterSpacing: '-0.03em', color: '#2B1410', marginTop: q(2.4), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(5.3), lineHeight: 1.28, color: '#6F4034', marginTop: q(1.6), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
        <span aria-hidden className="block" style={{ width: q(16), height: q(1.1), background: '#B3142A', marginTop: q(2.4), borderRadius: q(0.6) }} />
      </div>

      <MetaBar p={p} bg="#A01023" ink="#FFF6E6" soft="#FFD3C4" badgeBg="#FFF0CC" badgeInk="#8E0E1F" />
    </div>
  )
}

/* ── 06 · pd-bombom — spring chartreuse split + rapeseed blossoms ─────────── */

function CoverSpring({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#DCEB63', color: '#17250F' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* diagonal forest-green field */}
        <path d="M0 142 L200 96 L200 300 L0 300 Z" fill="#1B4631" />
        {/* rapeseed stems & blossoms */}
        {[
          { x: 28, y: 158, s: 1 },
          { x: 58, y: 146, s: 1.15 },
          { x: 92, y: 134, s: 1 },
          { x: 126, y: 124, s: 1.1 },
          { x: 160, y: 112, s: 0.95 },
          { x: 182, y: 106, s: 0.85 },
        ].map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
            <path d="M0 62 Q-2 30 0 2" fill="none" stroke="#3E8A4F" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M0 44 Q-12 36 -14 26" fill="none" stroke="#3E8A4F" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M0 36 Q12 28 15 18" fill="none" stroke="#3E8A4F" strokeWidth="1.4" strokeLinecap="round" />
            <ellipse cx="0" cy="2" rx="5" ry="6" fill="#FFD31A" />
            <ellipse cx="-14" cy="24" rx="4.5" ry="5.4" fill="#FFD31A" />
            <ellipse cx="15" cy="16" rx="4.5" ry="5.4" fill="#FFD31A" />
            <circle cx="0" cy="2" r="2" fill="#D9A400" />
            <circle cx="-14" cy="24" r="1.8" fill="#D9A400" />
            <circle cx="15" cy="16" r="1.8" fill="#D9A400" />
          </g>
        ))}
        {/* leaf blades */}
        <path d="M84 208 Q100 190 120 200 Q104 214 84 208 Z" fill="#2E6B3E" />
        <path d="M40 222 Q54 204 74 214 Q58 230 40 222 Z" fill="#2E6B3E" />
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#1F4E35" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(16.4), lineHeight: 1.14, letterSpacing: '-0.03em', color: '#17250F', marginTop: q(2), marginBottom: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-bold" style={{ fontSize: q(5.6), lineHeight: 1.26, color: '#2F4A22', marginTop: q(1.4), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#173A28" ink="#F8F9DA" soft="#C9DFA9" badgeBg="#FFD23F" badgeInk="#1E3512" />
    </div>
  )
}

/* ── 07 · pd-memilkkot — midnight-blue buckwheat field + full moon ─────────── */

function CoverBuckwheat({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#0B1A3A', color: '#F7F7F0' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="buckSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0B1A3A" />
            <stop offset="60%" stopColor="#142C59" />
            <stop offset="100%" stopColor="#1B3566" />
          </linearGradient>
        </defs>
        <rect width="200" height="300" fill="url(#buckSky)" />
        {/* full moon (complete disc, silver-white) */}
        <circle cx="154" cy="64" r="38" fill="#F1F0E2" opacity="0.10" />
        <circle cx="154" cy="64" r="31" fill="#F1F0E2" opacity="0.16" />
        <circle cx="154" cy="64" r="24" fill="#F1F0E2" />
        <g fill="#DAD8C4">
          <circle cx="146" cy="57" r="4" />
          <circle cx="162" cy="72" r="3.2" />
          <circle cx="160" cy="55" r="2.2" />
          <circle cx="147" cy="73" r="2" />
        </g>
        {/* distant ridge */}
        <path d="M0 198 L42 182 L80 194 L120 178 L162 192 L200 184 L200 210 L0 210 Z" fill="#12294F" />
        {/* rolling buckwheat field */}
        <path d="M0 206 Q60 196 120 206 T200 200 V300 H0 Z" fill="#1B3566" />
        <path d="M0 232 Q70 222 140 234 T200 228 V300 H0 Z" fill="#152B55" />
        {/* buckwheat flowers */}
        {Array.from({ length: 54 }, (_, i) => {
          const x = (i * 29 + 7) % 196 + 2
          const band = i % 4
          const y = 206 + band * 12 + ((i * 7) % 6) - 3
          const r = 1.35 + (i % 3) * 0.45
          return <circle key={i} cx={x} cy={y} r={r} fill="#E8EDF8" opacity={0.92 - band * 0.14} />
        })}
        {Array.from({ length: 18 }, (_, i) => {
          const x = (i * 41 + 15) % 194 + 3
          const y = 224 + (i % 3) * 11
          return <path key={i} d={`M${x} ${y} q 2.5 -6 5 0`} fill="none" stroke="#C9D4EA" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
        })}
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#E9EDF7" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(12), lineHeight: 1.12, letterSpacing: '-0.03em', color: '#F7F7F0', marginTop: q(2.4), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(5), lineHeight: 1.28, color: '#C2D1EF', marginTop: q(2), marginBottom: 0, maxWidth: q(50) }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#07122B" ink="#F7F7F0" soft="#A9BCE0" badgeBg="#EEF1F7" badgeInk="#0C1B3A" />
    </div>
  )
}

/* ── 08 · pd-nalgae — stark white + cobalt/black paper wings ───────────────── */

function CoverWings({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#FBFBF8', color: '#101114' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* geometric paper wings + flight arcs */}
        <g>
          <path d="M96 128 L196 74 L176 108 L196 130 L112 150 Z" fill="#1E43D4" />
          <path d="M118 142 L196 126 L170 154 L186 172 L124 166 Z" fill="#111318" opacity="0.92" />
          <path d="M104 156 L164 178 L138 184 L148 198 L96 176 Z" fill="#1E43D4" opacity="0.8" />
          <path d="M86 118 L196 52" fill="none" stroke="#111318" strokeWidth="1.1" />
          <path d="M72 132 Q130 78 196 64" fill="none" stroke="#1E43D4" strokeWidth="1" strokeDasharray="2.5 3.5" />
          <path d="M78 142 Q136 100 198 92" fill="none" stroke="#111318" strokeWidth="0.8" strokeDasharray="1.5 4" />
          <circle cx="196" cy="52" r="2.4" fill="#111318" />
          <circle cx="86" cy="118" r="2.2" fill="#1E43D4" />
        </g>
        {/* light frame accent */}
        <rect x="6" y="6" width="188" height="288" fill="none" stroke="#111318" strokeOpacity="0.12" strokeWidth="0.8" />
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#1E43D4" tracking="0.18em" />
      </div>

      <div className="relative z-10 mt-auto" style={{ padding: `0 ${q(6)} ${q(4.5)}`, marginTop: q(46) }}>
        <div className="flex items-stretch" style={{ gap: q(3) }}>
          <span aria-hidden style={{ width: q(2.2), background: '#1E43D4', borderRadius: q(1.1), flexShrink: 0 }} />
          <p
            lang="ko"
            data-cover-title
            className="font-black"
            style={{ fontSize: q(16.2), lineHeight: 1.12, letterSpacing: '-0.05em', color: '#101114', margin: 0 }}
          >
            {p.lines.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </p>
        </div>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(5.5), lineHeight: 1.24, color: '#494E5C', marginTop: q(2.4), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#FFFFFF" ink="#111318" soft="#4B5060" badgeBg="#1E43D4" badgeInk="#FFFFFF" />
    </div>
  )
}

/* ── 09 · pd-b-sagamt — vintage rose & charcoal envelope / wax seal ────────── */

function CoverLetter({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#F6E8DC', color: '#FFF6EE' }}>
      {/* rose top band */}
      <div className="relative z-10" style={{ background: '#A63B56', padding: `${q(5.2)} ${q(6)} ${q(4.6)}` }}>
        <Series text={p.series} color="#FFD9DE" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(11.6), lineHeight: 1.12, letterSpacing: '-0.025em', color: '#FFF6EE', marginTop: q(1.8), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(4.8), lineHeight: 1.26, color: '#FFD9DE', marginTop: q(1.6), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      {/* envelope illustration on cream */}
      <div className="relative min-h-0 flex-1">
        <svg aria-hidden viewBox="0 0 200 100" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full">
          {/* postmark waves */}
          <g fill="none" stroke="#B89484" strokeWidth="1.1" strokeLinecap="round" opacity="0.75">
            <path d="M20 26 q4 -4 8 0 t8 0 t8 0 t8 0" />
            <path d="M20 31 q4 -4 8 0 t8 0 t8 0 t8 0" />
            <path d="M20 36 q4 -4 8 0 t8 0 t8 0 t8 0" />
          </g>
          {/* envelope */}
          <g>
            <rect x="42" y="24" width="116" height="70" rx="4" fill="#EAD2C2" stroke="#B89484" strokeWidth="1.4" />
            <path d="M42 26 L100 66 L158 26" fill="#E2C5B2" stroke="#B89484" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M42 92 L84 58 M158 92 L116 58" fill="none" stroke="#C7A392" strokeWidth="1.1" />
            {/* wax seal */}
            <circle cx="100" cy="70" r="15" fill="#8F1A32" />
            <circle cx="100" cy="70" r="10.5" fill="none" stroke="#C9566C" strokeWidth="1.3" />
            <circle cx="100" cy="70" r="4" fill="#C9566C" opacity="0.7" />
          </g>
        </svg>
      </div>

      <MetaBar p={p} bg="#24242B" ink="#F8EFE6" soft="#D4C7BF" badgeBg="#F2D7A8" badgeInk="#3A1C26" pad="2.7cqw 6cqw 2.9cqw" />
    </div>
  )
}

/* ── 10 · pd-gohyang — Penguin tri-band with ochre/slate railway horizon ──── */

function CoverHometown({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#F3EAD6', color: '#1F1A12' }}>
      {/* cream title band */}
      <div className="relative z-10" style={{ padding: `${q(5.2)} ${q(6)} ${q(4.4)}` }}>
        <Series text={p.series} color="#8A4A0E" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(16.2), lineHeight: 1.12, letterSpacing: '-0.03em', color: '#1F1A12', marginTop: q(1.4), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-1 font-semibold" style={{ fontSize: q(5.5), lineHeight: 1.25, color: '#5B4B32', marginTop: q(1.2), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      {/* mid illustration band */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <svg aria-hidden viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="homeSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0A23A" />
              <stop offset="52%" stopColor="#C78730" />
              <stop offset="80%" stopColor="#6E6A66" />
              <stop offset="100%" stopColor="#3A4454" />
            </linearGradient>
          </defs>
          <rect width="200" height="100" fill="url(#homeSky)" />
          <circle cx="100" cy="56" r="17" fill="#F7D583" opacity="0.85" />
          {/* far hills */}
          <path d="M0 60 L30 52 L64 60 L104 50 L146 60 L200 54 L200 100 L0 100 Z" fill="#4C5B70" opacity="0.6" />
          {/* steam train on the horizon */}
          <g fill="#2A2E3A">
            <rect x="90" y="47" width="22" height="9" rx="1.6" />
            <rect x="94" y="41" width="7" height="7" rx="1" />
            <circle cx="95" cy="58" r="2" />
            <circle cx="108" cy="58" r="2" />
            <circle cx="103" cy="38" r="2.6" opacity="0.8" />
            <circle cx="108" cy="33" r="3.4" opacity="0.65" />
            <circle cx="114" cy="28" r="4.2" opacity="0.45" />
          </g>
          {/* converging rails + sleepers */}
          <g stroke="#241F1A" strokeLinecap="round">
            <path d="M98 60 L6 100 M102 60 L194 100" strokeWidth="1.5" fill="none" />
            <path d="M100 60 V100" strokeWidth="0.8" strokeDasharray="2 3" fill="none" opacity="0.6" />
            {Array.from({ length: 9 }, (_, i) => {
              const y = 64 + i * 4.2
              const half = 4 + i * 10
              return <path key={i} d={`M${100 - half} ${y} H${100 + half}`} strokeWidth={0.8 + i * 0.08} />
            })}
          </g>
        </svg>
      </div>

      <MetaBar p={p} bg="#303C4F" ink="#F7F1E3" soft="#C8D1DF" badgeBg="#E7B454" badgeInk="#2A3547" />
    </div>
  )
}

/* ── 11 · pd-chisuk — bold yellow & black Swiss diagonal typography ────────── */

function CoverSwiss({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden" style={{ background: '#FFD21F', color: '#101010' }}>
      {/* diagonal black stripes */}
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <g transform="rotate(-12 100 150)">
          <rect x="128" y="42" width="7" height="300" fill="#101010" />
          <rect x="142" y="42" width="7" height="300" fill="#101010" />
          <rect x="156" y="42" width="7" height="300" fill="#101010" />
          <rect x="170" y="42" width="14" height="300" fill="#101010" />
          <rect x="-30" y="204" width="260" height="4" fill="#101010" />
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#101010" tracking="0.2em" />
      </div>

      <div className="relative z-10" style={{ padding: `0 ${q(5)}`, marginTop: q(7), transform: 'rotate(-9deg)', transformOrigin: 'left center' }}>
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(26.5), lineHeight: 1.2, letterSpacing: '-0.05em', color: '#101010', margin: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <span
            className="mt-[3.5cqw] inline-block truncate font-extrabold uppercase"
            style={{ background: '#101010', color: '#FFD21F', fontSize: q(4.7), letterSpacing: '0.06em', lineHeight: 1.2, padding: '1.3cqw 2.6cqw', maxWidth: q(84), display: 'block' }}
          >
            {p.subtitle}
          </span>
        )}
      </div>

      <MetaBar p={p} bg="#101010" ink="#FFD21F" soft="#E5C24A" badgeBg="#FFD21F" badgeInk="#101010" />
    </div>
  )
}

/* ── 12 · pd-gwangyeom-sonata — fiery crimson & black piano keys / waves ──── */

function CoverSonata({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#0B0B0E', color: '#FFF7F2' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* fiery waves */}
        <path d="M0 214 Q40 160 86 196 T200 156 V300 H0 Z" fill="#B8172A" />
        <path d="M0 238 Q56 190 104 222 T200 188 V300 H0 Z" fill="#D6222F" />
        <path d="M0 262 Q60 226 118 248 T200 222 V300 H0 Z" fill="#FF7A1A" opacity="0.92" />
        {/* sound-wave arcs */}
        <g fill="none" stroke="#FF7A1A" strokeLinecap="round" opacity="0.5">
          <path d="M-10 190 A 70 70 0 0 1 60 120" strokeWidth="1.6" />
          <path d="M-18 190 A 92 92 0 0 1 74 98" strokeWidth="1.2" opacity="0.7" />
          <path d="M-26 190 A 114 114 0 0 1 88 76" strokeWidth="1" opacity="0.5" />
        </g>
        {/* piano keys fan */}
        <g>
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={8 + i * 21.5} y="212" width="19" height="86" rx="1.6" fill="#F5E9DC" stroke="#0B0B0E" strokeWidth="1.2" />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={20 + i * 21.5} y="212" width="11" height="52" rx="1.2" fill="#0B0B0E" stroke="#2A2A30" strokeWidth="0.8" />
          ))}
        </g>
        {/* ember sparks */}
        <g fill="#FF9A3C">
          <circle cx="42" cy="132" r="1.8" />
          <circle cx="156" cy="112" r="1.5" />
          <circle cx="118" cy="146" r="1.3" />
          <circle cx="174" cy="150" r="1.1" />
          <circle cx="70" cy="108" r="1.2" />
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#FF9A5C" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(13.4), lineHeight: 1.12, letterSpacing: '-0.03em', color: '#FFF7F2', marginTop: q(2.2), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(5.1), lineHeight: 1.26, color: '#FFC9BD', marginTop: q(1.6), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#000000" ink="#FFF7F2" soft="#E8B3A8" badgeBg="#FF7A1A" badgeInk="#170B04" />
    </div>
  )
}

/* ── 13 · pd-gyeonghui — soft lilac & sage modernist portrait silhouette ───── */

function CoverLilac({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#DDD1F2', color: '#2B1B3D' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* sage background arch + portrait shapes */}
        <path d="M104 300 V170 Q104 108 150 108 Q196 108 196 170 V300 Z" fill="#7FA088" opacity="0.55" />
        {/* hair */}
        <path d="M104 168 Q92 114 134 104 Q182 98 178 156 Q170 132 142 134 Q116 138 112 176 Z" fill="#3C2A4D" />
        {/* neck + shoulders */}
        <path d="M116 176 h28 v34 h-28 Z" fill="#F4EDE1" />
        <path d="M72 300 Q82 224 130 216 Q178 224 188 300 Z" fill="#7FA088" />
        {/* face */}
        <ellipse cx="130" cy="154" rx="29" ry="37" fill="#F4EDE1" />
        {/* hair fringe */}
        <path d="M101 150 Q106 112 136 110 Q166 112 160 150 Q148 126 128 132 Q110 138 105 158 Z" fill="#3C2A4D" />
        {/* blush */}
        <circle cx="114" cy="164" r="5.5" fill="#F0B7C8" opacity="0.85" />
        {/* minimalist collar */}
        <path d="M116 228 Q130 240 144 228 L130 218 Z" fill="#F4EDE1" opacity="0.9" />
        {/* abstract botanical sprig, lower left */}
        <g fill="none" stroke="#3F6B52" strokeWidth="1.6" strokeLinecap="round">
          <path d="M22 268 Q40 236 46 198" />
          <path d="M33 242 q-12 -6 -14 -18 q13 2 14 18" fill="#7FA088" stroke="none" />
          <path d="M38 224 q12 -8 24 -6 q-8 12 -24 6" fill="#7FA088" stroke="none" />
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#4C3A63" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(15.6), lineHeight: 1.12, letterSpacing: '-0.03em', color: '#2B1B3D', marginTop: q(2.2), marginBottom: 0, fontFamily: SERIF }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.extra && (
          <span className="block font-bold" lang="ko" style={{ fontSize: q(6.4), lineHeight: 1.1, color: '#55406F', marginTop: q(0.8), letterSpacing: '0.06em' }}>
            {p.extra}
          </span>
        )}
        {p.subtitle && (
          <p className="line-clamp-2 font-semibold" style={{ fontSize: q(5.4), lineHeight: 1.26, color: '#55406F', marginTop: q(1.6), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#2E2040" ink="#FAF5FF" soft="#D6C7EA" badgeBg="#D9C4F5" badgeInk="#2B1B3D" />
    </div>
  )
}

/* ── 14 · oer-gsb-0087 — sky blue & sunny yellow stacked books ─────────────── */

function CoverBookStack({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#56B6F2', color: '#0B2A52' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* clouds */}
        <g fill="#EAF7FF" opacity="0.9">
          <ellipse cx="40" cy="52" rx="22" ry="10" />
          <ellipse cx="56" cy="46" rx="15" ry="9" />
          <ellipse cx="172" cy="70" rx="20" ry="9" />
          <ellipse cx="158" cy="65" rx="12" ry="7" />
        </g>
        {/* sunny dots / sparkles */}
        <g stroke="#FFF9E8" strokeWidth="1.6" strokeLinecap="round">
          <path d="M170 118 v7 M166.5 121.5 h7" />
          <path d="M32 160 v6 M29 163 h6" />
          <path d="M184 158 v5 M181.5 160.5 h5" />
        </g>
        {/* stacked books */}
        <g>
          <rect x="36" y="220" width="128" height="18" rx="3" fill="#1C8C8C" />
          <rect x="44" y="225" width="112" height="7" rx="1.5" fill="#FFFDF2" />
          <rect x="48" y="201" width="124" height="18" rx="3" fill="#FF6B52" />
          <rect x="56" y="206" width="108" height="7" rx="1.5" fill="#FFFDF2" />
          <rect x="32" y="182" width="130" height="18" rx="3" fill="#FFD23F" />
          <rect x="40" y="187" width="114" height="7" rx="1.5" fill="#FFFDF2" />
          <rect x="50" y="163" width="118" height="18" rx="3" fill="#6C5CE0" />
          <rect x="58" y="168" width="102" height="7" rx="1.5" fill="#FFFDF2" />
          {/* top open book */}
          <path d="M62 150 Q86 140 100 148 Q114 140 138 150 L138 162 Q114 154 100 162 Q86 154 62 162 Z" fill="#FFFDF2" stroke="#0B2A52" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M100 148 V162" stroke="#0B2A52" strokeWidth="1.2" />
          <path d="M124 143 q5 -9 9 -2 q4 -8 8 0 l-2 9 l-6 2 l-7 -2 Z" fill="#FF6B52" />
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#123C6E" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(10.2), lineHeight: 1.12, letterSpacing: '-0.025em', color: '#0B2A52', marginTop: q(2.2), marginBottom: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-bold" style={{ fontSize: q(4.8), lineHeight: 1.26, color: '#123C6E', marginTop: q(1.8), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#0B2A52" ink="#FFF9E8" soft="#BFD8F2" badgeBg="#FFD23F" badgeInk="#0B2A52" />
    </div>
  )
}

/* ── 15 · oer-gsb-0156 — playful mint & orange geometric crocodile ─────────── */

function CoverCroc({ p }: { p: CoverCtx }) {
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#CBF1DE', color: '#0E3B2E' }}>
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {/* playful background shapes */}
        <circle cx="34" cy="112" r="6" fill="#9FE1C0" />
        <circle cx="176" cy="104" r="4" fill="#9FE1C0" />
        <path d="M18 190 l10 -14 l10 14 Z" fill="#9FE1C0" />
        {/* crocodile */}
        <g>
          {/* tail + body */}
          <path d="M200 224 L158 214 L184 250 Z" fill="#E35E0C" />
          <path d="M96 166 L204 140 L204 236 L110 230 Z" fill="#FF7A1A" />
          {/* back scales */}
          <path d="M126 158 l8 -10 l8 8 l12 -9 l10 8 l12 -8 l10 8 l12 -7 l4 12 Z" fill="#15543F" />
          {/* open mouth interior */}
          <path d="M92 178 L204 168 L204 212 L104 206 Z" fill="#7A1E0C" />
          {/* upper jaw */}
          <path d="M84 152 L204 132 L204 176 L96 184 Z" fill="#FF7A1A" />
          {/* lower jaw */}
          <path d="M96 208 L204 212 L204 240 L98 230 Z" fill="#E35E0C" />
          {/* teeth top row */}
          {[104, 120, 136, 152, 168, 184].map((x) => (
            <path key={`t${x}`} d={`M${x} ${182 - (x - 96) * 0.06} l6 14 l6 -15 Z`} fill="#FFFDF5" />
          ))}
          {/* teeth bottom row */}
          {[110, 126, 142, 158, 174, 188].map((x) => (
            <path key={`b${x}`} d={`M${x} ${208 + (x - 96) * 0.04} l6 -13 l6 14 Z`} fill="#FFFDF5" />
          ))}
          {/* eye */}
          <circle cx="146" cy="148" r="10.5" fill="#FFFDF5" />
          <circle cx="143" cy="149" r="4.6" fill="#12241E" />
          <circle cx="141.5" cy="147.5" r="1.3" fill="#FFFDF5" />
          {/* nostril */}
          <circle cx="96" cy="160" r="2.2" fill="#7A1E0C" />
          {/* belly stripes */}
          <g stroke="#C94F06" strokeWidth="1.6" strokeLinecap="round">
            <path d="M136 226 v8 M156 228 v8 M176 229 v8" />
          </g>
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color="#1E5B46" tracking="0.18em" />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(15), lineHeight: 1.14, letterSpacing: '-0.03em', color: '#0E3B2E', marginTop: q(2.2), marginBottom: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-2 font-bold" style={{ fontSize: q(5.2), lineHeight: 1.24, color: '#1E5B46', marginTop: q(1.6), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg="#0F3D2F" ink="#F0FBF4" soft="#B7DEC9" badgeBg="#FF8A2B" badgeInk="#2A1404" />
    </div>
  )
}

/* ── 16 · oer-kimchi-grammar — off-white & red/cobalt grammar cards ────────── */

function CoverGrammar({ p }: { p: CoverCtx }) {
  const cards = [
    { txt: '은/는', bg: '#C8261E', ink: '#FFF8EC', rot: -4, left: 6, top: 3 },
    { txt: '이/가', bg: '#1D44C8', ink: '#FFFFFF', rot: 3, left: 53, top: 0 },
    { txt: '을/를', bg: '#FFFDF8', ink: '#17171D', rot: 2, left: 9, top: 31 },
    { txt: '-고', bg: '#17171D', ink: '#FFD23F', rot: -3, left: 55, top: 29 },
  ]
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: '#FBF7EE', color: '#17171D' }}>
      {/* faint grid paper */}
      <svg aria-hidden viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <g stroke="#17171D" strokeOpacity="0.06" strokeWidth="0.8">
          {Array.from({ length: 11 }, (_, i) => (
            <path key={`v${i}`} d={`M${i * 20} 0 V300`} />
          ))}
          {Array.from({ length: 16 }, (_, i) => (
            <path key={`h${i}`} d={`M0 ${i * 20} H200`} />
          ))}
        </g>
      </svg>

      <div className="relative z-10" style={{ padding: `${q(5.2)} ${q(6)} 0` }}>
        <Series text={p.series} color="#C8261E" tracking="0.2em" />
        <p
          data-cover-title
          className="font-black"
          style={{ fontSize: q(11), lineHeight: 1.02, letterSpacing: '-0.03em', color: '#17171D', marginTop: q(1.8), marginBottom: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.extra && (
          <span className="block font-extrabold" lang="ko" style={{ fontSize: q(5.2), lineHeight: 1.2, color: '#C8261E', marginTop: q(1.2) }}>
            {p.extra}
          </span>
        )}
      </div>

      {/* flash-card grid */}
      <div aria-hidden className="relative" style={{ height: q(64), marginTop: q(2.4) }}>
        {cards.map((c) => (
          <span
            key={c.txt}
            className="absolute grid place-items-center font-black"
            style={{
              left: q(c.left),
              top: q(c.top),
              width: q(41),
              height: q(26),
              background: c.bg,
              color: c.ink,
              borderRadius: q(2.4),
              fontSize: q(9.8),
              lineHeight: 1,
              transform: `rotate(${c.rot}deg)`,
              boxShadow: c.bg === '#FFFDF8' ? `0 0 0 ${q(0.7)} #17171D inset, 0 ${q(1)} ${q(2.4)} rgba(23,23,29,0.18)` : `0 ${q(1)} ${q(2.4)} rgba(23,23,29,0.22)`,
            }}
          >
            {c.txt}
          </span>
        ))}
      </div>

      {p.subtitle && (
        <p
          className="relative z-10 line-clamp-2 font-semibold"
          style={{ padding: `0 ${q(6)} ${q(3.6)}`, fontSize: q(4.5), lineHeight: 1.28, color: '#4A4A57', margin: 0 }}
        >
          {p.subtitle}
        </p>
      )}

      <MetaBar p={p} bg="#17171D" ink="#FBF7EE" soft="#C9C9D2" badgeBg="#C8261E" badgeInk="#FFF8EC" />
    </div>
  )
}

/* ── fallback — deterministic typographic poster for any future book ──────── */

const FALLBACK_PALETTES = [
  { bg: '#173AC4', ink: '#FFFFFF', soft: '#D6E2FF', accent: '#FFD45A', badgeInk: '#12246E', foot: '#0E2585' },
  { bg: '#BE2C1B', ink: '#FFF4DD', soft: '#FFE2BC', accent: '#FFF0C4', badgeInk: '#5E1007', foot: '#7C170C' },
  { bg: '#0F3D3A', ink: '#F1FBF7', soft: '#BFE3DA', accent: '#FFD45A', badgeInk: '#12332F', foot: '#092A27' },
  { bg: '#2E2040', ink: '#FAF5FF', soft: '#D6C7EA', accent: '#D9C4F5', badgeInk: '#2B1B3D', foot: '#1F1530' },
]

function hashOf(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function CoverFallback({ p, seed }: { p: CoverCtx; seed: string }) {
  const pal = FALLBACK_PALETTES[hashOf(seed) % FALLBACK_PALETTES.length]
  return (
    <div className="relative flex h-full w-full flex-col" style={{ background: pal.bg, color: pal.ink }}>
      <div className="relative z-10" style={{ padding: `${q(5.4)} ${q(6)} 0` }}>
        <Series text={p.series} color={pal.accent} tracking="0.18em" />
        <span aria-hidden className="block" style={{ width: q(18), height: q(1.4), background: pal.accent, marginTop: q(2.4), borderRadius: q(0.7) }} />
        <p
          lang="ko"
          data-cover-title
          className="font-black"
          style={{ fontSize: q(12.2), lineHeight: 1.12, letterSpacing: '-0.03em', color: pal.ink, marginTop: q(9), marginBottom: 0 }}
        >
          {p.lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {p.subtitle && (
          <p className="line-clamp-3 font-semibold" style={{ fontSize: q(5), lineHeight: 1.28, color: pal.soft, marginTop: q(2), marginBottom: 0 }}>
            {p.subtitle}
          </p>
        )}
      </div>

      <MetaBar p={p} bg={pal.foot} ink={pal.ink} soft={pal.soft} badgeBg={pal.accent} badgeInk={pal.badgeInk} />
    </div>
  )
}

/* ── registry ─────────────────────────────────────────────────────────────── */

type CoverComponent = (props: { p: CoverCtx }) => JSX.Element

interface CoverDesign {
  key: string
  family: string
  Component: CoverComponent
}

const DESIGNS: Record<string, CoverDesign> = {
  'orig-vol1-hangul-daily': { key: 'hangul-blocks', family: 'typographic-poster', Component: CoverHangul },
  'orig-vol2-living-korea': { key: 'busan-dusk', family: 'literary-scene', Component: CoverBusan },
  'orig-vol3-folktales': { key: 'folk-waves', family: 'folk-art', Component: CoverFolk },
  'pd-unusu-joeun-nal': { key: 'rain-lamp', family: 'noir-scene', Component: CoverRainLamp },
  'pd-dongbaekkkot': { key: 'camellia', family: 'botanical-art', Component: CoverCamellia },
  'pd-bombom': { key: 'spring-split', family: 'color-split', Component: CoverSpring },
  'pd-memilkkot': { key: 'buckwheat-moon', family: 'literary-scene', Component: CoverBuckwheat },
  'pd-nalgae': { key: 'paper-wings', family: 'minimal-poster', Component: CoverWings },
  'pd-b-sagamt': { key: 'love-letter', family: 'tri-band', Component: CoverLetter },
  'pd-gohyang': { key: 'hometown-band', family: 'tri-band', Component: CoverHometown },
  'pd-chisuk': { key: 'swiss-diagonal', family: 'swiss-poster', Component: CoverSwiss },
  'pd-gwangyeom-sonata': { key: 'fire-sonata', family: 'abstract-art', Component: CoverSonata },
  'pd-gyeonghui': { key: 'lilac-portrait', family: 'portrait-art', Component: CoverLilac },
  'oer-gsb-0087': { key: 'stacked-books', family: 'storybook', Component: CoverBookStack },
  'oer-gsb-0156': { key: 'hungry-croc', family: 'storybook', Component: CoverCroc },
  'oer-kimchi-grammar': { key: 'grammar-cards', family: 'card-grid', Component: CoverGrammar },
}

/** Every bespoke cover design key, in catalog order. */
export const COVER_DESIGN_KEYS = Object.keys(DESIGNS)

export function coverDesignKey(book: { id?: string; slug?: string }): string {
  const id = String(book.id || book.slug || '')
  return DESIGNS[id]?.key || `fallback-${hashOf(id) % FALLBACK_PALETTES.length}`
}

/* Mini thumbnail palette for the Continue Reading card (hue-keyed, no artwork). */
const MINI_PALETTES = [
  { bg: '#173AC4', accent: '#FFD45A' },
  { bg: '#BE2C1B', accent: '#FFF4DD' },
  { bg: '#0D1535', accent: '#FFB648' },
  { bg: '#A01023', accent: '#FFF0CC' },
  { bg: '#1B4631', accent: '#FFD23F' },
  { bg: '#2E2040', accent: '#D9C4F5' },
]

export function coverMiniPalette(hue: number): { bg: string; accent: string } {
  const i = Math.abs(Math.round(Number.isFinite(hue) ? hue : 0)) % MINI_PALETTES.length
  return MINI_PALETTES[i]
}

/* ── the cover card ───────────────────────────────────────────────────────── */

export function BookCover({
  book,
  lang,
  pct = 0,
}: {
  book: CoverBook
  lang: UiLang
  pct?: number
}) {
  const design = DESIGNS[book.id]
  const title = splitTitle(book)
  const p: CoverCtx = {
    book,
    series: coverSeries(book, lang),
    author: coverAuthor(book.author),
    license: licenseLabel(book.license_code),
    level: coverLevel(book),
    subtitle: coverSubtitle(book),
    lines: title.lines,
    extra: title.extra,
  }
  const designKey = design?.key || `fallback-${hashOf(String(book.id || '')) % FALLBACK_PALETTES.length}`
  const family = design?.family || 'typographic-poster'
  const accent = design ? '#FFD45A' : FALLBACK_PALETTES[hashOf(String(book.id || '')) % FALLBACK_PALETTES.length].accent

  return (
    <div
      className="relative aspect-[2/3] w-full overflow-hidden rounded-[13px] shadow-card"
      style={{ containerType: 'inline-size' }}
      data-cover-id={book.id}
      data-cover-design={designKey}
      data-cover-family={family}
      data-cover-theme={designKey}
    >
      {design ? <design.Component p={p} /> : <CoverFallback p={p} seed={String(book.id || '')} />}

      {pct > 0 && (
        <span className="absolute inset-x-0 bottom-0 z-20 h-[3px] bg-black/25">
          <i className="block h-full" style={{ width: `${Math.min(100, Math.max(4, pct))}%`, background: accent }} />
        </span>
      )}
    </div>
  )
}
