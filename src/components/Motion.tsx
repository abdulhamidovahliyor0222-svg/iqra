import { useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { cx } from './ui'
import { SPRING_HOVER, SPRING_PILL, SPRING_PRESS, SPRING_REVEAL } from '../lib/spring'

export { SPRING_HOVER, SPRING_PILL, SPRING_PRESS, SPRING_REVEAL }

/**
 * v12 micro-interactions, shared by the landing page and the app:
 *
 *   TiltCard     — smooth 3D interactive tilt & layered depth (pointer-driven, springs back);
 *   PopNumber    — number pop-in on XP / Streak / Hint counters when the value changes;
 *   SuccessCheck — animated checkmark drawn with SVG pathLength;
 *   AvatarStack  — overlapping Jamoa avatars where hovering one lifts it and its neighbors.
 */

export function TiltCard({
  children,
  className,
  max = 7,
  scale = 1.015,
  testId,
  tilt = true,
}: {
  children: ReactNode
  className?: string
  /** maximum tilt in degrees */
  max?: number
  scale?: number
  testId?: string
  /** v12.1 — false keeps the card perfectly still under the pointer (touchable/editable cards) */
  tilt?: boolean
}) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement | null>(null)
  const [state, setState] = useState({ rx: 0, ry: 0, active: false })

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tilt || reduce || !ref.current) return
    if (e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    setState({ rx: -y * max, ry: x * max, active: true })
  }
  const onLeave = () => setState({ rx: 0, ry: 0, active: false })

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cx('relative [transform-style:preserve-3d]', className)}
      style={{ perspective: 1100 }}
      data-testid={testId}
      data-tilt="true"
    >
      <motion.div
        animate={{
          rotateX: state.rx,
          rotateY: state.ry,
          scale: tilt && state.active && !reduce ? scale : 1,
        }}
        transition={{ type: 'spring', stiffness: 220, damping: 22, mass: 0.6 }}
        style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  )
}

export function PopNumber({
  value,
  className,
  children,
}: {
  value: string | number
  className?: string
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  return (
    <motion.span
      key={String(value)}
      initial={reduce ? false : { scale: 0.82, opacity: 0.6 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 16, mass: 0.5 }}
      className={cx('inline-flex items-baseline', className)}
      data-pop={String(value)}
    >
      {children ?? value}
    </motion.span>
  )
}

export function SuccessCheck({ size = 56, className, testId = 'success-check' }: { size?: number; className?: string; testId?: string }) {
  const reduce = useReducedMotion()
  return (
    <span
      className={cx('inline-grid place-items-center', className)}
      style={{ width: size, height: size }}
      data-testid={testId}
      aria-hidden
    >
      <svg viewBox="0 0 56 56" width={size} height={size} fill="none">
        <motion.circle
          cx="28"
          cy="28"
          r="24"
          stroke="rgb(var(--c-good))"
          strokeWidth="3"
          strokeLinecap="round"
          initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{ rotate: -90, transformOrigin: '28px 28px' }}
        />
        <motion.path
          d="M17 29.5l7.5 7.5L39.5 20"
          stroke="rgb(var(--c-good))"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: reduce ? 0 : 0.25, ease: 'easeOut' }}
        />
      </svg>
    </span>
  )
}

export interface StackPerson {
  name: string
  initial?: string
  color?: string
}

/** A tiny SVG tick that draws itself with stroke-dashoffset — used on task completion. */
export function AnimatedTick({ size = 14, className }: { size?: number; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" className={className} aria-hidden>
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
      />
    </svg>
  )
}

/**
 * Rolling-digit odometer for XP / Streak / Hint counters: every digit sits in a clipped column and
 * rolls up/down (spring) when its value changes, while non-digits stay still.
 */
export function Odometer({ value, className }: { value: string | number; className?: string }) {
  const reduce = useReducedMotion()
  const str = String(value)
  const chars = [...str]
  return (
    <span className={cx('num inline-flex items-baseline tabular-nums', className)} aria-label={str} data-odometer={str}>
      {chars.map((c, i) =>
        /\d/.test(c) ? (
          <span
            key={i}
            className="relative inline-block overflow-hidden align-baseline"
            style={{ minWidth: '0.62em', height: '1.06em' }}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={c}
                initial={reduce ? false : { y: '0.95em', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '-0.95em', opacity: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.5 }}
                className="absolute inset-0 flex items-center justify-center"
              >
                {c}
              </motion.span>
            </AnimatePresence>
          </span>
        ) : (
          <span key={i}>{c}</span>
        ),
      )}
    </span>
  )
}

/**
 * Overlapping avatar stack. Hovering it fans the stack out (smooth spring); hovering/focusing one
 * avatar lifts it and its immediate neighbors («neighbor-lifting»). Tapping fans it on touch too.
 */
export function AvatarStack({
  people,
  size = 34,
  max = 5,
  fan = true,
}: {
  people: StackPerson[]
  size?: number
  max?: number
  fan?: boolean
}) {
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const shown = people.slice(0, max)
  const colors = ['#1E6F73', '#2F9E97', '#14383A', '#B97A16', '#4F9D99', '#3E7C7A']
  const mid = (shown.length - 1) / 2
  return (
    <div
      className="flex items-center"
      data-testid="avatar-stack"
      aria-label={people.map((p) => p.name).join(', ')}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => { setOpen(false); setHover(null) }}
      onClick={() => setOpen((v) => !v)}
    >
      {shown.map((p, i) => {
        const spread = fan && open && !reduce ? (i - mid) * size * 0.16 : 0
        const lift = hover === null ? 0 : hover === i ? -8 : Math.abs(hover - i) === 1 ? -4 : 0
        const rot = fan && open && !reduce ? (i - mid) * 5 : 0
        return (
          <motion.span
            key={`${p.name}-${i}`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => { setHover(i); setOpen(true) }}
            onBlur={() => { setHover(null); setOpen(false) }}
            tabIndex={0}
            animate={{ x: spread, y: reduce ? 0 : lift, rotate: rot, scale: hover === i ? 1.08 : 1 }}
            transition={{ type: 'spring', stiffness: 380, damping: 24 }}
            className="relative grid shrink-0 place-items-center rounded-full font-extrabold text-white ring-2 ring-card"
            style={{
              width: size,
              height: size,
              marginLeft: i === 0 ? 0 : -size * 0.28,
              background: p.color || colors[i % colors.length],
              fontSize: Math.max(10, size * 0.4),
              zIndex: hover === i ? 20 : shown.length - i,
            }}
            title={p.name}
          >
            {(p.initial || p.name.trim().charAt(0) || 'I').toUpperCase()}
          </motion.span>
        )
      })}
      {people.length > max && (
        <span
          className="relative grid shrink-0 place-items-center rounded-full bg-inset text-[10px] font-bold text-ink2 ring-2 ring-card"
          style={{ width: size, height: size, marginLeft: -size * 0.28 }}
        >
          +{people.length - max}
        </span>
      )}
    </div>
  )
}
