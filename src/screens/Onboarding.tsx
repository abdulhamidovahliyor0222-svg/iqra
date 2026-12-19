import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, Lightbulb, Loader2, LogOut, Zap, X } from 'lucide-react'
import { KiipLogo } from '../components/KiipLogo'
import { HintRevealButton } from '../components/Hint'
import { cx } from '../components/ui'
import { GOAL_LABEL, resultOf, samplePlacement } from '../data/placement'
import { notifyEvent, savePlacement, signOut, welcomeBonus } from '../lib/api'
import { PLACEMENT_HINTS } from '../lib/hints'
import { newAttempt, shuffleFor } from '../lib/shuffle'
import { actions, type Tier } from '../lib/store'
import { pick as pickText } from '../lib/i18n'

/**
 * The five-question placement test.
 *
 * Shown once for a new account (the app does not open before it is answered or skipped) and again from
 * Settings → «Testni qaytadan». Each sitting draws a fresh paper: one question from every skill pool,
 * a new random seed and shuffled options, so deleting an account and signing up again never brings
 * back the same five questions. The Uzbek translation is hidden behind the Maslahat hint (2 free
 * hints for the placement test) and options are shuffled with a seeded Fisher–Yates.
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
  // A fresh seeded paper per sitting — never the same five questions after a re-signup or retake.
  const [placement] = useState(() => samplePlacement(attempt))
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [tier, setTier] = useState<Tier | null>(null)
  const [reminder, setReminder] = useState<string>('20:00')
  const [saving, setSaving] = useState(false)
  // Two free placement hints, shown as «2 ta bepul maslahat» — they do not touch the daily pool.
  const [freeHints, setFreeHints] = useState(PLACEMENT_HINTS)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [uzHidden, setUzHidden] = useState<Record<string, boolean>>({})
  const [hintMsg, setHintMsg] = useState('')
  const [leaving, setLeaving] = useState(false)

  /** «Chiqish» in the header: end the session (the cloud state follows) and return to the landing page. */
  const leave = async () => {
    if (leaving) return
    setLeaving(true)
    try {
      await signOut()
    } catch {
      /* an offline sign-out still clears this device below */
    } finally {
      // The account is gone, so the app returns to the landing page; the interface language stays
      // exactly as the visitor chose it.
      setLeaving(false)
    }
  }

  const q = placement[idx]
  const shuffled = useMemo(
    () => (q ? shuffleFor(q.options, q.answer, attempt, q.id) : null),
    [q, attempt],
  )
  const correctCount = answers.filter(Boolean).length
  const result = resultOf(correctCount)
  const total = placement.length
  const finished = answers.length >= total

  const pick = (displayIndex: number) => {
    if (picked !== null || !shuffled) return
    setPicked(displayIndex)
    setAnswers((a) => [...a, displayIndex === shuffled.answer])
  }

  const next = () => {
    setPicked(null)
    setHintMsg('')
    setIdx((i) => Math.min(total, i + 1))
  }

  /** Reveal this question's Uzbek translation for the rest of this placement attempt. */
  const reveal = () => {
    if (!q || picked !== null) return
    if (revealed[q.id]) {
      // Already paid for this question — hide/show again for free.
      setUzHidden((h) => ({ ...h, [q.id]: !h[q.id] }))
      return
    }
    if (freeHints <= 0) {
      setHintMsg('Bepul maslahatlar tugadi — baribir davom eting yoki javobni tanlang.')
      return
    }
    setFreeHints((n) => Math.max(0, n - 1))
    setRevealed((r) => ({ ...r, [q.id]: true }))
    setHintMsg('')
  }

  const finish = async () => {
    const chosen = tier ?? result.tier
    setSaving(true)
    actions.adoptPlacement(result.stage, chosen)
    actions.setTier(chosen)
    // v12 retention: 15% endowed head-start + daily reminder commitment + 20 welcome AI credits.
    actions.grantEndowed()
    actions.setReminder(reminder || null)
    await savePlacement({ score: correctCount, stage: result.stage, tier: chosen, answers })
    if (mode === 'signup') {
      await welcomeBonus().catch(() => null)
      await notifyEvent({ kind: 'placement', score: correctCount, stage: result.stage, tier: chosen }).catch(() => undefined)
    }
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

        <div className="hero mt-5 overflow-hidden p-5">
          <p className="t-micro text-accent">SIZNING BOSQICHINGIZ</p>
          <div className="mt-2 flex items-end gap-3">
            <span className="num text-[54px] font-extrabold leading-none tracking-[-0.04em]">{result.stage}</span>
            <div className="pb-1">
              <p className="t-headline">{result.headline_uz}</p>
              <p className="t-caption text-ink2">5 savoldan {correctCount} to‘g‘ri</p>
            </div>
          </div>
          <div className="mt-4 flex gap-1.5">
            {placement.map((item, i) => (
              <span key={item.id} className={cx('stepseg', i < correctCount ? 'stepseg-on' : '')} />
            ))}
          </div>
          <p className="t-secondary mt-3 text-ink2">{result.body_uz}</p>

          {/* v12 endowed progress: the gift that is already yours */}
          <div className="mt-4 flex items-center gap-2.5 rounded-[14px] bg-card px-3 py-2.5 ring-1 ring-hairline" data-testid="onboarding-endowed">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accentSoft text-[16px]">🎁</span>
            <p className="t-caption min-w-0 flex-1 text-ink2">
              <span className="font-bold text-accent">15% bosh start</span> +{' '}
              <span className="font-bold text-accent">20 bepul AI kredit</span> — {pickText('hisobingizga qo‘shildi', 'already added to your account')}
            </p>
          </div>
        </div>

        <p className="t-micro mt-6 text-ink3">KUNLIK MAQSAD</p>
        <div className="mt-2.5 space-y-2">
          {(Object.keys(GOAL_LABEL) as Tier[]).map((key) => {
            const goal = GOAL_LABEL[key]
            const goalName = pickText(goal.title, key === 'core' ? 'Core' : key === 'standard' ? 'Standard' : 'Full')
            const goalNote = pickText(
              goal.note,
              key === 'core'
                ? '45 min a day · 4 steps · 50 XP'
                : key === 'standard'
                  ? '80 min a day · 6 steps · 90 XP'
                  : '120 min a day · 8 steps · 140 XP',
            )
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
                  <span className="t-body block font-semibold text-ink">{goalName}</span>
                  <span className="t-caption block text-ink3">{goalNote}</span>
                </span>
                {recommended && <span className="chip-blue shrink-0">tavsiya</span>}
              </button>
            )
          })}
        </div>

        <p className="t-micro mt-6 text-ink3">KUNLIK ESLATMA VAQTI</p>
        <p className="t-caption mt-1 text-ink2">
          {pickText('Har kuni shu vaqtda mashq qilishga va’da bering — Bugun sahifasida eslatib turadi.', 'Commit to a daily reminder time — Bugun keeps it in front of you.')}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2" data-testid="onboarding-reminder">
          {['07:00', '09:00', '12:30', '18:00', '20:00', '21:30'].map((time) => {
            const on = reminder === time
            return (
              <button
                key={time}
                type="button"
                onClick={() => setReminder(time)}
                aria-pressed={on}
                data-testid={`reminder-${time}`}
                className={cx(
                  'tap num rounded-full border px-3.5 py-2 text-[13px] font-bold',
                  on ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                )}
              >
                ⏰ {time}
              </button>
            )
          })}
        </div>

        <button type="button" onClick={() => void finish()} disabled={saving} className="btn-primary tap mt-6" data-testid="onboarding-start">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Zap size={17} />}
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
  // Once answered, the translation is part of the review and free; before that it needs a hint.
  const hintVisible = Boolean(q && revealed[q.id] && !uzHidden[q.id])
  const showUz = picked !== null || hintVisible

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
          {placement.map((item, i) => (
            <span key={item.id} className={cx('stepseg', i <= idx && 'stepseg-on')} />
          ))}
        </div>
        <span className="num chip-grey" data-testid="onboarding-count">
          {idx + 1}/{total}
        </span>
        {/* A learner who signed in before finishing onboarding must never be trapped here. */}
        {mode === 'signup' ? (
          <button
            type="button"
            onClick={() => void leave()}
            data-testid="onboarding-signout"
            aria-label={pickText('Chiqish', 'Sign out')}
            title={pickText('Chiqish — bosh sahifaga qaytish', 'Sign out — back to the landing page')}
            className="tap -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset"
          >
            {leaving ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
          </button>
        ) : null}
      </div>

      <div className="appscroll px-6 pb-32 pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="t-micro text-ink3">
            {mode === 'signup' ? 'JOYLASHTIRISH TESTI' : 'QAYTA JOYLASHTIRISH'} · {q.kind.toUpperCase()}
          </p>
          <span
            data-testid="onboarding-hint-pill"
            title="Joylashtirish testi uchun bepul maslahatlar"
            className={cx(
              'chip num shrink-0 gap-1',
              freeHints > 0 ? 'bg-accentSoft text-accent' : 'bg-inset text-ink3',
            )}
          >
            <Lightbulb size={11} />
            {freeHints} ta bepul maslahat
          </span>
        </div>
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
                {showUz && q.box_uz ? (
                  <motion.p
                    initial={{ opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    data-testid="onboarding-hint-uz"
                    className="t-caption mt-2 text-ink2"
                  >
                    {q.box_uz}
                  </motion.p>
                ) : null}
              </div>
            )}
            <p className="text-[18px] font-semibold leading-[28px] tracking-[-0.02em] text-ink" lang="ko">
              {q.q_ko}
            </p>
            {showUz ? (
              <motion.p
                initial={{ opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                data-testid="onboarding-hint-uz"
                className="t-secondary mt-1 text-ink2"
              >
                {q.q_uz}
              </motion.p>
            ) : null}

            {picked === null ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <HintRevealButton
                  paid={Boolean(revealed[q.id])}
                  visible={hintVisible}
                  onClick={reveal}
                  testId="onboarding-hint"
                  label="Maslahat (Tarjima)"
                />
                {!revealed[q.id] && <span className="t-caption text-ink3">o‘zbekcha tarjima · 1 maslahat</span>}
              </div>
            ) : null}
            {hintMsg ? (
              <p className="t-caption mt-2 text-ink2" data-testid="onboarding-hint-msg" role="status">
                {hintMsg}
              </p>
            ) : null}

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
