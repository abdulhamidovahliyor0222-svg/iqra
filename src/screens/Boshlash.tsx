import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, Check, ChevronRight, Lightbulb, Volume2 } from 'lucide-react'
import { Ring, SectionLabel, cx } from '../components/ui'
import { HANGUL, HANGUL_TOTAL, type HangulLesson } from '../data/hangul'
import { TRACK_META } from '../data/tracks'
import { actions, useApp } from '../lib/store'
import { pick } from '../lib/i18n'
import { speak } from '../lib/speech'

/**
 * Stage 0 — the 0% screen.
 *
 * It is the same seven Hangul lessons for every track, because a learner who cannot read 한글 should
 * not be handed a TOPIK paper or a KIIP dialogue first. Each lesson is cards you can hear plus three
 * questions; finishing all seven lifts the learner off 0%.
 */
export function Boshlash({ onBack }: { onBack: () => void }) {
  const s = useApp()
  const done = s.hangul
  const doneCount = HANGUL.filter((l) => done[l.id]).length
  const pct = Math.round((doneCount / HANGUL_TOTAL) * 100)
  const [openId, setOpenId] = useState<string | null>(null)
  const track = TRACK_META[s.track]

  const lesson = openId ? HANGUL.find((l) => l.id === openId) : null

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas" data-testid="boshlash">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-28 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => (lesson ? setOpenId(null) : onBack())}
            aria-label={pick('Orqaga', 'Back')}
            data-testid="boshlash-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-ink3">{pick('0% · HANGUL', '0% · HANGUL')}</p>
          </div>
          <span className="chip-grey num" data-testid="boshlash-pct">
            {pct}%
          </span>
        </div>

        {lesson ? (
          <LessonView lesson={lesson} onDone={() => setOpenId(null)} />
        ) : (
          <>
            <div className="mt-3 flex items-start gap-4">
              <Ring value={pct} size={72} stroke={7}>
                <span className="num text-[15px] font-extrabold">{pct}%</span>
              </Ring>
              <div className="min-w-0 flex-1">
                <h2 className="t-display">{pick('Hangul asoslari', 'Hangul foundations')}</h2>
                <p className="t-secondary mt-1 text-ink2">
                  {pick(
                    'Koreys tilini noldan boshlang: harflar, bo‘g‘inlar, salomlashish va raqamlar. Har dars 3 daqiqa.',
                    'Start Korean from zero: letters, syllables, greetings and numbers. Each lesson takes 3 minutes.',
                  )}
                </p>
              </div>
            </div>

            <div className="card mt-4 p-3.5">
              <p className="t-caption text-ink3">{pick('Yo‘nalish', 'Track')}</p>
              <p className="t-headline mt-0.5">
                {pick(track.uz, track.en)} <span className="t-caption text-ink3">· {track.ko}</span>
              </p>
              <p className="t-secondary mt-1 text-ink2">{pick(track.blurb_uz, track.blurb_en)}</p>
            </div>

            <div className="mt-5">
              <SectionLabel right={`${doneCount}/${HANGUL_TOTAL}`}>{pick('DARSLAR', 'LESSONS')}</SectionLabel>
              <div className="card mt-2.5 overflow-hidden">
                {HANGUL.map((l, i) => {
                  const isDone = Boolean(done[l.id])
                  return (
                    <button
                      key={l.id}
                      onClick={() => setOpenId(l.id)}
                      data-testid={`hangul-${l.id}`}
                      className={cx('row tap w-full px-4 text-left', i > 0 && 'border-t border-hairline')}
                    >
                      <span
                        className={cx(
                          'num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-bold',
                          isDone ? 'bg-good text-white' : 'bg-inset text-ink2',
                        )}
                      >
                        {isDone ? <Check size={15} strokeWidth={3} /> : l.n}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-headline block truncate">{pick(l.title_uz, l.title_en)}</span>
                        <span className="t-secondary mt-0.5 block truncate text-ink2" lang="ko">
                          {l.ko} · {l.items.length} {pick('harf', 'cards')}
                        </span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-ink3" />
                    </button>
                  )
                })}
              </div>
            </div>

            <p className="t-caption mt-4 text-ink3">
              {pick(
                'Yettita darsni tugatsangiz, yo‘nalish bo‘yicha keyingi bosqich ochiladi.',
                'Finish all seven lessons and the next step of your track opens.',
              )}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function LessonView({ lesson, onDone }: { lesson: HangulLesson; onDone: () => void }) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [hintFor, setHintFor] = useState<number | null>(null)
  const correct = useMemo(
    () => lesson.quiz.filter((q, i) => answers[i] === q.answer).length,
    [answers, lesson.quiz],
  )
  const allAnswered = Object.keys(answers).length === lesson.quiz.length
  const passed = allAnswered && correct >= Math.ceil(lesson.quiz.length * 0.6)
  const finished = useApp().hangul[lesson.id]

  const finish = () => {
    actions.award({ xp: 20, correct })
    actions.markHangul(lesson.id)
    onDone()
  }

  return (
    <>
      <h2 className="t-display mt-2">{pick(lesson.title_uz, lesson.title_en)}</h2>
      <p className="t-secondary mt-1 text-ink2">{pick(lesson.desc_uz, lesson.desc_en)}</p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {lesson.items.map((it) => (
          <button
            key={it.ko}
            onClick={() => speak(it.ko)}
            className="tap rounded-[16px] border border-hairline bg-card p-3 text-left"
          >
            <span className="flex items-baseline justify-between gap-1">
              <span className="text-[20px] font-bold leading-none" lang="ko">
                {it.ko}
              </span>
              <Volume2 size={13} className="shrink-0 text-accent" />
            </span>
            <span className="t-caption mt-1.5 block text-ink3">{it.ro}</span>
            <span className="t-secondary mt-0.5 block text-ink">{pick(it.uz, it.en)}</span>
            {it.note_uz || it.note_en ? (
              <span className="t-caption mt-1 block text-ink3">{pick(it.note_uz ?? '', it.note_en ?? '')}</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <SectionLabel right={`${correct}/${lesson.quiz.length}`}>{pick('TEKSHIRISH', 'CHECK')}</SectionLabel>
        <div className="mt-2.5 space-y-2.5">
          {lesson.quiz.map((q, qi) => {
            const chosen = answers[qi]
            const answered = chosen !== undefined
            return (
              <div key={q.q_uz} className="card p-3.5" data-testid={`hangul-q-${qi}`}>
                <p className="t-headline">{pick(q.q_uz, q.q_en)}</p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {q.options.map((opt, oi) => {
                    const isRight = answered && oi === q.answer
                    const isWrong = answered && oi === chosen && oi !== q.answer
                    return (
                      <button
                        key={opt}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        disabled={answered}
                        className={cx(
                          'tap rounded-[12px] border px-2 py-2 text-center text-[14px] font-semibold',
                          isRight && 'border-good bg-goodSoft text-good',
                          isWrong && 'border-bad bg-badSoft text-bad',
                          !answered && 'border-hairline bg-card text-ink',
                          answered && !isRight && !isWrong && 'border-hairline bg-card text-ink3',
                        )}
                        lang={/[가-힣]/.test(opt) ? 'ko' : undefined}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
                {!answered && (
                  <button
                    onClick={() => setHintFor(hintFor === qi ? null : qi)}
                    className="t-caption mt-2 flex items-center gap-1 font-semibold text-accent"
                  >
                    <Lightbulb size={12} />
                    {pick('Maslahat', 'Hint')}
                  </button>
                )}
                {hintFor === qi && !answered && (
                  <p className="t-caption mt-1.5 rounded-[10px] bg-accentSoft px-2.5 py-1.5 text-accent">
                    {pick(q.hint_uz, q.hint_en)}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <p className="t-secondary min-w-0 flex-1 text-ink2">
          {allAnswered
            ? passed
              ? pick('Zo‘r! Darsni yakunlang — +20 XP.', 'Great! Finish the lesson — +20 XP.')
              : pick('Yana bir bor ko‘ring — 60% kerak.', 'Look once more — you need 60%.')
            : pick('Savollarga javob bering, keyin yakunlang.', 'Answer the questions, then finish.')}
        </p>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={finish}
          disabled={!passed}
          data-testid="hangul-finish"
          className="btn-primary tap h-12 w-full shrink-0 justify-center text-[15px] disabled:opacity-40 sm:w-auto sm:px-7"
        >
          {finished ? pick('Yana', 'Again') : pick('Yakunlash', 'Finish')}
          <ArrowRight size={16} />
        </motion.button>
      </div>
    </>
  )
}
