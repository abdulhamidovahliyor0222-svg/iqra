import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { actions } from '../lib/store'
import { cx } from './ui'
import type { GuideQuizItem } from '../lib/api'
import { newAttempt, shuffleFor } from '../lib/shuffle'

/**
 * A four-option question set used twice: the post-video test inside the video
 * sheet, and the mini test the AI Ustoz agent can drop into a chat. A wrong tap
 * is written into the Mistake Notebook, so the test really feeds Xatolar.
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
  const views = useMemo(
    () => questions.map((q, i) => shuffleFor(q.options, q.answer, attempt, `${idPrefix}-${i}`)),
    [questions, attempt, idPrefix],
  )
  const done = Object.keys(answers).length
  const correct = useMemo(
    () => Object.entries(answers).filter(([i, picked]) => views[Number(i)]?.answer === picked).length,
    [answers, views],
  )

  const pick = (qi: number, oi: number) => {
    if (answers[qi] !== undefined) return
    setAnswers((a) => ({ ...a, [qi]: oi }))
    const q = questions[qi]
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
      <div className="flex items-center justify-between">
        <p className="t-micro text-ink3">MINI TEST · {questions.length} SAVOL</p>
        <span className="num t-caption text-ink2">
          {done}/{questions.length}
        </span>
      </div>

      {questions.map((q, qi) => {
        const picked = answers[qi]
        const reveal = picked !== undefined
        const view = views[qi]
        return (
          <div key={`${q.q_ko}-${qi}`} className={cx('card', compact ? 'p-3.5' : 'p-4')}>
            <p className="t-secondary font-semibold text-ink" lang="ko">
              {q.q_ko}
            </p>
            <p className="t-caption mt-0.5 text-ink3">{q.q_uz}</p>
            <div className="mt-2.5 space-y-1.5">
              {(view?.options ?? q.options).map((opt, oi) => {
                const isPicked = picked === oi
                const isRight = (view?.answer ?? q.answer) === oi
                return (
                  <button
                    key={`${opt}-${oi}`}
                    onClick={() => pick(qi, oi)}
                    disabled={reveal}
                    className={cx(
                      'flex w-full items-center gap-2 rounded-[11px] border px-3 py-2 text-left transition-colors',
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
                  </button>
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

      {done === questions.length && (
        <div className="rounded-[14px] bg-accentSoft p-3.5 text-center">
          <p className="t-headline text-ink">
            {correct}/{questions.length} to‘g‘ri
          </p>
          <p className="t-secondary mt-1 text-ink2">
            {correct === questions.length ? 'Hammasi to‘g‘ri — zo‘r.' : 'Xato javoblar Xatolar daftariga yozildi.'}
          </p>
        </div>
      )}
    </div>
  )
}
