import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Lightbulb } from 'lucide-react'
import { cx } from './ui'
import { Odometer } from './Motion'
import { actions, hintsOf, useApp } from '../lib/store'
import { subscribeHintEvents, type HintEvent } from '../lib/hints'
import { pick } from '../lib/i18n'

/**
 * Maslahat (hint) UI shared by every test and drill:
 *
 *   HintPill          — the `💡 3 maslahat` counter for headers (daily + earned bonus);
 *   HintRevealButton  — the `Maslahat (Tarjima)` toggle under a Korean prompt;
 *   useHintReveal()   — per-question reveal state: one charge per question per attempt, then free
 *                       to hide/show while the attempt lasts;
 *   HintToast         — global feedback for earned hints and the empty-pool message.
 */

export function HintPill({
  compact,
  className,
  testId = 'hint-pill',
}: {
  compact?: boolean
  className?: string
  testId?: string
}) {
  const s = useApp()
  const h = hintsOf(s)
  const total = h.daily + h.bonus
  return (
    <span
      data-testid={testId}
      title={`Bugun: ${h.daily} · Bonus: ${h.bonus}`}
      aria-label={`${total} maslahat — bugun ${h.daily}, bonus ${h.bonus}`}
      className={cx(
        'chip num shrink-0 gap-1',
        total > 0 ? 'bg-accentSoft text-accent' : 'bg-inset text-ink3',
        className,
      )}
    >
      <Lightbulb size={11} />
      {compact ? <Odometer value={total} /> : (<><Odometer value={total} /> {pick('maslahat', 'hints')}</>)}
    </span>
  )
}

export function HintRevealButton({
  paid,
  visible,
  onClick,
  label = 'Maslahat (Tarjima)',
  testId = 'hint-button',
  className,
}: {
  paid: boolean
  visible: boolean
  onClick: () => void
  label?: string
  testId?: string
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={visible}
      data-testid={testId}
      className={cx(
        'tap inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
        visible
          ? 'bg-accentSoft text-accent ring-1 ring-accentEdge'
          : 'bg-card text-accent ring-1 ring-hairline active:bg-accentSoft',
        className,
      )}
    >
      <Lightbulb size={12} />
      {visible && paid ? 'Tarjimani yopish' : label}
    </button>
  )
}

/**
 * Per-attempt reveal state backed by the persistent hint balance.
 * `toggle(id)` charges once for that id and flips visibility afterwards for free.
 */
export function useHintReveal() {
  const [paid, setPaid] = useState<Record<string, boolean>>({})
  const [visible, setVisible] = useState<Record<string, boolean>>({})

  const isPaid = (id: string) => Boolean(paid[id])
  const isVisible = (id: string) => Boolean(visible[id])

  const toggle = (id: string) => {
    if (paid[id]) {
      setVisible((v) => ({ ...v, [id]: !v[id] }))
      return
    }
    if (!actions.spendHint()) return
    setPaid((p) => ({ ...p, [id]: true }))
    setVisible((v) => ({ ...v, [id]: true }))
  }

  /** After an answer is revealed, no hint is needed for that question any more. */
  const revealFree = (id: string) => {
    setVisible((v) => (v[id] ? v : { ...v, [id]: true }))
  }

  const reset = () => {
    setPaid({})
    setVisible({})
  }

  return { isPaid, isVisible, toggle, revealFree, reset }
}

export function HintToast() {
  const [event, setEvent] = useState<HintEvent | null>(null)

  useEffect(() => subscribeHintEvents((e) => setEvent(e)), [])

  useEffect(() => {
    if (!event) return
    const t = window.setTimeout(() => setEvent(null), event.kind === 'empty' ? 4200 : 3400)
    return () => window.clearTimeout(t)
  }, [event])

  return (
    <AnimatePresence>
      {event ? (
        <motion.div
          key={event.id}
          initial={{ opacity: 0, y: -12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.97 }}
          transition={{ duration: 0.22, ease: [0, 0, 1, 0] }}
          className="pointer-events-none fixed inset-x-0 z-[95] flex justify-center px-4"
          style={{ top: 'max(14px, env(safe-area-inset-top))' }}
        >
          <div
            role="status"
            aria-live="polite"
            data-testid="hint-toast"
            data-kind={event.kind}
            className={cx(
              'flex max-w-[440px] items-center gap-2.5 rounded-full px-4 py-2.5 shadow-lift',
              event.kind === 'earned'
                ? 'bg-card text-ink ring-1 ring-accentEdge'
                : event.kind === 'empty'
                  ? 'bg-ink text-canvas'
                  : 'bg-card text-ink ring-1 ring-hairline',
            )}
          >
            <span
              className={cx(
                'grid h-6 w-6 shrink-0 place-items-center rounded-full',
                event.kind === 'earned' ? 'bg-accentSoft text-accent' : 'bg-white/15 text-inherit',
              )}
            >
              <Lightbulb size={13} />
            </span>
            <span className="t-caption font-semibold leading-[16px]">{event.text}</span>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
