import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check, RotateCcw, X } from 'lucide-react'
import { cx } from './ui'
import { SuccessCheck } from './Motion'
import { actions, useApp } from '../lib/store'
import type { Mistake } from '../lib/store'
import { TRAPS } from '../data/culture'
import { newAttempt, seededShuffle, seedFor } from '../lib/shuffle'
import { pick, useUiLang } from '../lib/i18n'

interface SmartItem {
  key: string
  title_ko: string
  answer_ko: string
  note_uz: string
  kind: Mistake['kind']
  options: string[]
  answer: number
}

/**
 * Wrong-Only Smart Review — auto-drills only the items in the mistake notebook. Each missed item
 * shows its prompt with the right answer among three plausible distractors; a wrong pick puts the
 * same item back at the end of the queue until it is answered correctly (spaced repetition in
 * miniature). A correct answer earns +5 XP and marks the mistake learned.
 */
export function WrongOnlyDrill({ onExit }: { onExit: () => void }) {
  useUiLang()
  const s = useApp()
  const t = (uz: string, en: string) => pick(uz, en)

  const initial = useMemo(() => buildItems(s.mistakes), [])
  const [queue, setQueue] = useState<SmartItem[]>(() => initial.queue)
  const [idx, setIdx] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [rightCount, setRightCount] = useState(0)
  const [misses, setMisses] = useState(0)
  const [done, setDone] = useState(initial.queue.length === 0)
  const [bonus, setBonus] = useState('')

  const item = queue[idx] ?? null
  const answered = chosen !== null
  const isRight = answered && item ? chosen === item.answer : false

  const choose = (oi: number) => {
    if (!item || answered) return
    setChosen(oi)
    const right = oi === item.answer
    if (right) {
      setRightCount((n) => n + 1)
      actions.resolveMistake(item.key.replace(/^smart-/, ''))
      actions.award({ xp: 5, correct: 1 })
      window.setTimeout(() => {
        const nextQueue = queue.filter((_, i) => i !== idx)
        setChosen(null)
        if (nextQueue.length === 0) {
          setQueue([])
          setDone(true)
          const r = actions.awardMystery()
          if (r.kind === 'xp') setBonus(`+${r.amount} XP · ${t('Sirli bonus', 'Mystery bonus')}`)
          else if (r.kind === 'hint') setBonus(`+${r.amount} 💡 · ${t('Sirli maslahat', 'Mystery hint')}`)
        } else {
          setQueue(nextQueue)
          setIdx(idx % nextQueue.length)
        }
      }, 550)
    } else {
      setMisses((n) => n + 1)
      // The missed item goes to the back of the queue to be drilled again.
      window.setTimeout(() => {
        const nextQueue = [...queue.filter((_, i) => i !== idx), item]
        setChosen(null)
        setQueue(nextQueue)
        setIdx(idx % nextQueue.length)
      }, 1100)
    }
  }

  const restart = () => {
    const fresh = buildItems(s.mistakes)
    setQueue(fresh.queue)
    setIdx(0)
    setChosen(null)
    setRightCount(0)
    setMisses(0)
    setDone(fresh.queue.length === 0)
    setBonus('')
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-canvas" data-testid="wrong-only-drill">
      <div className="mx-auto w-full max-w-[620px] px-6 pb-24 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            aria-label={t('Orqaga', 'Back')}
            data-testid="wrong-only-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-accent">{t('AQLLI TAKROR', 'SMART REVIEW')}</p>
            <h2 className="t-title leading-tight">{t('Faqat xatolar', 'Wrong only')}</h2>
          </div>
          <span className="chip-grey num shrink-0">
            {Math.max(0, queue.length - idx)} {t('qolgan', 'left')}
          </span>
        </div>

        {done || !item ? (
          <div className="card mt-6 p-6 text-center" data-testid="wrong-only-done">
            <SuccessCheck size={64} className="mx-auto" />
            <h3 className="t-title mt-3">{t('Barcha xatolar yopildi', 'All mistakes cleared')}</h3>
            <p className="t-secondary mt-1 text-ink2">
              {rightCount} {t('to‘g‘ri', 'correct')} · {misses} {t('qayta urinish', 'retries')}
              {bonus ? ` · ${bonus}` : ''}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button onClick={restart} className="btn-quiet tap">
                <RotateCcw size={15} /> {t('Yana bir marta', 'Once more')}
              </button>
              <button onClick={onExit} className="btn-primary tap sm:w-auto sm:px-8">
                {t('Tugatish', 'Finish')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="t-secondary mt-4 text-ink2">
              {t('Xato qilingan savol to‘g‘ri javob berilmaguncha qayta navbatga qo‘shiladi.', 'A missed item is re-queued until you get it right.')}
            </p>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${item.key}-${idx}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="card mt-4 p-5"
              >
                <span className={cx('chip', item.kind === 'culture' ? 'chip-warn' : item.kind === 'grammar' ? 'chip-bad' : 'chip-blue')}>
                  {item.kind === 'culture' ? t('madaniyat', 'culture') : item.kind === 'grammar' ? t('grammatika', 'grammar') : item.kind === 'word' ? t('so‘z', 'word') : t('sinov', 'exam')}
                </span>
                <p className="mt-3 text-[19px] font-semibold leading-[29px] tracking-[-0.02em] text-ink" lang="ko">
                  {item.title_ko}
                </p>

                <div className="mt-4 space-y-2">
                  {item.options.map((opt, oi) => {
                    const picked = chosen === oi
                    const isAnswer = oi === item.answer
                    return (
                      <button
                        key={oi}
                        disabled={answered}
                        onClick={() => choose(oi)}
                        data-testid={`wrong-only-opt-${oi}`}
                        className={cx(
                          'tap flex w-full items-center gap-2.5 rounded-[13px] border px-3.5 py-3 text-left text-[15px] font-medium transition',
                          !answered && 'border-hairline bg-card text-ink hover:border-accent/50',
                          answered && isAnswer && 'border-good/50 bg-goodSoft text-good',
                          answered && picked && !isAnswer && 'border-bad/50 bg-badSoft text-bad',
                          answered && !isAnswer && !picked && 'border-hairline bg-card text-ink3',
                        )}
                      >
                        <span className="min-w-0 flex-1" lang="ko">
                          {opt}
                        </span>
                        {answered && isAnswer && <Check size={16} className="shrink-0" />}
                        {answered && picked && !isAnswer && <X size={16} className="shrink-0" />}
                      </button>
                    )
                  })}
                </div>

                {answered && (
                  <p className={cx('t-secondary mt-3 rounded-[12px] px-3 py-2', isRight ? 'bg-goodSoft text-good' : 'bg-warn/15 text-warn')} role="status">
                    {isRight ? t('To‘g‘ri — xato daftaringizdan yopildi.', 'Correct — cleared from your notebook.') : `${t('Yana urinib ko‘ring', 'Not quite')} — ${item.note_uz}`}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  )
}

function buildItems(mistakes: Mistake[]): { queue: SmartItem[] } {
  const seed = newAttempt()
  const pool = [
    ...mistakes.map((m) => m.answer_ko),
    ...TRAPS.map((tr) => tr.pivot_ko),
  ].filter((v) => typeof v === 'string' && v.trim().length > 0)
  const queue: SmartItem[] = mistakes.map((m, i) => {
    const others = [...new Set(pool)].filter((o) => o.trim() !== m.answer_ko.trim())
    const distractors = seededShuffle(others, seedFor(`wrong-${m.id}-${i}`, seed)).slice(0, 3)
    const options = seededShuffle([m.answer_ko, ...distractors], seedFor(`opts-${m.id}-${i}`, seed))
    return {
      key: `smart-${m.id}`,
      title_ko: m.title_ko,
      answer_ko: m.answer_ko,
      note_uz: m.note_uz,
      kind: m.kind,
      options,
      answer: Math.max(0, options.indexOf(m.answer_ko)),
    }
  })
  return { queue: seededShuffle(queue, seedFor('wrong-order', seed)) }
}
