import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Mic, Square, Volume2 } from 'lucide-react'
import { cx } from '../components/ui'
import { actions, useApp } from '../lib/store'
import { useMic } from '../lib/mic'
import { speak, stopSpeaking } from '../lib/speech'
import { clock } from '../lib/format'
import { QUESTION_POINTS, READ_POINTS } from '../data/oral'
import type { OralSet } from '../data/types'
import { combinedScore } from '../lib/score'

const SCORE_HINTS = [
  '0 — javob yo‘q / o‘qib bo‘lmadi',
  '1 — bir-ikki so‘z, mazmun yo‘q',
  '2 — ko‘p to‘xtash, tushunish qiyin',
  '3 — sekin, lekin tushunarli',
  '4 — ravon, kichik xatolar',
  '5 — to‘liq, tabiiy, aniq',
]

function ScoreRow({
  value,
  onPick,
  prefix,
}: {
  value: number | null
  onPick: (n: number) => void
  prefix: string
}) {
  return (
    <div className="mt-3 flex gap-1.5">
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          aria-label={`${prefix} ${n} ball`}
          aria-pressed={value === n}
          onClick={() => onPick(n)}
          className={cx(
            'num h-10 flex-1 rounded-[10px] text-[14px] font-semibold',
            value === n ? 'bg-accent text-white' : 'bg-inset text-ink2',
          )}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

function Waveform({ levels, live }: { levels: number[]; live: boolean }) {
  return (
    <div className="flex h-14 items-end justify-center gap-1.5">
      {levels.map((v, i) => (
        <motion.span
          key={i}
          animate={{ height: live ? 6 + v * 48 : 6 }}
          transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          className={cx('w-[9px] rounded-full', live ? 'bg-accent' : 'bg-[#DEDEE3]')}
          style={{ height: 6 }}
        />
      ))}
    </div>
  )
}

export function OralExam({
  set,
  pair,
  onExit,
  onDone,
}: {
  set: OralSet
  pair: 'set1' | 'set2'
  onExit: () => void
  onDone: () => void
}) {
  const s = useApp()
  const md = useMic()
  const [stage, setStage] = useState<'read' | 'questions' | 'score'>('read')
  const [readScore, setReadScore] = useState<number | null>(null)
  const [qi, setQi] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null, null])
  const [openModel, setOpenModel] = useState(false)
  const [showUz, setShowUz] = useState(false)
  const secondsRef = useRef<number[]>([])

  const q = set.questions[qi]
  const readPoints = readScore ?? 0
  const answerPoints = answers.reduce<number>((sum, n) => sum + (n ?? 0), 0)
  const total = readScore !== null && answers.every((a) => a !== null) ? readPoints + answerPoints : null

  useEffect(() => () => stopSpeaking(), [])

  const combined = combinedScore(s.exams, s.orals)
  const pairedWritten = [...s.exams].reverse().find((e) => (e.setId ?? 'set1') === pair) ?? null
  const barPct = Math.round(((readScore ?? 0) + answerPoints) / 25 * 100)

  const finish = () => {
    const read = readScore ?? 0
    const ans = answers.map((a) => a ?? 0)
    const sum = read + ans.reduce((a, b) => a + b, 0)
    actions.addOral({
      setId: set.id,
      pair,
      read,
      answers: ans,
      total: sum,
      seconds: [secondsRef.current[0] ?? 0, ...ans.map((_, i) => secondsRef.current[i + 1] ?? 0)],
    })
    actions.record({ b: 0.6, correct: read >= 3, source: 'drill', skill: 'gapirish' })
    ans.forEach((a) => actions.record({ b: 0.7, correct: a >= 3, source: 'drill', skill: 'gapirish' }))
    actions.completeStep('yozma', 45)
    setStage('score')
  }

  const leaveRead = () => {
    secondsRef.current[0] = Math.round(md.seconds)
    md.reset()
    setStage('questions')
  }

  const nextQuestion = () => {
    secondsRef.current[qi + 1] = Math.round(md.seconds)
    md.reset()
    setOpenModel(false)
    if (qi === set.questions.length - 1) finish()
    else setQi(qi + 1)
  }

  const restart = () => {
    setReadScore(null)
    setAnswers([null, null, null, null])
    setQi(0)
    setStage('read')
    secondsRef.current = []
    md.reset()
  }

  // ── score ───────────────────────────────────────────────────────────────
  if (stage === 'score') {
    const written = pairedWritten ?? combined.written
    const final100 = written ? Math.round((written.score + (total ?? 0)) * 10) / 10 : null
    return (
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="t-micro text-ink3">SINOV · OG‘ZAKI NATIJA</p>
          <span className="chip-warn whitespace-nowrap">o‘z bahoyingiz</span>
        </div>
        <div className="hero mt-3 p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="num text-[52px] font-extrabold leading-none tracking-[-0.04em]">
                {total ?? 0}
              </p>
              <p className="t-secondary mt-1 text-ink2">/ 25 ball · og‘zaki qism</p>
            </div>
            <span className="chip-blue num">{barPct}%</span>
          </div>
          <div className="bar mt-4">
            <i style={{ width: `${barPct}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-[14px] bg-white/70 py-2.5">
              <div className="num text-[18px] font-bold leading-none">
                {readScore ?? 0}/{READ_POINTS}
              </div>
              <div className="t-caption mt-1 text-ink3" lang="ko">
                읽기
              </div>
            </div>
            <div className="rounded-[14px] bg-white/70 py-2.5">
              <div className="num text-[18px] font-bold leading-none">
                {answerPoints}/{QUESTION_POINTS * set.questions.length}
              </div>
              <div className="t-caption mt-1 text-ink3" lang="ko">
                질의응답
              </div>
            </div>
          </div>
        </div>

        <div className="card mt-5 overflow-hidden">
          {set.questions.map((it, i) => (
            <div key={it.id} className={cx('row', i > 0 && 'border-t border-hairline')}>
              <span className="num t-caption w-4 text-ink3">{i + 1}</span>
              <span className="t-secondary flex-1 text-ink2" lang="ko">
                {it.q_ko}
              </span>
              <span className="num t-body font-semibold">{answers[i] ?? 0}/{QUESTION_POINTS}</span>
            </div>
          ))}
        </div>

        <div className="card mt-5 p-4">
          <div className="flex items-baseline justify-between">
            <p className="t-micro text-ink3">100 BALLIK IMTHON</p>
            <span className={cx('num chip', final100 !== null ? 'chip-blue' : 'chip-grey')}>
              {final100 !== null ? `${final100} / 100` : 'yozma qoldi'}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Yozma · 75</span>
              <span className={cx('num t-body font-semibold', written ? '' : 'text-ink3')}>
                {written ? `${Math.round(written.score * 10) / 10} / 75` : '— / 75'}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Og‘zaki · 25</span>
              <span className="num t-body font-semibold">{total ?? 0} / 25</span>
            </div>
          </div>
          {final100 !== null ? (
            <div className="bar mt-3">
              <i style={{ width: `${final100}%` }} />
            </div>
          ) : (
            <p className="t-caption mt-3 text-ink3">
              Yozma qismni topshirib, 100 ballik yakuniy natijani oling.
            </p>
          )}
        </div>

        <p className="t-caption mt-4 text-ink3">
          Bu ball o‘z bahoyingiz asosida — imtihonda imtihonchi jonli baholaydi. Yozuvlar qurilmangizda
          qoladi, hech qayerga yuborilmaydi.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button onClick={onDone} className="btn-primary tap">
            Natijani ko‘rish
          </button>
          <button onClick={restart} className="btn-quiet tap">
            Yana bir marta
          </button>
          <button onClick={onExit} className="btn-ghost tap">
            Boshqa suhbatni tanlash
          </button>
        </div>
      </div>
    )
  }

  // ── questions ───────────────────────────────────────────────────────────
  if (stage === 'questions') {
    const picked = answers[qi]
    const last = qi === set.questions.length - 1
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas">
        <div className="mx-auto w-full max-w-[560px] px-6 pb-40 pt-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                stopSpeaking()
                md.reset()
                setStage('read')
              }}
              aria-label="Orqaga"
              className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M14.5 5.5L8 12l6.5 6.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="flex flex-1 gap-1.5">
              <span className="stepseg stepseg-on" />
              {set.questions.map((_, i) => (
                <span key={i} className={cx('stepseg', i <= qi && 'stepseg-on')} />
              ))}
            </div>
            <span className="num chip-grey">
              {qi + 1}/{set.questions.length}
            </span>
          </div>

          <p className="t-micro mt-5 text-ink3">구술 2-QISM · SAVOL-JAVOB</p>
          <div className="card-inset mt-3 p-4">
            <div className="flex items-start gap-2.5">
              <button
                onClick={() => speak(q.q_ko, { rate: 0.92 })}
                aria-label="Savolni eshitish"
                className="tap mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card"
              >
                <Volume2 size={16} className="text-accent" />
              </button>
              <div className="min-w-0">
                <p className="t-caption text-ink3">IMTIHONCHI SO‘RAYDI</p>
                <p className="mt-1 text-[19px] font-semibold leading-[30px] tracking-[-0.02em]" lang="ko">
                  {q.q_ko}
                </p>
                <p className="t-secondary mt-1 text-ink2">{q.q_uz}</p>
              </div>
            </div>
          </div>
          <p className="t-caption mt-2 text-ink3">sintetik ovoz — imtihonda jonli ovoz bilan eshitiladi</p>

          <div className="mt-4 rounded-[16px] border border-hairline bg-card px-4 py-3">
            <p className="t-micro text-ink3">MASLAHAT</p>
            <p className="t-secondary mt-1 text-ink2">{q.tip_uz}</p>
          </div>

          <div className="card mt-4 flex flex-col items-center px-5 py-5">
            <Waveform levels={md.levels} live={md.recording} />
            <p className="num mt-2 text-[15px] font-semibold text-ink2">
              {clock(md.seconds)}
              {md.recording ? ' · yozilmoqda' : md.metrics ? ' · yozildi' : ' · tayyor'}
            </p>
            <button
              onClick={() => (md.recording ? md.stop() : void md.start(60))}
              disabled={md.busy}
              aria-label={md.recording ? "To‘xtatish" : 'Yozish'}
              className={cx(
                'tap mt-3 grid h-[64px] w-[64px] place-items-center rounded-full text-white',
                md.recording ? 'bg-bad' : 'bg-accent',
              )}
            >
              {md.recording ? <Square size={20} fill="white" /> : <Mic size={24} />}
            </button>
            <p className="t-caption mt-2 text-ink3">
              {md.recording ? 'To‘xtatish uchun bosing' : 'Javobingizni yozib oling — 60 soniya'}
            </p>
            {md.error && (
              <p className="t-secondary mt-3 text-warn">{md.error}</p>
            )}
            {md.url && (
              <audio src={md.url} controls className="mt-3 w-full" />
            )}
            {md.metrics && (
              <p className="t-caption mt-2 text-ink3">
                {md.metrics.seconds.toFixed(1)} s · ovozli qism {Math.round(md.metrics.voiced * 100)}% ·
                pauza {md.metrics.pauses}
              </p>
            )}
            {!md.url && !md.recording && (
              <button onClick={() => md.reset()} className="btn-ghost mt-2">
                Yozmasdan javob berish
              </button>
            )}
          </div>

          <button
            onClick={() => setOpenModel((v) => !v)}
            aria-expanded={openModel}
            className="card tap mt-3 flex w-full items-center justify-between p-4 text-left"
          >
            <span>
              <span className="t-micro block text-ink3">NAMUNA JAVOB</span>
              <span className="t-headline mt-0.5 block">Imtihonchi kutadigan javob</span>
            </span>
            <ChevronDown
              size={17}
              className={cx('shrink-0 text-ink3 transition-transform', openModel && 'rotate-180')}
            />
          </button>
          <AnimatePresence initial={false}>
            {openModel && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="card mt-2 p-4">
                  <p className="text-[16px] leading-[29px]" lang="ko">
                    {q.model_ko}
                  </p>
                  <p className="t-secondary mt-2 text-ink2">{q.model_uz}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="card mt-4 p-4">
            <p className="t-micro text-ink3">O‘Z BAHOYINGIZ · 5 BALL</p>
            <ScoreRow value={picked} onPick={(n) => setAnswers((a) => a.map((x, i) => (i === qi ? n : x)))} prefix={`Javob ${qi + 1} bahosi`} />
            <p className="t-caption mt-2 text-ink3">{SCORE_HINTS[picked ?? 0]}</p>
          </div>
        </div>

        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
          <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
            <button
              onClick={nextQuestion}
              disabled={picked === null}
              className="btn-primary tap"
            >
              {last ? 'Yakunlash' : 'Keyingi savol'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── part 1: read aloud ──────────────────────────────────────────────────
  const remain = Math.max(0, set.readSeconds - Math.floor(md.seconds))
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-40 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              stopSpeaking()
              md.reset()
              onExit()
            }}
            aria-label="Orqaga"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M14.5 5.5L8 12l6.5 6.5"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="flex flex-1 gap-1.5">
            <span className="stepseg stepseg-on" />
            {set.questions.map((_, i) => (
              <span key={i} className="stepseg" />
            ))}
          </div>
          <span className={cx('num chip', remain <= 10 && md.recording ? 'chip-bad' : 'chip-grey')}>
            {remain} s
          </span>
        </div>

        <p className="t-micro mt-5 text-ink3">구술 1-QISM · O‘QIB BERISH</p>
        <h2 className="t-title mt-1" lang="ko">
          다음을 소리 내어 읽으세요.
        </h2>
        <p className="t-secondary mt-1 text-ink2">
          Matnni 45 soniya ichida ovoz chiqarib o‘qing. Yozib oling, keyin o‘zingizni baholang.
        </p>

        <div className="card mt-4 p-5">
          <div className="flex items-center justify-between">
            <p className="t-micro text-ink3">KIIP MATNI</p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowUz((v) => !v)}
                aria-pressed={showUz}
                className="chip-grey tap"
              >
                {showUz ? 'Tarjimani yopish' : 'Tarjima'}
              </button>
              <button
                onClick={() => speak(set.read_ko, { rate: 0.9 })}
                aria-label="Namuna ovoz"
                className="tap grid h-8 w-8 place-items-center rounded-full bg-inset"
              >
                <Volume2 size={15} className="text-accent" />
              </button>
            </div>
          </div>
          <p className="mt-3 text-[17px] leading-[32px] tracking-[-0.02em]" lang="ko">
            {set.read_ko}
          </p>
          {showUz && <p className="t-secondary mt-3 text-ink2">{set.read_uz}</p>}
        </div>

        <div className="card mt-4 flex flex-col items-center px-5 py-5">
          <Waveform levels={md.levels} live={md.recording} />
          <p className="num mt-2 text-[15px] font-semibold text-ink2">
            {clock(md.seconds)} / {clock(set.readSeconds)}
          </p>
          <button
            onClick={() => (md.recording ? md.stop() : void md.start(set.readSeconds))}
            disabled={md.busy}
            aria-label={md.recording ? "To‘xtatish" : 'Yozish'}
            className={cx(
              'tap mt-3 grid h-[72px] w-[72px] place-items-center rounded-full text-white',
              md.recording ? 'bg-bad' : 'bg-accent',
            )}
          >
            {md.recording ? <Square size={22} fill="white" /> : <Mic size={26} />}
          </button>
          <p className="t-caption mt-2 text-ink3">
            {md.recording ? 'O‘qishni davom eting — vaqt tugasa o‘zi to‘xtaydi' : 'Bosib, matnni o‘qing'}
          </p>
          {md.error && <p className="t-secondary mt-3 text-warn">{md.error}</p>}
          {md.url && <audio src={md.url} controls className="mt-3 w-full" />}
          {md.metrics && (
            <p className="t-caption mt-2 text-ink3">
              {md.metrics.seconds.toFixed(1)} s · ovozli qism {Math.round(md.metrics.voiced * 100)}% ·
              pauza {md.metrics.pauses}
            </p>
          )}
          {!md.url && !md.recording && (
            <button onClick={() => md.reset()} className="btn-ghost mt-2">
              Yozmasdan davom etish
            </button>
          )}
        </div>

        <div className="card mt-4 p-4">
          <p className="t-micro text-ink3">O‘QISH UCHUN O‘Z BAHOYINGIZ · 5 BALL</p>
          <ScoreRow value={readScore} onPick={setReadScore} prefix="O‘qish bahosi" />
          <p className="t-caption mt-2 text-ink3">{SCORE_HINTS[readScore ?? 0]}</p>
          <p className="t-caption mt-2 text-ink3">
            Imtihonchi tushunarliligini baholaydi — urg‘u emas. Sekin, lekin aniq o‘qish 4 ball bo‘lishi mumkin.
          </p>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
        <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
          <button onClick={leaveRead} disabled={readScore === null} className="btn-primary tap">
            Keyingi: savollar
          </button>
        </div>
      </div>
    </div>
  )
}
