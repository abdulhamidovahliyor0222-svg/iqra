import { motion, useReducedMotion } from 'motion/react'

/**
 * The app mark: "가" inside a royal-blue progress ring on a white squircle.
 *
 * Geometry is shared with `public/favicon.svg` and the PNG icons so the tab,
 * the home-screen icon and the in-app mark stay the same object at every size.
 * The ring is real progress (`progress` 0–1), defaulting to the logo's own
 * 300° sweep.
 */

const R = 23
/** The mark's own sweep — 300°, as drawn in the favicon. */
export const KIIP_SWEEP = 300 / 360

const TRACK = '#DCE8FB'
const ROYAL = '#0066FF'

export type KiipLogoProps = {
  size?: number
  /** Share of the ring to fill, 0–1. */
  progress?: number
  /** Seconds before the entrance starts. */
  delay?: number
  className?: string
  /** Accessible name; omit where the mark sits next to a heading and is decorative. */
  label?: string
}

export function KiipLogo({
  size = 34,
  progress = KIIP_SWEEP,
  delay = 0.04,
  className,
  label,
}: KiipLogoProps) {
  const reduce = useReducedMotion()
  const p = Math.max(0, Math.min(1, progress))

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <rect x="0.5" y="0.5" width="63" height="63" rx="15" fill="#FFFFFF" stroke="#E4EAF4" />
      <circle cx="32" cy="32" r={R} fill="none" stroke={TRACK} strokeWidth="2.6" />
      <g transform="rotate(-90 32 32)">
        <motion.circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          stroke={ROYAL}
          strokeWidth="2.6"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: p }}
          transition={{ type: 'spring', stiffness: 55, damping: 15, delay }}
        />
      </g>
      <motion.g
        initial={reduce ? false : { opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 20, delay: delay + 0.08 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      >
        {/* ㄱ */}
        <path
          d="M21.5 24H32.6C32.6 27 29.5 34 23.6 39.2"
          fill="none"
          stroke={ROYAL}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* ㅏ */}
        <path
          d="M39.2 20.6V44.5M39.2 31.5H44.2"
          fill="none"
          stroke={ROYAL}
          strokeWidth="3.9"
        />
      </motion.g>
    </svg>
  )
}
