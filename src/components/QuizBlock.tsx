import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { actions } from '../lib/store'
import { cx } from './ui'
import { HintPill, HintRevealButton, useHintReveal } from './Hint'
import type { GuideQuizItem } from '../lib/api'
import { SPRING_PRESS } from '../lib/spring'
import { newAttempt, seededShuffle, seedFor, shuffleFor } from '../lib/shuffle'

/**
 * A four-option question set used twice: the post-video test inside the video
 * sheet, and the mini test the AI Ustoz agent can drop into a chat. A wrong tap
 * is written into the Mistake Notebook, so the test really feeds Xatolar.
 *
 * The questions are drawn in a fresh random order per attempt; the Uzbek translation
 * of each Korean prompt is hidden behind the Maslahat hint until revealed or answered.
 */
export function QuizBlock({
  questions,
  idPrefix,
  compact = false,
}: {
  questions: GuideQuizItem[]
  idPrefix: string
  compact?: boolean
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  // A quiz written by the model arrives key-first as often as not: shuffle each card once, per mount.
  const [attempt] = useState(newAttempt)
  const ordered = useMemo(
    () => seededShuffle(questions, seedFor(`${idPrefix}-order`, attempt)),
    [questions, attempt, idPrefix],
  )
  const views = useMemo(
    () => ordered.map((q, i) => shuffleFor(q.options, q.answer, attempt, `${idPrefix}-${i}`)),
    [ordered, attempt, idPrefix],
  )
  const hint = useHintReveal()
  const done = Object.keys(answers).length
  const correct = useMemo(
    () => Object.entries(answers).filter(([i, picked]) => views[Number(i)]?.answer === picked).length,
    [answers, views],
  )

  const pick = (qi: number, oi: number) => {
    if (answers[qi] !== undefined) return
    setAnswers((a) => ({ ...a, [qi]: oi }))
    const q = ordered[qi]
    const view = views[qi]
    if (q && view && view.answer !== oi) {
      actions.addMistake({
        id: `${idPrefix}-${q.q_ko.slice(0, 24)}`,
        kind: 'exam',
        title_ko: q.q_ko,
        answer_ko: view.options[view.answer] ?? '',
        note_uz: q.explain_uz,
      })
    }
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex items-center justify-between gap-2">
        <p className="t-micro text-ink3">MINI TEST · {ordered.length} SAVOL</p>
        <span className="flex shrink-0 items-center gap-2">
          <HintPill compact testId="quiz-hint-pill" />
          <span className="num t-caption text-ink2">
            {done}/{ordered.length}
          </span>
        </span>
      </div>

      {ordered.map((q, qi) => {
        const picked = answers[qi]
        const reveal = picked !== undefined
        const view = views[qi]
        const qKey = `${idPrefix}-${qi}`
        const showUz = reveal || hint.isVisible(qKey)
        return (
          <div key={`${q.q_ko}-${qi}`} className={cx('card', compact ? 'p-3.5' : 'p-4')}>
            <p className="t-secondary font-semibold text-ink" lang="ko">
              {q.q_ko}
            </p>
            {showUz ? (
              <motion.p
                initial={{ opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                data-testid="quiz-hint-uz"
                className="t-caption mt-0.5 text-ink2"
              >
                {q.q_uz}
              </motion.p>
            ) : (
              <div className="mt-1.5">
                <HintRevealButton
                  paid={hint.isPaid(qKey)}
                  visible={false}
                  onClick={() => hint.toggle(qKey)}
                  testId="quiz-hint-button"
                  className="px-2 py-0.5 text-[10.5px]"
                />
              </div>
            )}
            <div className="mt-2.5 space-y-1.5">
              {(view?.options ?? q.options).map((opt, oi) => {
                const isPicked = picked === oi
                const isRight = (view?.answer ?? q.answer) === oi
                return (
                  <motion.button
                    key={`${opt}-${oi}`}
                    onClick={() => pick(qi, oi)}
                    disabled={reveal}
                    whileTap={reveal ? undefined : { scale: 0.965 }}
                    whileHover={reveal ? undefined : { scale: 1.012 }}
                    animate={reveal && isPicked ? { scale: [1, 1.025, 1] } : { scale: 1 }}
                    transition={SPRING_PRESS}
                    className={cx(
                      'tap flex w-full items-center gap-2 rounded-[11px] border px-3 py-2 text-left transition-colors',
                      !reveal && 'border-hairline active:bg-inset',
                      reveal && isRight && 'border-good/40 bg-goodSoft',
                      reveal && isPicked && !isRight && 'border-bad/40 bg-badSoft',
                      reveal && !isRight && !isPicked && 'border-hairline opacity-60',
                    )}
                  >
                    <span className="num t-caption w-4 shrink-0 text-ink3">{oi + 1}</span>
                    <span className="t-secondary flex-1 text-ink" lang="ko">
                      {opt}
                    </span>
                    {reveal && isRight && <Check size={15} className="text-good" />}
                  </motion.button>
                )
              })}
            </div>
            <AnimatePresence>
              {reveal && (
                <motion.p
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="t-caption mt-2 text-ink2"
                >
                  {q.explain_uz}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        )
      })}

      {done === ordered.length && ordered.length > 0 && (
        <div className="rounded-[14px] bg-accentSoft p-3.5 text-center">
          <p className="t-headline text-ink">
            {correct}/{ordered.length} to‘g‘ri
          </p>
          <p className="t-secondary mt-1 text-ink2">
            {correct === ordered.length ? 'Hammasi to‘g‘ri — zo‘r.' : 'Xato javoblar Xatolar daftariga yozildi.'}
          </p>
        </div>
      )}
    </div>
  )
}
