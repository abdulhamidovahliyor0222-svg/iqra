import { motion, useReducedMotion } from 'motion/react'
import { useTheme } from '../lib/theme'

/**
 * The app mark: the Suzani-knot emblem — a gold nuqta diamond over a woven royal-blue and
 * teal knot around a twelve-petal rosette — inside a rounded squircle badge.
 *
 * Two badges, one emblem:
 *   • `light` — the crisp white/soft-ice squircle on light-mode cards, sheets and certificates.
 *   • `dark`  — a deep midnight-navy / frosted glass squircle (`#0B1B3D` with a thin white
 *     edge and a soft royal-blue → turquoise inner glow) holding the luminous emblem variant
 *     `public/iqra-logo-luminous.png`, so the knot reads razor-sharp on the dark navy Landing
 *     header/footer and in Night mode without a jarring white box.
 *
 * `tone="auto"` (the default) follows the active Day/Night theme; pass `tone="dark"` on
 * surfaces that are always midnight-navy regardless of the theme (the Landing header/footer).
 *
 * `progress` (0–1) fills the badge's own edge with a stroke — royal blue on light, bright
 * turquoise on dark — the same progress reading the old ring gave on the Bugun header, now
 * wrapped around the badge instead of floating outside it. Leave it at 0 and the badge keeps
 * its plain hairline edge.
 */

/** Corner radius of the badge, as a share of its side. */
const RADIUS = 0.26
const HAIRLINE = '#E4EAF4'
const TRACK = '#EAF0FA'
const ROYAL = '#0066FF'
const DARK_HAIRLINE = 'rgba(255,255,255,0.16)'
const DARK_TRACK = 'rgba(255,255,255,0.22)'
const TURQUOISE = '#5FE0CF'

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
        className="absolute inset-0"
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

      <motion.div
        className={
          dark
            ? 'absolute inset-0 grid place-items-center overflow-hidden border border-white/15 transition-shadow duration-300'
            : 'absolute inset-0 grid place-items-center overflow-hidden border border-transparent bg-white shadow-[0_1px_2px_rgba(16,32,64,0.10),0_6px_14px_-9px_rgba(16,32,64,0.45)] transition-shadow duration-300 group-hover:shadow-[0_2px_4px_rgba(16,32,64,0.12),0_10px_20px_-9px_rgba(16,32,64,0.5)]'
        }
        style={{
          borderRadius: `${RADIUS * 100}%`,
          ...(dark
            ? {
                // midnight-navy glass: a royal-blue glow from the top-left and a turquoise
                // breath from the bottom-right, over #0B1B3D, with a soft inner rim light.
                background:
                  'radial-gradient(86% 86% at 82% 94%, rgba(0,229,195,0.30) 0%, rgba(0,229,195,0) 58%), radial-gradient(118% 118% at 24% 8%, rgba(62,139,255,0.44) 0%, rgba(13,33,76,0.96) 48%, rgba(8,21,51,0.98) 100%)',
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,0.16), inset 0 0 12px rgba(62,139,255,0.26), 0 6px 16px -8px rgba(0,0,0,0.55)',
              }
            : {}),
        }}
        initial={reduce ? false : { opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 22, delay }}
      >
        {/* the asset already holds the emblem at 84 % of its square, so the badge gives it the
            same breathing room the app icons have */}
        <motion.img
          src={dark ? '/iqra-logo-luminous.png' : '/iqra-logo.png'}
          alt=""
          width={size}
          height={size}
          draggable={false}
          className="block h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.05]"
        />
      </motion.div>
    </div>
  )
}
