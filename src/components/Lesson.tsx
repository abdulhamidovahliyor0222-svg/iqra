import { AnimatePresence, motion } from 'motion/react'
import { Check, Flame, Zap, Star, X } from 'lucide-react'
import { cx } from './ui'
import { Odometer } from './Motion'
import { SPRING_PRESS } from '../lib/spring'

/**
 * The three pieces every drill shares, in the clean-room Duolingo shape:
 *
 *   LessonTopBar   — a close button, one continuous progress bar, and the count
 *   FeedbackBanner — the slide-up green/red answer card with the reason and «Davom etish»
 *   LessonComplete — the celebration at the end: XP, accuracy and one way forward
 *
 * They are deliberately plain components: colour, label and icon always agree, so the answer
 * is never carried by colour alone.
 */

export function LessonTopBar({
  onClose,
  done,
  total,
  title,
  right,
}: {
  onClose: () => void
  done: number
  total: number
  title: string
  right?: React.ReactNode
}) {
  const pct = total > 0 ? Math.max(3, Math.min(100, Math.round((done / total) * 100))) : 3
  return (
    <div className="shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={onClose}
          aria-label="Chiqish"
          className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
        >
          <X size={19} strokeWidth={2.4} />
        </button>
        <div className="flex-1">
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full bg-accent"
              initial={false}
              animate={{ width: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 180, damping: 26 }}
            >
              <span className="absolute inset-x-1 top-[3px] h-[3px] rounded-full bg-white/35" />
            </motion.div>
          </div>
        </div>
        {right ?? (
          <span className="num t-caption w-12 shrink-0 text-right font-semibold text-ink3">
            {done}/{total}
          </span>
        )}
      </div>
      <p className="t-micro mt-2 pl-[52px] text-ink3">{title}</p>
    </div>
  )
}

export function FeedbackBanner({
  open,
  ok,
  title,
  detail,
  answer,
  onNext,
  nextLabel = 'Davom etish',
  xp,
}: {
  open: boolean
  ok: boolean
  title?: string
  detail?: string
  answer?: React.ReactNode
  onNext: () => void
  nextLabel?: string
  xp?: number
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ y: '110%' }}
          animate={{ y: 0 }}
          exit={{ y: '110%' }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center"
          role="status"
          aria-live="polite"
        >
          <div
            className={cx(
              'pointer-events-auto w-full max-w-[560px] rounded-t-[26px] border-t shadow-lift',
              ok ? 'border-good/25 bg-goodSoft' : 'border-bad/25 bg-badSoft',
            )}
            style={{ paddingBottom: 'calc(18px + env(safe-area-inset-bottom))' }}
            data-testid={ok ? 'feedback-good' : 'feedback-bad'}
          >
            <div className="px-6 pt-5">
              <div className="flex items-start gap-3">
                <span
                  className={cx(
                    'grid h-11 w-11 shrink-0 place-items-center rounded-full text-white',
                    ok ? 'bg-good' : 'bg-bad',
                  )}
                >
                  {ok ? <Check size={22} strokeWidth={3.2} /> : <X size={22} strokeWidth={3.2} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cx('text-[19px] font-extrabold leading-[24px] tracking-[-0.02em]', ok ? 'text-good' : 'text-bad')}>
                    {title ?? (ok ? 'To‘g‘ri!' : 'Yana bir bor')}
                  </p>
                  {detail ? (
                    <p className="t-secondary mt-1 text-ink" lang="ko">
                      {detail}
                    </p>
                  ) : null}
                </div>
                {xp ? (
                  <motion.span
                    key={xp}
                    initial={{ scale: 0.55, rotate: -8 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={SPRING_PRESS}
                    className="chip bg-card text-good shrink-0"
                    data-testid="xp-gain-chip"
                  >
                    <Zap size={11} /> +{xp} XP
                  </motion.span>
                ) : null}
              </div>

              {answer ? (
                <div className="mt-3 rounded-[14px] border border-hairline bg-card px-3.5 py-3">{answer}</div>
              ) : null}
            </div>

            <div className="px-6 pt-4">
              <button
                onClick={onNext}
                autoFocus
                data-testid="feedback-next"
                className={cx(
                  'tap flex min-h-[54px] w-full items-center justify-center rounded-btn text-[16px] font-bold text-white',
                  ok ? 'bg-good' : 'bg-bad',
                )}
              >
                {nextLabel}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function LessonComplete({
  correct,
  total,
  xp,
  title = 'Dars tugadi!',
  note,
  onDone,
  doneLabel = 'Bugunga qaytish',
  onSecondary,
  secondaryLabel,
}: {
  correct: number
  total: number
  xp: number
  title?: string
  note?: string
  onDone: () => void
  doneLabel?: string
  onSecondary?: () => void
  secondaryLabel?: string
}) {
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0
  const stars = accuracy >= 90 ? 3 : accuracy >= 60 ? 2 : 1
  return (
    <div className="fixed inset-0 z-[55] overflow-y-auto bg-canvas" data-testid="lesson-complete">
      <div className="mx-auto flex min-h-full w-full max-w-[560px] flex-col items-center justify-center px-6 pb-[calc(28px+env(safe-area-inset-bottom))] pt-12 text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16 }}
          className="relative grid h-[132px] w-[132px] place-items-center rounded-full"
          style={{ background: 'radial-gradient(circle at 50% 40%, #EAF7EF 0%, #DDF1E6 55%, #CFEBDC 100%)' }}
        >
          <Star size={64} className="text-good" fill="currentColor" strokeWidth={1.4} />
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.18, type: 'spring', stiffness: 320, damping: 18 }}
            className="absolute -right-2 -top-1 grid h-10 w-10 place-items-center rounded-full bg-good text-white shadow-pill"
          >
            <Check size={20} strokeWidth={3.4} />
          </motion.span>
          {[...Array(6)].map((_, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.7], y: [-4, -26 - i * 3] }}
              transition={{ delay: 0.1 + i * 0.07, duration: 1.1 }}
              className="absolute h-1.5 w-1.5 rounded-full bg-good/70"
              style={{ left: `${12 + i * 15}%`, top: '18%' }}
            />
          ))}
        </motion.div>

        <h2 className="mt-6 text-[27px] font-extrabold leading-[32px] tracking-[-0.03em]">{title}</h2>
        <p className="t-body mt-1.5 text-ink2">{note ?? 'Bugungi mashq hisobga olindi.'}</p>

        <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
          <div className="card p-4">
            <p className="t-micro text-ink3">ANIQLIK</p>
            <p className="num mt-1 text-[26px] font-extrabold leading-none text-good">{accuracy}%</p>
            <p className="t-caption mt-1 text-ink2">
              {correct}/{total} to‘g‘ri
            </p>
          </div>
          <div className="card p-4">
            <p className="t-micro text-ink3">TAJRIBA</p>
            <motion.p
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={SPRING_PRESS}
              className="num mt-1 flex items-baseline justify-center gap-1 text-[26px] font-extrabold leading-none text-accent"
              data-testid="xp-gain-total"
            >
              <Zap size={18} className="mb-0.5" />+{xp}
            </motion.p>
            <p className="t-caption mt-1 text-ink2">XP qo‘shildi</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              initial={{ scale: 0.4, rotate: -20, opacity: 0.4 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ ...SPRING_PRESS, delay: i * 0.07 }}
              className="inline-flex"
            >
              <Star
                size={22}
                className={i < stars ? 'text-warn' : 'text-dot'}
                fill={i < stars ? 'currentColor' : 'none'}
                strokeWidth={1.8}
              />
            </motion.span>
          ))}
        </div>

        <div className="mt-12 w-full">
          <button onClick={onDone} className="btn-good tap w-full" data-testid="lesson-done">
            {doneLabel}
          </button>
          {onSecondary && secondaryLabel ? (
            <button onClick={onSecondary} className="btn-quiet tap mt-2.5 w-full">
              {secondaryLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/** The streak + XP pill the header and the control panel both use — v16.1: spring bump on change + tactile press. */
export function StreakXp({ streak, xp, compact }: { streak: number; xp: number; compact?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <motion.span
        whileTap={{ scale: 0.92 }}
        transition={SPRING_PRESS}
        className={cx('chip num gap-1 bg-inset text-ink', streak > 0 && 'text-warn')}
        title={`${streak} kun ketma-ket`}
        aria-label={`${streak} kun ketma-ket`}
        data-testid="streak-counter"
      >
        <motion.span
          key={streak}
          initial={{ scale: 0.5, rotate: -14 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={SPRING_PRESS}
          className="inline-flex"
          data-testid="streak-bump"
        >
          <Flame size={12} className={streak > 0 ? 'text-warn' : 'text-ink3'} fill={streak > 0 ? 'currentColor' : 'none'} />
        </motion.span>
        <Odometer value={streak} />
      </motion.span>
      {!compact && (
        <motion.span
          whileTap={{ scale: 0.92 }}
          transition={SPRING_PRESS}
          className="chip num gap-1 bg-accentSoft text-accent"
          title={`Jami ${xp} XP`}
          aria-label={`${xp} XP`}
          data-testid="xp-counter"
        >
          <motion.span
            key={xp}
            initial={{ scale: 0.5, rotate: 12 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={SPRING_PRESS}
            className="inline-flex"
            data-testid="xp-bump"
          >
            <Zap size={11} />
          </motion.span>
          <Odometer value={xp} />
        </motion.span>
      )}
    </span>
  )
}
