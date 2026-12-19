import { motion, useReducedMotion } from 'motion/react'
import { useTheme } from '../lib/theme'

/**
 * The app mark: the Suzani-knot emblem — a gold nuqta diamond over a woven royal-blue and
 * teal knot around a twelve-petal rosette — inside a rounded squircle badge.
 *
 * Two badges, one emblem:
 *   • `light` — the crisp white squircle on light-mode cards, sheets and certificates.
 *   • `dark`  — a jewel-like standout badge for the midnight-navy Landing header/footer and Night
 *     surfaces: a bright frosted ice-gold squircle (`#FFFFFF → #EAF6FF → #D7F5F0`) wrapped in a
 *     turquoise → gold conic rim with a soft outer glow, holding the full-colour emblem
 *     `public/iqra-logo.png`. The bright crystal sits on the dark navy so the mark reads at once at
 *     390 px without looking like a flat white box; a slow sheen sweeps the glass (off under
 *     `prefers-reduced-motion`).
 *
 * `tone="auto"` (the default) follows the active Day/Night theme; pass `tone="dark"` on
 * surfaces that are always midnight-navy regardless of the theme (the Landing header/footer).
 *
 * `progress` (0–1) fills the badge's own edge with a stroke — royal blue on light, bright
 * turquoise on dark — wrapped around the badge instead of floating outside it.
 */

/** Corner radius of the badge, as a share of its side. */
const RADIUS = 0.26
const HAIRLINE = '#E4EAF4'
const TRACK = '#EAF0FA'
const ROYAL = '#0066FF'
const DARK_HAIRLINE = 'rgba(255,255,255,0.32)'
const DARK_TRACK = 'rgba(255,255,255,0.55)'
const TURQUOISE = '#A8E6DC'

export type LogoTheme = 'auto' | 'light' | 'dark'

export type KiipLogoProps = {
  size?: number
  /** Share of the badge edge to fill, 0–1 (0 = no progress stroke). */
  progress?: number
  /** Seconds before the entrance starts. */
  delay?: number
  className?: string
  /** Accessible name; omit where the mark sits next to a heading and is decorative. */
  label?: string
  /**
   * Badge surface. `auto` follows the Day/Night theme; force `dark` on surfaces that stay
   * midnight-navy in both themes (Landing header and footer).
   */
  tone?: LogoTheme
}

export function KiipLogo({
  size = 34,
  progress = 0,
  delay = 0.04,
  className,
  label,
  tone = 'auto',
}: KiipLogoProps) {
  const reduce = useReducedMotion()
  const { theme } = useTheme()
  const dark = tone === 'dark' || (tone === 'auto' && theme === 'dark')
  const p = Math.max(0, Math.min(1, progress))

  // The badge edge, drawn in the logo's own pixel grid so the stroke stays hairline-crisp.
  const edge = 0.75
  const side = size - edge * 2
  const radius = Math.max(2, side * RADIUS)
  const perimeter = 4 * (side - 2 * radius) + 2 * Math.PI * radius
  const rimWidth = Math.max(1.6, size * 0.065)

  return (
    <div
      className={`group relative shrink-0 ${className ?? ''}`}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-logo-tone={dark ? 'dark' : 'light'}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 z-10"
        aria-hidden
        focusable="false"
      >
        <rect
          x={edge}
          y={edge}
          width={side}
          height={side}
          rx={radius}
          fill="none"
          stroke={p > 0 ? (dark ? DARK_TRACK : TRACK) : dark ? DARK_HAIRLINE : HAIRLINE}
          strokeWidth={p > 0 ? 1.6 : 1.1}
        />
        {p > 0 && (
          <motion.rect
            x={edge}
            y={edge}
            width={side}
            height={side}
            rx={radius}
            fill="none"
            stroke={dark ? TURQUOISE : ROYAL}
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeDasharray={perimeter}
            initial={reduce ? false : { strokeDashoffset: perimeter }}
            animate={{ strokeDashoffset: perimeter * (1 - p) }}
            transition={{ type: 'spring', stiffness: 55, damping: 15, delay }}
          />
        )}
      </svg>

      {dark ? (
        <motion.div
          className="absolute inset-0 overflow-hidden transition-shadow duration-300"
          style={{
            borderRadius: `${RADIUS * 100}%`,
            padding: rimWidth,
            background:
              'conic-gradient(from 205deg, #A8E6DC 0deg, #FFFFFF 62deg, #F1D27A 132deg, #A8E6DC 205deg, #FFFFFF 280deg, #F1D27A 340deg, #A8E6DC 360deg)',
            boxShadow:
              '0 0 0 1px rgba(255,255,255,0.32), 0 0 14px rgba(95,224,207,0.62), 0 0 26px rgba(232,197,107,0.30), 0 8px 18px -6px rgba(0,229,195,0.55)',
          }}
          initial={reduce ? false : { opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22, delay }}
        >
          <div
            className="relative grid h-full w-full place-items-center overflow-hidden"
            style={{
              borderRadius: '23%',
              background: 'linear-gradient(145deg, #FFFFFF 0%, #EAF6FF 44%, #D7F5F0 100%)',
              boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.95), inset 0 -3px 6px rgba(20,120,130,0.20)',
            }}
          >
            <motion.img
              src="/iqra-logo.png"
              alt=""
              width={size}
              height={size}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="block h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.06]"
            />
            {!reduce && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 w-[55%]"
                style={{
                  background:
                    'linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.9) 50%, rgba(255,255,255,0) 100%)',
                }}
                initial={{ x: '-150%', skewX: -18 }}
                animate={{ x: ['-150%', '290%'] }}
                transition={{ duration: 1.05, repeat: Infinity, repeatDelay: 3.6, ease: 'easeInOut', delay: delay + 0.9 }}
              />
            )}
          </div>
        </motion.div>
      ) : (
        <motion.div
          className="absolute inset-0 grid place-items-center overflow-hidden border border-transparent bg-white shadow-[0_1px_2px_rgba(16,32,64,0.10),0_6px_14px_-9px_rgba(16,32,64,0.45)] transition-shadow duration-300 group-hover:shadow-[0_2px_4px_rgba(16,32,64,0.12),0_10px_20px_-9px_rgba(16,32,64,0.5)]"
          style={{ borderRadius: `${RADIUS * 100}%` }}
          initial={reduce ? false : { opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22, delay }}
        >
          {/* the asset already holds the emblem at 84 % of its square, so the badge gives it the
              same breathing room the app icons have */}
          <motion.img
            src="/iqra-logo.png"
            alt=""
            width={size}
            height={size}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="block h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.05]"
          />
        </motion.div>
      )}
    </div>
  )
}
