import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, Loader2, Sparkles, X } from 'lucide-react'
import { KiipLogo } from '../components/KiipLogo'
import { cx } from '../components/ui'
import { GOAL_LABEL, PLACEMENT, resultOf } from '../data/placement'
import { savePlacement } from '../lib/api'
import { newAttempt, shuffleFor } from '../lib/shuffle'
import { actions, type Tier } from '../lib/store'

/**
 * The five-question placement test.
 *
 * Shown once for a new account (the app does not open before it is answered or skipped) and again from
 * Settings → «Testni qaytadan». Options are shuffled per attempt with a seeded Fisher–Yates, so the
 * key is not always the first row and re-rendering never moves a tapped option.
 */
export function Onboarding({
  onDone,
  mode = 'signup',
  onCancel,
}: {
  onDone: () => void
  mode?: 'signup' | 'retake'
  onCancel?: () => void
}) {
  const [attempt] = useState(newAttempt)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [tier, setTier] = useState<Tier | null>(null)
  const [saving, setSaving] = useState(false)

  const q = PLACEMENT[idx]
  const shuffled = useMemo(
    () => (q ? shuffleFor(q.options, q.answer, attempt, q.id) : null),
    [q, attempt],
  )
  const correctCount = answers.filter(Boolean).length
  const result = resultOf(correctCount)
  const total = PLACEMENT.length
  const finished = answers.length >= total

  const pick = (displayIndex: number) => {
    if (picked !== null || !shuffled) return
    setPicked(displayIndex)
    setAnswers((a) => [...a, displayIndex === shuffled.answer])
  }

  const next = () => {
    setPicked(null)
    setIdx((i) => Math.min(total, i + 1))
  }

  const finish = async () => {
    const chosen = tier ?? result.tier
    setSaving(true)
    actions.adoptPlacement(result.stage, chosen)
    actions.setTier(chosen)
    await savePlacement({ score: correctCount, stage: result.stage, tier: chosen, answers })
    setSaving(false)
    onDone()
  }

  /* ── result ─────────────────────────────────────────────────────────────── */
  if (finished) {
    return (
      <div className="appscroll flex-1 px-6 pb-10 pt-6" data-testid="onboarding-result" style={{ paddingTop: 'max(24px, env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-2.5">
          <KiipLogo size={30} />
          <p className="t-caption text-ink3">JOYLASHTIRISH TESTI · NATIJA</p>
        </div>

        <div className="hero mt-5 p-5">
          <p className="t-micro text-accent">SIZNING BOSQICHINGIZ</p>
          <div className="mt-2 flex items-end gap-3">
            <span className="num text-[54px] font-extrabold leading-none tracking-[-0.04em]">{result.stage}</span>
            <div className="pb-1">
              <p className="t-headline">{result.headline_uz}</p>
              <p className="t-caption text-ink2">5 savoldan {correctCount} to‘g‘ri</p>
            </div>
          </div>
          <div className="mt-4 flex gap-1.5">
            {PLACEMENT.map((item, i) => (
              <span key={item.id} className={cx('stepseg', i < correctCount ? 'stepseg-on' : '')} />
            ))}
          </div>
          <p className="t-secondary mt-3 text-ink2">{result.body_uz}</p>
        </div>

        <p className="t-micro mt-6 text-ink3">KUNLIK MAQSAD</p>
        <div className="mt-2.5 space-y-2">
          {(Object.keys(GOAL_LABEL) as Tier[]).map((key) => {
            const goal = GOAL_LABEL[key]
            const on = (tier ?? result.tier) === key
            const recommended = result.tier === key
            return (
              <button
                key={key}
                type="button"
                data-testid={`goal-${key}`}
                onClick={() => setTier(key)}
                className={cx(
                  'tap flex w-full items-center gap-3 rounded-[16px] border px-4 py-3 text-left',
                  on ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
                )}
              >
                <span className={cx('num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-bold', on ? 'bg-accent text-white' : 'bg-inset text-ink2')}>
                  {goal.minutes}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-body block font-semibold text-ink">{goal.title}</span>
                  <span className="t-caption block text-ink3">{goal.note}</span>
                </span>
                {recommended && <span className="chip-blue shrink-0">tavsiya</span>}
              </button>
            )
          })}
        </div>

        <button type="button" onClick={() => void finish()} disabled={saving} className="btn-primary tap mt-6" data-testid="onboarding-start">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={17} />}
          O‘qishni boshlash
        </button>
        <p className="t-caption mt-3 text-center text-ink3">
          Maqsadni keyin Sozlamalardan o‘zgartirsangiz bo‘ladi.
        </p>
      </div>
    )
  }

  /* ── questions ──────────────────────────────────────────────────────────── */
  const isRight = picked !== null && shuffled !== null && picked === shuffled.answer

  return (
    <div className="absolute inset-0 z-40 flex flex-col overflow-hidden bg-canvas" data-testid="onboarding">
      <div className="flex items-center gap-3 px-6 pt-5" style={{ paddingTop: 'max(20px, env(safe-area-inset-top))' }}>
        {mode === 'retake' && onCancel ? (
          <button onClick={onCancel} aria-label="Bekor qilish" className="tap -ml-2 grid h-10 w-10 place-items-center rounded-full text-ink2 active:bg-inset">
            <ChevronLeft size={20} />
          </button>
        ) : (
          <KiipLogo size={26} />
        )}
        <div className="flex flex-1 gap-1.5">
          {PLACEMENT.map((item, i) => (
            <span key={item.id} className={cx('stepseg', i <= idx && 'stepseg-on')} />
          ))}
        </div>
        <span className="num chip-grey" data-testid="onboarding-count">
          {idx + 1}/{total}
        </span>
      </div>

      <div className="appscroll px-6 pb-32 pt-5">
        <p className="t-micro text-ink3">
          {mode === 'signup' ? 'JOYLASHTIRISH TESTI' : 'QAYTA JOYLASHTIRISH'} · {q.kind.toUpperCase()}
        </p>
        <h1 className="mt-1.5 text-[24px] font-extrabold leading-[30px] tracking-[-0.03em]">
          {idx === 0 ? 'Qayerdan boshlashni aniqlaymiz' : 'Davom eting'}
        </h1>
        <p className="t-secondary mt-1 text-ink2">
          {idx === 0
            ? '5 savol, 2 daqiqa. Javobingizga qarab bosqich va kunlik maqsad tanlanadi.'
            : `Savol ${idx + 1} / ${total}`}
        </p>

        <AnimatePresence mode="wait">
          <motion.section
            key={q.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="card mt-5 p-4"
          >
            {q.box_ko && (
              <div className="card-inset mb-3 p-3.5">
                <p className="text-[15.5px] leading-[27px] tracking-[-0.02em] text-ink" lang="ko">
                  {q.box_ko}
                </p>
                <p className="t-caption mt-2 text-ink2">{q.box_uz}</p>
              </div>
            )}
            <p className="text-[18px] font-semibold leading-[28px] tracking-[-0.02em] text-ink" lang="ko">
              {q.q_ko}
            </p>
            <p className="t-secondary mt-1 text-ink2">{q.q_uz}</p>

            <div className="mt-3.5 space-y-1.5">
              {shuffled?.options.map((opt, i) => {
                const chosen = picked === i
                const right = shuffled.answer === i
                const reveal = picked !== null
                return (
                  <button
                    key={`${q.id}-${opt}`}
                    type="button"
                    onClick={() => pick(i)}
                    disabled={reveal}
                    data-testid="onboarding-option"
                    className={cx(
                      'flex w-full items-center gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-colors',
                      !reveal && 'border-hairline bg-card active:bg-inset',
                      reveal && right && 'border-good/50 bg-goodSoft',
                      reveal && chosen && !right && 'border-bad/50 bg-badSoft',
                      reveal && !right && !chosen && 'border-hairline opacity-60',
                    )}
                  >
                    <span className="num t-caption w-4 shrink-0 text-ink3">{i + 1}</span>
                    <span className="t-body flex-1 text-ink" lang="ko">
                      {opt}
                    </span>
                    {reveal && right && <Check size={15} className="text-good" />}
                    {reveal && chosen && !right && <X size={15} className="text-bad" />}
                  </button>
                )
              })}
            </div>

            {picked !== null && (
              <motion.p initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} className="t-secondary mt-3 text-ink2" data-testid="onboarding-explain">
                {isRight ? 'To‘g‘ri — ' : 'Xato — '}
                {q.explain_uz}
              </motion.p>
            )}
          </motion.section>
        </AnimatePresence>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center">
        <div className="pointer-events-auto w-full bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
          <button type="button" onClick={next} disabled={picked === null} className="btn-primary tap" data-testid="onboarding-next">
            {idx + 1 === total ? 'Natijani ko‘rish' : 'Keyingi savol'}
          </button>
        </div>
      </div>
    </div>
  )
}
