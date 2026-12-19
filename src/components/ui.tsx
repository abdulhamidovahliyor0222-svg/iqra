import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useEffect, useId } from 'react'
import { actions, useApp } from '../lib/store'
import { SPRING_PILL, SPRING_PRESS } from '../lib/spring'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ── header ─────────────────────────────────────────────────────────────── */

export function Header({
  title,
  sub,
  right,
  mark,
  size = 'lg',
}: {
  title: string
  sub?: string
  right?: ReactNode
  /** Small brand mark shown before the title. */
  mark?: ReactNode
  size?: 'lg' | 'md'
}) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        {mark ? <div className="shrink-0 pt-[3px]">{mark}</div> : null}
        <div className="min-w-0">
          <h1 className={size === 'lg' ? 't-display' : 't-title'}>{title}</h1>
          {sub ? <p className="t-secondary mt-1 text-ink2">{sub}</p> : null}
        </div>
      </div>
      {right ? <div className="shrink-0 pt-1.5">{right}</div> : null}
    </header>
  )
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="t-micro text-ink3">{children}</span>
      {right ? <span className="t-caption font-semibold text-ink3">{right}</span> : null}
    </div>
  )
}

/* ── segmented control with a shared-layout pill ────────────────────────── */

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  id,
  size = 'md',
}: {
  items: { key: T; label: string }[]
  value: T
  onChange: (v: T) => void
  id?: string
  size?: 'md' | 'sm'
}) {
  const uid = useId()
  const layoutId = `${id ?? 'seg'}-${uid}`
  return (
    <div className={cx('flex rounded-full bg-inset p-1', size === 'sm' ? 'text-[12.5px]' : 'text-[14px]')}>
      {items.map((it) => {
        const on = it.key === value
        return (
          <motion.button
            key={it.key}
            type="button"
            onClick={() => onChange(it.key)}
            data-testid={id ? `seg-${id}-${it.key}` : undefined}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_PRESS}
            className={cx(
              'relative flex min-h-[44px] flex-1 items-center justify-center rounded-full px-2 transition-colors',
              size === 'sm' ? 'py-1.5' : 'py-2',
              on ? 'text-ink' : 'text-ink2',
            )}
            aria-pressed={on}
          >
            {on && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-card shadow-[0_1px_3px_rgba(0,0,0,.10)]"
                transition={SPRING_PILL}
              />
            )}
            <span className={cx('relative z-10 whitespace-nowrap font-semibold', size === 'sm' && 'font-medium')}>
              {it.label}
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}

/* ── Korean / Korean + Uzbek toggle ─────────────────────────────────────── */

/**
 * One persisted switch shared by the dialogue and the oral tasks: Uzbek glosses
 * on, or Korean only so a Korean friend or teacher can practise alongside.
 */
export function LangToggle({ compact }: { compact?: boolean }) {
  const s = useApp()
  const on = s.bilingual
  return (
    <button
      onClick={() => actions.setBilingual(!on)}
      aria-pressed={on}
      aria-label={on ? '한국어 + Oʻzbekcha — o‘zbekcha izohlarni yopish' : '한국어만 — o‘zbekcha izohlarni yoqish'}
      className={cx(
        'tap inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold',
        on ? 'border-accentEdge bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
        compact && 'px-2',
      )}
    >
      <span lang="ko">한국어</span>
      <span className="text-ink3">{on ? '+ UZ' : ''}</span>
    </button>
  )
}

/* ── circular progress ring ─────────────────────────────────────────────── */

export function Ring({
  value,
  size = 68,
  stroke = 6,
  children,
  tone = 'accent',
}: {
  value: number
  size?: number
  stroke?: number
  children?: ReactNode
  tone?: 'accent' | 'good'
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#DCE8FB" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone === 'good' ? '#1DB954' : '#1E6F73'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c - (clamped / 100) * c }}
          transition={{ type: 'spring', stiffness: 90, damping: 20 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

/* ── dot matrix ─────────────────────────────────────────────────────────── */

export function Dots({
  days = 14,
  done = 0,
  current,
  pattern,
}: {
  days?: number
  done?: number
  current?: number
  pattern?: boolean[]
}) {
  const cells = Array.from({ length: days }).map((_, i) => pattern?.[i] ?? i < done)
  return (
    <div className="flex items-center gap-[6px]">
      {cells.map((isDone, i) => {
        const isToday = i === (current ?? days - 1)
        return (
          <span
            key={i}
            className={cx(
              'block rounded-full transition-colors',
              isDone ? 'bg-accent' : isToday ? 'border-[1.5px] border-accent bg-accentSoft' : 'bg-dot',
            )}
            style={{ width: 7, height: 7 }}
          />
        )
      })}
    </div>
  )
}

/* ── list row ───────────────────────────────────────────────────────────── */

export function Row({
  onClick,
  children,
  className,
  disabled,
  label,
}: {
  onClick?: () => void
  children: ReactNode
  className?: string
  disabled?: boolean
  label?: string
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cx(
        'row text-left',
        onClick && !disabled && 'tap active:bg-active',
        disabled && 'opacity-45',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

/* ── bottom sheet ───────────────────────────────────────────────────────── */

export function Sheet({
  open,
  onClose,
  children,
  labelledBy,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  labelledBy?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.button
            aria-label="Yopish"
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            className="relative w-full max-w-[560px] rounded-t-[28px] bg-card px-6 pb-8 pt-3 shadow-lift"
            initial={{ y: 40, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-dot" />
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/* ── toast ──────────────────────────────────────────────────────────────── */

export function Toast({ text, show }: { text: string; show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.7 }}
          className="pointer-events-none fixed inset-x-0 bottom-[104px] z-40 mx-auto w-fit whitespace-nowrap rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-canvas backdrop-blur"
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ── micro-interactions: crossfade icons w/ blur · pulse to confirm ──────── */

/**
 * Two icons crossfade through a short blur when the state flips (NightOps v3 motion):
 * the outgoing glyph leaves with blur(4px) while the incoming one resolves in place.
 */
export function IconSwap({
  show,
  on,
  off,
  size = 19,
  className,
}: {
  show: boolean
  on: ReactNode
  off: ReactNode
  size?: number
  className?: string
}) {
  return (
    <span className={cx('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <AnimatePresence initial={false}>
        <motion.span
          key={show ? 'on' : 'off'}
          initial={{ opacity: 0, scale: 0.8, filter: 'blur(5px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.8, filter: 'blur(5px)' }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          className="absolute inset-0 grid place-items-center"
        >
          {show ? on : off}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** A soft ring that expands and fades the moment a tap is confirmed (step done, answer locked). */
export function PulseConfirm({ pulseKey, tone = 'good' }: { pulseKey: number; tone?: 'good' | 'accent' }) {
  if (!pulseKey) return null
  return (
    <motion.span
      key={pulseKey}
      aria-hidden
      data-testid="pulse-confirm"
      className={cx(
        'pointer-events-none absolute inset-0 rounded-full border-2',
        tone === 'good' ? 'border-good' : 'border-accent',
      )}
      initial={{ opacity: 0.75, scale: 0.9 }}
      animate={{ opacity: 0, scale: 1.85 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
    />
  )
}

/* ── small bits ─────────────────────────────────────────────────────────── */

export function CheckDot({ state }: { state: 'done' | 'current' | 'todo' }) {
  if (state === 'done')
    return (
      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-good">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
          <path d="M5 13l4.2 4.2L19 7.5" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  if (state === 'current')
    return (
      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-accent">
        <span className="h-[7px] w-[7px] rounded-full bg-card" />
      </span>
    )
  return <span className="h-[26px] w-[26px] shrink-0 rounded-full border-[1.5px] border-dot" />
}

/* ── session shell: hides the tab bar, pins the primary action ───────────── */

export function Session({
  onBack,
  steps,
  right,
  children,
  footer,
  bare,
}: {
  onBack: () => void
  steps?: { total: number; done: number }
  right?: ReactNode
  children: ReactNode
  footer?: ReactNode
  bare?: boolean
}) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas">
      <div className={cx('mx-auto w-full max-w-[560px] pt-2', bare ? 'px-0' : 'px-6')}>
        <BackBar onBack={onBack} steps={steps} right={right} />
        <div className="h-3" />
        {children}
        <div className="h-36" />
      </div>
      {footer ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center">
          <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
            {footer}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="btn-primary tap">
      {children}
    </button>
  )
}

export function BackBar({
  onBack,
  right,
  steps,
}: {
  onBack: () => void
  right?: ReactNode
  steps?: { total: number; done: number }
}) {
  return (
    <div className="flex items-center gap-3 pt-1">
      <button
        onClick={onBack}
        aria-label="Orqaga"
        className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="flex flex-1 items-center gap-1.5">
        {steps
          ? Array.from({ length: steps.total }).map((_, i) => (
              <span key={i} className={cx('stepseg', i < steps.done && 'stepseg-on')} />
            ))
          : null}
      </div>
      <div className="flex min-w-[52px] shrink-0 items-center justify-end">{right}</div>
    </div>
  )
}
