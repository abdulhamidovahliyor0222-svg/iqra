import { motion, useReducedMotion } from 'motion/react'

/**
 * The app mark: the Suzani-knot emblem — a gold nuqta diamond over a woven royal-blue and
 * teal knot around a twelve-petal rosette — inside the white squircle badge.
 *
 * `public/iqra-logo.png` is cut from the same artwork as the app icons and the favicon
 * (`scripts/make-uzbek-logo-assets.py`), so the tab, the home-screen icon, the certificate,
 * the share card and this badge stay the same object at every size.
 *
 * `progress` (0–1) fills the badge's own edge with a royal-blue stroke — the same progress
 * reading the old ring gave on the Bugun header, now wrapped around the badge instead of
 * floating outside it. Leave it at 0 and the badge keeps its plain hairline edge.
 */

/** Corner radius of the badge, as a share of its side. */
const RADIUS = 0.26
const HAIRLINE = '#E4EAF4'
const TRACK = '#EAF0FA'
const ROYAL = '#0066FF'

export type KiipLogoProps = {
  size?: number
  /** Share of the badge edge to fill, 0–1 (0 = no progress stroke). */
  progress?: number
  /** Seconds before the entrance starts. */
  delay?: number
  className?: string
  /** Accessible name; omit where the mark sits next to a heading and is decorative. */
  label?: string
}

export function KiipLogo({
  size = 34,
  progress = 0,
  delay = 0.04,
  className,
  label,
}: KiipLogoProps) {
  const reduce = useReducedMotion()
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
          stroke={p > 0 ? TRACK : HAIRLINE}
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
            stroke={ROYAL}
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
        className="absolute inset-0 grid place-items-center overflow-hidden bg-white shadow-[0_1px_2px_rgba(16,32,64,0.10),0_6px_14px_-9px_rgba(16,32,64,0.45)] transition-shadow duration-300 group-hover:shadow-[0_2px_4px_rgba(16,32,64,0.12),0_10px_20px_-9px_rgba(16,32,64,0.5)]"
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
          draggable={false}
          className="block h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.05]"
        />
      </motion.div>
    </div>
  )
}
