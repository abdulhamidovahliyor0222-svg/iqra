import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { cx } from '../components/ui'
import { HintPill, HintRevealButton, useHintReveal } from '../components/Hint'
import { FeedbackBanner, LessonComplete, LessonTopBar } from '../components/Lesson'
import { actions, useApp } from '../lib/store'
import { speak, stopSpeaking } from '../lib/speech'
import { toCyrillic } from '../lib/translit'
import { todayKey } from '../lib/store'
import { PASSAGES } from '../data/passages'
import type { Passage } from '../data/types'
import { newAttempt, seededShuffle, seedFor, shuffleFor } from '../lib/shuffle'

export function Oqish({ onBack, startAt, onDone }: { onBack: () => void; startAt?: number; onDone: () => void }) {
  const s = useApp()
  const [pIdx, setPIdx] = useState(startAt ?? -1)
  const [revealed, setRevealed] = useState<number | null>(null)
  const [rate, setRate] = useState(1)
  const [phase, setPhase] = useState<'read' | 'questions' | 'result'>('read')
  const [qIdx, setQIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [xpTotal, setXpTotal] = useState(0)
  const [feedback, setFeedback] = useState<null | { ok: boolean; title: string; detail: string; answer?: string; xp: number }>(null)
  const [attempt, setAttempt] = useState(newAttempt)
  const timer = useRef<number | null>(null)

  const passage: Passage | undefined = pIdx >= 0 ? PASSAGES[pIdx] : undefined
  const uz = (t: string) => (s.script === 'cyrillic' ? toCyrillic(t) : t)

  // Every sitting gets a fresh question order (and the options are shuffled per attempt too).
  const questions = useMemo(
    () => (passage ? seededShuffle(passage.questions, seedFor(`oq:${passage.id}`, attempt)) : []),
    [passage, attempt],
  )
  const question = questions[qIdx]
  const hint = useHintReveal()

  const peekRec = passage ? s.peeks[passage.id] : undefined
  const peeksUsed = peekRec && peekRec.date === todayKey() ? peekRec.used : 0
  const peeksLeft = Math.max(0, 3 - peeksUsed)

  useEffect(() => {
    if (revealed === null) return
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setRevealed(null), 6000)
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [revealed])

  useEffect(() => () => stopSpeaking(), [])

  const togglePeek = (i: number) => {
    if (!passage) return
    if (revealed === i) {
      setRevealed(null)
      return
    }
    if (peeksLeft <= 0 && !passage.sentences[i].evidence) {
      return
    }
    if (peeksLeft > 0) actions.usePeek(passage.id)
    setRevealed(i)
  }

  const playAll = () => {
    if (!passage || playing) return
    speak(passage.sentences.map((x) => x.ko).join(' '), {
      rate,
      onStart: () => setPlaying(true),
      onEnd: () => setPlaying(false),
    })
  }

  // The options are shown in a per-session order; `picked` and the key are display indices.
  const shown =
    passage && question
      ? shuffleFor(question.options, question.answer, attempt, `${passage.id}-${question.q_ko.slice(0, 16)}`)
      : null

  const answer = (i: number) => {
    if (!passage || !question || picked !== null || !shown) return
    const q = question
    setPicked(i)
    const ok = i === shown.answer
    if (ok) setCorrect((c) => c + 1)
    actions.record({ b: passage.level === 2 ? 0.1 : 0.7, correct: ok, source: 'reading', skill: 'oqish' })
    actions.award({ xp: ok ? 10 : 2, correct: ok ? 1 : 0 })
    setXpTotal((n) => n + (ok ? 10 : 2))
    setFeedback({
      ok,
      title: ok ? 'To‘g‘ri o‘qidingiz!' : 'Yana matnga qaytamiz',
      detail: q.q_uz,
      answer: ok
        ? shown.options[shown.answer]
        : `To‘g‘ri javob: ${shown.options[shown.answer]}`,
      xp: ok ? 10 : 2,
    })
    if (!ok)
      actions.addMistake({
        id: `r-${passage.id}-${qIdx}`,
        kind: 'exam',
        title_ko: q.q_ko,
        answer_ko: shown.options[shown.answer],
        note_uz: q.q_uz,
      })
  }

  const nextQuestion = () => {
    if (!passage) return
    setFeedback(null)
    if (qIdx + 1 < questions.length) {
      setQIdx(qIdx + 1)
      setPicked(null)
    } else {
      setPhase('result')
      actions.completeStep('oqish', 45)
    }
  }

  // ── list ────────────────────────────────────────────────────────────────
  if (!passage) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas">
        <div className="mx-auto w-full max-w-[560px] px-6 pb-16 pt-2">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              aria-label="Orqaga"
              className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full text-ink active:bg-inset"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <h2 className="t-display mt-3">O‘qish</h2>
          <p className="t-secondary mt-1 text-ink2">Gapni bosing — o‘zbekchasi 6 soniya ko‘rinadi · 3 peek</p>

          <div className="card mt-6 overflow-hidden">
            {PASSAGES.map((p, i) => (
              <button
                key={p.id}
                onClick={() => {
                  setAttempt(newAttempt())
                  hint.reset()
                  setPIdx(i)
                  setPhase('read')
                  setQIdx(0)
                  setPicked(null)
                  setCorrect(0)
                  setRevealed(null)
                }}
                className={cx('row tap w-full', i > 0 && 'border-t border-hairline')}
              >
                <span className="min-w-0 flex-1">
                  <span className="t-headline block truncate" lang="ko">
                    {p.title_ko}
                  </span>
                  <span className="t-secondary mt-0.5 block truncate text-ink2">{p.title_uz}</span>
                </span>
                <span className="chip-grey num">{p.sentences.length} gap</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ── result ──────────────────────────────────────────────────────────────
  if (phase === 'result') {
    return (
      <LessonComplete
        correct={correct}
        total={questions.length}
        xp={xpTotal}
        title="Matn tugadi!"
        note={`${correct} to‘g‘ri javob · xatolar daftariga yozildi`}
        onDone={onDone}
        onSecondary={() => {
          setPIdx(-1)
          setPhase('read')
          setCorrect(0)
          setXpTotal(0)
          hint.reset()
        }}
        secondaryLabel="Boshqa matn"
      />
    )
  }

  // ── questions ───────────────────────────────────────────────────────────
  if (phase === 'questions') {
    const q = question
    if (!q || !passage) return null
    const qKey = `oq-${passage.id}-${q.q_ko.slice(0, 16)}`
    const showUz = picked !== null || hint.isVisible(qKey)
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas">
        <div className="mx-auto w-full max-w-[560px] px-6 pb-56 pt-2">
          <LessonTopBar
            onClose={() => setPhase('read')}
            done={qIdx + (picked !== null ? 1 : 0)}
            total={questions.length}
            title={`O‘QISH · ${passage.title_uz.toUpperCase()}`}
            right={
              <span className="flex shrink-0 items-center gap-2">
                <HintPill compact testId="oqish-hint-pill" />
                <span className="num t-caption font-semibold text-ink3">
                  {qIdx + (picked !== null ? 1 : 0)}/{questions.length}
                </span>
              </span>
            }
          />

          <p className="t-micro mt-5 text-ink3">SAVOL · {passage.title_uz}</p>
          <h2 className="t-title mt-1" lang="ko">
            {q.q_ko}
          </h2>
          {showUz ? (
            <motion.p
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              data-testid="oqish-hint-uz"
              className="t-secondary mt-1 text-ink2"
            >
              {uz(q.q_uz)}
            </motion.p>
          ) : (
            <div className="mt-2">
              <HintRevealButton
                paid={hint.isPaid(qKey)}
                visible={false}
                onClick={() => hint.toggle(qKey)}
                testId="oqish-hint-button"
              />
            </div>
          )}

          <div className="card mt-5 overflow-hidden">
            {(shown?.options ?? q.options).map((o, i) => {
              const isPicked = picked === i
              const isAnswer = picked !== null && shown !== null && shown.answer === i
              return (
                <button
                  key={i}
                  aria-label={`Variant ${i + 1}: ${o}`}
                  onClick={() => answer(i)}
                  className={cx(
                    'row tap w-full',
                    i > 0 && 'border-t border-hairline',
                    isAnswer && 'bg-goodSoft',
                    isPicked && !isAnswer && 'bg-badSoft',
                  )}
                  lang="ko"
                >
                  <span className="num t-secondary w-5 text-ink3">{i + 1}</span>
                  <span className="t-body flex-1">{o}</span>
                  {isAnswer && <span className="chip-good">to‘g‘ri</span>}
                  {isPicked && !isAnswer && <span className="chip-bad">xato</span>}
                </button>
              )
            })}
          </div>

          {picked !== null && (
            <p className="t-secondary mt-4 text-ink2">
              Matndagi asosiy gap:{' '}
              <span lang="ko">{passage.sentences.find((x) => x.evidence)?.ko}</span>
            </p>
          )}
        </div>
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
          <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
            <button onClick={nextQuestion} disabled={picked === null} className="btn-primary tap">
              {qIdx + 1 < questions.length ? 'Keyingi savol' : 'Natijani ko‘rish'}
            </button>
          </div>
        </div>
        <FeedbackBanner
          open={Boolean(feedback)}
          ok={Boolean(feedback?.ok)}
          title={feedback?.title}
          detail={feedback?.detail}
          xp={feedback?.xp}
          answer={
            feedback?.answer ? (
              <span className="block text-left" lang="ko">
                <span className="t-caption block font-semibold text-ink3">JAVOB</span>
                <span className="t-body mt-0.5 block text-ink">{feedback.answer}</span>
              </span>
            ) : null
          }
          nextLabel={qIdx + 1 < questions.length ? 'Keyingi savol' : 'Natijani ko‘rish'}
          onNext={nextQuestion}
        />
      </div>
    )
  }

  // ── reading ─────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-56 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setPIdx(-1)
              stopSpeaking()
            }}
            aria-label="Orqaga"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex flex-1 gap-1.5">
            <span className="stepseg stepseg-on" />
            <span className="stepseg" />
            <span className="stepseg" />
          </div>
          <div className="flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={cx('h-1.5 w-1.5 rounded-full', i < peeksLeft ? 'bg-accent' : 'bg-dot')}
              />
            ))}
          </div>
        </div>

        <p className="t-micro mt-5 text-ink3">O‘QISH · {passage.level}-DARAJA</p>
        <h2 className="t-title mt-1" lang="ko">
          {passage.title_ko}
        </h2>
        <p className="t-secondary mt-1 text-ink2">{uz(passage.title_uz)}</p>

        <div className="card mt-5 p-5">
          <div className="space-y-1">
            {passage.sentences.map((sen, i) => (
              <div key={i}>
                <button
                  onClick={() => togglePeek(i)}
                  className={cx(
                    'w-full rounded-[10px] py-1.5 text-left text-[17.5px] leading-[31px] tracking-[-0.02em] transition-colors',
                    revealed === i ? 'bg-accentSoft px-2' : 'hover:bg-active',
                  )}
                  lang="ko"
                >
                  {sen.ko}
                </button>
                <AnimatePresence>
                  {revealed === i && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <p className="t-secondary border-l-2 border-accentEdge py-1 pl-3 text-ink2">
                        {uz(sen.uz)}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          <div className="hairline my-4" />

          <div className="flex items-center justify-between">
            <button
              onClick={playing ? () => { stopSpeaking(); setPlaying(false) } : playAll}
              className="btn-quiet tap h-11 min-h-0 px-4 text-[13px]"
            >
              <Volume2 size={15} className="text-accent" />
              {playing ? 'To‘xtatish' : 'Butun matn'}
            </button>
            <div className="flex gap-1 rounded-full bg-inset p-0.5">
              {[0.8, 1].map((r) => (
                <button
                  key={r}
                  onClick={() => setRate(r)}
                  className={cx(
                    'num rounded-full px-2.5 py-1 text-[11px] font-semibold',
                    rate === r ? 'bg-card text-ink shadow-sm' : 'text-ink2',
                  )}
                >
                  {r.toFixed(1)}×
                </button>
              ))}
            </div>
          </div>
          <p className="t-caption mt-2 text-ink3">sintetik ovoz · ko-KR · soya (shadowing) uchun sekinlashtiring</p>
        </div>

        <p className="t-caption mt-4 text-ink3">
          Peek: {peeksLeft} ta qoldi. Gapni qayta bosing — o‘zbekcha yopiladi.
        </p>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
        <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
          <button onClick={() => setPhase('questions')} className="btn-primary tap">
            Savollarga o‘tish
          </button>
        </div>
      </div>
    </div>
  )
}
