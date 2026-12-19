import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { ChevronDown, Eye, EyeOff, Mic, Square, Volume2 } from 'lucide-react'
import { HintPill, HintRevealButton, useHintReveal } from '../components/Hint'
import { cx } from '../components/ui'
import { SPRING_PRESS } from '../lib/spring'
import { SceneArt } from '../components/SceneArt'
import { actions, useApp } from '../lib/store'
import { useMic, type MicState } from '../lib/mic'
import { speak, stopSpeaking } from '../lib/speech'
import { clock } from '../lib/format'
import { ORAL_TOTAL, READ_POINTS, TASK_POINTS } from '../data/oral'
import type { OralSet } from '../data/types'
import { combinedScore } from '../lib/score'
import { GapCalculator } from '../components/GapCalculator'
import { RubricCompare } from '../components/OralRubricCoach'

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
        <motion.button
          key={n}
          aria-label={`${prefix} ${n} ball`}
          aria-pressed={value === n}
          onClick={() => onPick(n)}
          whileTap={{ scale: 0.86 }}
          animate={{ scale: value === n ? 1.08 : 1, y: value === n ? -1 : 0 }}
          transition={SPRING_PRESS}
          className={cx(
            'num h-10 flex-1 rounded-[10px] text-[14px] font-semibold',
            value === n ? 'bg-accent text-white shadow-[0_8px_18px_-10px_rgba(30,111,115,.9)]' : 'bg-inset text-ink2',
          )}
        >
          {n}
        </motion.button>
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
          className={cx('w-[9px] rounded-full', live ? 'bg-accent' : 'bg-dot')}
          style={{ height: 6 }}
        />
      ))}
    </div>
  )
}

/** Read-aloud, then the four speaking tasks — five parts, five points each. */
function MicBlock({
  md,
  limit,
  hint,
  onStart,
  compare,
  comparing,
  audioRef,
}: {
  md: MicState
  limit: number
  hint: string
  onStart: () => void
  compare: () => void
  comparing: 'idle' | 'model' | 'mine'
  audioRef: MutableRefObject<HTMLAudioElement | null>
}) {
  return (
    <div className="card mt-4 flex flex-col items-center px-5 py-5">
      <Waveform levels={md.levels} live={md.recording} />
      <p className="num mt-2 text-[15px] font-semibold text-ink2">
        {clock(md.seconds)} / {clock(limit)}
        {md.recording ? ' · yozilmoqda' : md.metrics ? ' · yozildi' : ''}
      </p>
      <button
        onClick={() => {
          if (md.recording) md.stop()
          else onStart()
        }}
        disabled={md.busy}
        aria-label={md.recording ? "To‘xtatish" : 'Yozish'}
        className={cx(
          'tap mt-3 grid h-[66px] w-[66px] place-items-center rounded-full text-white',
          md.recording ? 'bg-bad' : 'bg-accent',
        )}
      >
        {md.recording ? <Square size={20} fill="white" /> : <Mic size={24} />}
      </button>
      <p className="t-caption mt-2 text-ink3">{md.recording ? 'To‘xtatish uchun bosing' : hint}</p>
      {md.error ? <p className="t-secondary mt-3 text-warn">{md.error}</p> : null}
      {md.url ? <audio ref={audioRef} src={md.url} controls className="mt-3 w-full" /> : null}
      {md.metrics ? (
        <p className="t-caption mt-2 text-ink3">
          {md.metrics.seconds.toFixed(1)} s · ovozli qism {Math.round(md.metrics.voiced * 100)}% · pauza{' '}
          {md.metrics.pauses}
        </p>
      ) : null}
      <div className="mt-2 grid w-full gap-2">
        <button onClick={compare} className="btn-ghost w-full justify-center gap-1.5" aria-label="Namuna bilan solishtirish">
          <Volume2 size={13} />
          {comparing === 'model' ? 'Namuna o‘qilmoqda…' : comparing === 'mine' ? 'Sizning ovozingiz…' : 'Namuna, keyin o‘zim'}
        </button>
        {!md.url && !md.recording ? (
          <button onClick={() => md.reset()} className="t-caption tap text-ink3">
            Yozmasdan javob berish
          </button>
        ) : null}
      </div>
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
  const [stage, setStage] = useState<'read' | 'task' | 'score'>('read')
  const [ti, setTi] = useState(0)
  const [scores, setScores] = useState<(number | null)[]>([null, null, null, null, null])
  const [openModel, setOpenModel] = useState(false)
  const hint = useHintReveal()
  const [showText, setShowText] = useState(true)
  const [comparing, setComparing] = useState<'idle' | 'model' | 'mine'>('idle')
  const secondsRef = useRef<number[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const task = set.tasks[ti]
  const readScore = scores[0]
  const answered = scores.every((n) => n !== null)
  const total = answered ? (scores as number[]).reduce((a, b) => a + b, 0) : null
  const barPct = Math.round(((total ?? scores.reduce<number>((a, b) => a + (b ?? 0), 0)) / ORAL_TOTAL) * 100)

  useEffect(() => () => stopSpeaking(), [])

  const combined = combinedScore(s.exams, s.orals)
  const pairedWritten = [...s.exams].reverse().find((e) => (e.setId ?? 'set1') === pair) ?? null

  const setScore = (i: number, n: number) => setScores((prev) => prev.map((x, j) => (j === i ? n : x)))

  const finish = () => {
    const read = scores[0] ?? 0
    const answers = scores.slice(1, 5).map((n) => n ?? 0)
    const sum = read + answers.reduce((a, b) => a + b, 0)
    actions.addOral({
      setId: set.id,
      pair,
      read,
      answers,
      total: sum,
      seconds: [secondsRef.current[0] ?? 0, ...answers.map((_, i) => secondsRef.current[i + 1] ?? 0)],
    })
    actions.record({ b: 0.6, correct: read >= 3, source: 'drill', skill: 'gapirish' })
    answers.forEach((a) => actions.record({ b: 0.7, correct: a >= 3, source: 'drill', skill: 'gapirish' }))
    actions.completeStep('yozma', 45)
    setStage('score')
  }

  const leaveRead = () => {
    secondsRef.current[0] = Math.round(md.seconds)
    md.reset()
    setStage('task')
    setTi(0)
    setOpenModel(false)
    setShowText(true)
  }

  const nextTask = () => {
    secondsRef.current[ti + 1] = Math.round(md.seconds)
    md.reset()
    setOpenModel(false)
    setShowText(true)
    setComparing('idle')
    if (ti === set.tasks.length - 1) finish()
    else setTi(ti + 1)
  }

  const backTask = () => {
    stopSpeaking()
    md.reset()
    setOpenModel(false)
    if (ti === 0) setStage('read')
    else setTi(ti - 1)
  }

  const restart = () => {
    setScores([null, null, null, null, null])
    setTi(0)
    setStage('read')
    secondsRef.current = []
    md.reset()
    setComparing('idle')
    hint.reset()
  }

  /** Model answer, then the learner's own take — the comparison the task asks for. */
  const compare = () => {
    const model = stage === 'read' ? set.read_ko : task?.model_ko ?? ''
    setComparing('model')
    speak(model, {
      rate: 0.9,
      onEnd: () => {
        setComparing('mine')
        const el = audioRef.current
        if (el) {
          el.currentTime = 0
          void el.play().catch(() => setComparing('idle'))
          el.onended = () => setComparing('idle')
        } else {
          setComparing('idle')
        }
      },
    })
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
              <p className="num text-[52px] font-extrabold leading-none tracking-[-0.04em]">{total ?? 0}</p>
              <p className="t-secondary mt-1 text-ink2">/ 25 ball · besh topshiriq</p>
            </div>
            <span className="chip-blue num">{barPct}%</span>
          </div>
          <div className="bar mt-4">
            <i style={{ width: `${barPct}%` }} />
          </div>
        </div>

        <div className="card mt-5 overflow-hidden">
          <div className="row border-b border-hairline">
            <span className="t-caption w-5 text-ink3">1</span>
            <span className="t-secondary flex-1" lang="ko">
              소리 내어 읽기
            </span>
            <span className="num t-body font-semibold">
              {scores[0] ?? 0}/{READ_POINTS}
            </span>
          </div>
          {set.tasks.map((t, i) => (
            <div key={t.id} className={cx('row', i > 0 && 'border-t border-hairline')}>
              <span className="t-caption w-5 text-ink3">{i + 2}</span>
              <span className="min-w-0 flex-1">
                <span className="t-secondary block" lang="ko">
                  {t.label_ko}
                </span>
                <span className="t-caption block text-ink3">{t.label_uz}</span>
              </span>
              <span className="num t-body font-semibold">
                {scores[i + 1] ?? 0}/{TASK_POINTS}
              </span>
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
            <p className="t-caption mt-3 text-ink3">Yozma qismni topshirib, 100 ballik yakuniy natijani oling.</p>
          )}
        </div>

        {/* v16 · 81/85 gap calculator with this sitting’s own scores */}
        <div className="mt-5">
          <GapCalculator key={`score-${written?.score ?? 0}-${total ?? 0}`} initialWritten={written?.score ?? null} initialOral={total ?? 0} />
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

  // ── one speaking task ───────────────────────────────────────────────────
  if (stage === 'task' && task) {
    const picked = scores[ti + 1]
    const last = ti === set.tasks.length - 1
    const taskKey = `oral:${set.id}:${task.id}`
    const showUz = hint.isVisible(taskKey)
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas">
        <div className="mx-auto w-full max-w-[560px] px-6 pb-40 pt-2">
          <div className="flex items-center gap-3">
            <button
              onClick={backTask}
              aria-label="Orqaga"
              className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className="flex flex-1 gap-1.5">
              <span className="stepseg stepseg-on" />
              {set.tasks.map((_, i) => (
                <span key={i} className={cx('stepseg', i <= ti && 'stepseg-on')} />
              ))}
            </div>
            <span className="num chip-grey">
              {ti + 2}/{set.tasks.length + 1}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="t-micro text-ink3">
              구술 {ti + 2}-QISM · {task.label_uz.toUpperCase()}
            </p>
            <span className="flex shrink-0 items-center gap-1.5">
              <HintPill compact testId="oral-hint-pill" />
              <HintRevealButton
                paid={hint.isPaid(taskKey)}
                visible={showUz}
                onClick={() => hint.toggle(taskKey)}
                testId="oral-hint-button"
              />
            </span>
          </div>
          <h2 className="t-title mt-1" lang="ko">
            {task.label_ko}
          </h2>

          <div className="card-inset mt-3 p-4">
            <div className="flex items-start gap-2.5">
              <button
                onClick={() => speak(task.prompt_ko, { rate: 0.92 })}
                aria-label="Topshiriqni eshitish"
                className="tap mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card"
              >
                <Volume2 size={16} className="text-accent" />
              </button>
              <div className="min-w-0">
                <p className="t-caption text-ink3">IMTIHONCHI AYTADI</p>
                <p className="mt-1 text-[17px] font-semibold leading-[27px] tracking-[-0.02em]" lang="ko">
                  {task.prompt_ko}
                </p>
                {showUz ? (
                  <motion.p
                    initial={{ opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    data-testid="oral-hint-uz"
                    className="t-secondary mt-1 text-ink2"
                  >
                    {task.prompt_uz}
                  </motion.p>
                ) : null}
              </div>
            </div>
          </div>

          {task.kind === 'qa' && task.text_ko ? (
            <div className="card mt-3 p-4">
              <div className="flex items-center justify-between">
                <p className="t-micro text-ink3">MATN</p>
                <button
                  onClick={() => setShowText((v) => !v)}
                  aria-pressed={!showText}
                  className="chip-grey tap gap-1"
                >
                  {showText ? <EyeOff size={11} /> : <Eye size={11} />}
                  {showText ? 'Yashirish' : 'Ko‘rish'}
                </button>
              </div>
              <AnimatePresence initial={false}>
                {showText ? (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <p className="mt-2 whitespace-pre-line text-[15px] leading-[26px]" lang="ko">
                      {task.text_ko}
                    </p>
                    {showUz && task.text_uz ? (
                      <motion.p
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        data-testid="oral-hint-uz"
                        className="t-caption mt-2 text-ink2"
                      >
                        {task.text_uz}
                      </motion.p>
                    ) : null}
                  </motion.div>
                ) : (
                  <p className="t-caption mt-2 text-ink3">Matn yashirildi — endi eslab qolganingizcha javob bering.</p>
                )}
              </AnimatePresence>
            </div>
          ) : null}

          {task.kind === 'intro' && task.bullets_ko ? (
            <div className="card mt-3 p-4">
              <p className="t-micro text-ink3">AYTADIGAN PUNKTLAR</p>
              <ul className="mt-2 space-y-1.5">
                {task.bullets_ko.map((b, i) => (
                  <li key={b} className="flex items-start gap-2">
                    <span className="num mt-1 text-[10px] font-bold text-accent">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="t-secondary block font-semibold text-ink" lang="ko">
                        {b}
                      </span>
                      {showUz && task.bullets_uz?.[i] ? (
                        <span className="t-caption block text-ink3">{task.bullets_uz[i]}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {task.kind === 'picture' && task.scene ? (
            <div className="mt-3">
              <SceneArt name={task.scene} />
              {task.keywords?.length ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {task.keywords.map((k) => (
                    <button
                      key={k.ko}
                      onClick={() => speak(k.ko, { rate: 0.95 })}
                      aria-label={`So‘zni eshitish: ${k.ko}`}
                      className="tap rounded-full border border-hairline bg-card px-2.5 py-1 text-left"
                    >
                      <span className="text-[12px] font-semibold text-ink" lang="ko">
                        {k.ko}
                      </span>
                      {showUz ? <span className="ml-1.5 text-[10.5px] text-ink3">{k.uz}</span> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {task.kind === 'culture' && task.facts_ko ? (
            <div className="mt-3 rounded-card border border-accentEdge bg-accentSoft/60 p-4">
              <p className="t-micro text-accent">MADANIYAT KARTASI</p>
              <ul className="mt-2 space-y-1.5">
                {task.facts_ko.map((f, i) => (
                  <li key={f} className="flex items-start gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span className="min-w-0">
                      <span className="t-secondary block font-semibold text-ink" lang="ko">
                        {f}
                      </span>
                      {showUz && task.facts_uz?.[i] ? (
                        <span className="t-caption block text-ink3">{task.facts_uz[i]}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-3 rounded-[16px] border border-hairline bg-card px-4 py-3">
            <p className="t-micro text-ink3">MASLAHAT</p>
            <p className="t-secondary mt-1 text-ink2">{task.tip_uz}</p>
          </div>

          <MicBlock
            md={md}
            limit={task.seconds}
            hint={`Javobingizni yozib oling — ${task.seconds} soniya`}
            onStart={() => {
              setShowText(false)
              void md.start(task.seconds)
            }}
            compare={compare}
            comparing={comparing}
            audioRef={audioRef}
          />

          <button
            onClick={() => setOpenModel((v) => !v)}
            aria-expanded={openModel}
            className="card tap mt-3 flex w-full items-center justify-between p-4 text-left"
          >
            <span>
              <span className="t-micro block text-ink3">NAMUNA JAVOB</span>
              <span className="t-headline mt-0.5 block">Imtihonchi kutadigan javob</span>
            </span>
            <ChevronDown size={17} className={cx('shrink-0 text-ink3 transition-transform', openModel && 'rotate-180')} />
          </button>
          <AnimatePresence initial={false}>
            {openModel ? (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="card mt-2 p-4">
                  <p className="text-[16px] leading-[29px]" lang="ko">
                    {task.model_ko}
                  </p>
                  {showUz ? (
                    <motion.p
                      initial={{ opacity: 0, y: -3 }}
                      animate={{ opacity: 1, y: 0 }}
                      data-testid="oral-hint-uz"
                      className="t-secondary mt-2 text-ink2"
                    >
                      {task.model_uz}
                    </motion.p>
                  ) : null}
                  <button
                    onClick={() => speak(task.model_ko, { rate: 0.9 })}
                    aria-label="Namuna javobni eshitish"
                    className="btn-ghost mt-2 gap-1.5 px-0"
                  >
                    <Volume2 size={13} /> Namuna ovoz (0.9×)
                  </button>

                  {/* v16 · KIIP oral rubric coach: the same prompt as 3/5 adequate vs 5/5 near-native */}
                  <div className="mt-3 border-t border-hairline pt-3">
                    <p className="t-micro text-ink3">RUBRIKA · 3/5 vs 5/5 (간접화법)</p>
                    <div className="mt-2">
                      <RubricCompare taskId={task.id} showGloss={showUz} testId="oral-task-rubric" />
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="card mt-4 p-4">
            <p className="t-micro text-ink3">O‘Z BAHOYINGIZ · 5 BALL</p>
            <ScoreRow
              value={picked}
              onPick={(n) => setScore(ti + 1, n)}
              prefix={`Javob ${ti + 1} bahosi`}
            />
            <p className="t-caption mt-2 text-ink3">{SCORE_HINTS[picked ?? 0]}</p>
          </div>
        </div>

        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
          <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
            <button onClick={nextTask} disabled={picked === null} className="btn-primary tap">
              {last ? 'Yakunlash' : 'Keyingi topshiriq'}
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
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex flex-1 gap-1.5">
            <span className="stepseg stepseg-on" />
            {set.tasks.map((_, i) => (
              <span key={i} className="stepseg" />
            ))}
          </div>
          <span className={cx('num chip', remain <= 10 && md.recording ? 'chip-bad' : 'chip-grey')}>
            {remain} s
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="t-micro text-ink3">구술 1-QISM · O‘QIB BERISH</p>
          <span className="flex shrink-0 items-center gap-1.5">
            <HintPill compact testId="oral-hint-pill" />
            <HintRevealButton
              paid={hint.isPaid(`oral:${set.id}:read`)}
              visible={hint.isVisible(`oral:${set.id}:read`)}
              onClick={() => hint.toggle(`oral:${set.id}:read`)}
              testId="oral-hint-button"
            />
          </span>
        </div>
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
          {hint.isVisible(`oral:${set.id}:read`) ? (
            <motion.p
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              data-testid="oral-hint-uz"
              className="t-secondary mt-3 text-ink2"
            >
              {set.read_uz}
            </motion.p>
          ) : null}
        </div>

        {/* v16 · what a 3/5 and a 5/5 read-aloud sound like */}
        <div className="card mt-4 p-4">
          <p className="t-micro text-ink3">O‘QISH RUBRIKASI · 3/5 vs 5/5</p>
          <div className="mt-2">
            <RubricCompare taskId={`read:${set.id}`} showGloss testId="oral-read-rubric" />
          </div>
        </div>

        <MicBlock
          md={md}
          limit={set.readSeconds}
          hint="Bosib, matnni o‘qing"
          onStart={() => void md.start(set.readSeconds)}
          compare={compare}
          comparing={comparing}
          audioRef={audioRef}
        />

        <div className="card mt-4 p-4">
          <p className="t-micro text-ink3">O‘QISH UCHUN O‘Z BAHOYINGIZ · 5 BALL</p>
          <ScoreRow value={readScore} onPick={(n) => setScore(0, n)} prefix="O‘qish bahosi" />
          <p className="t-caption mt-2 text-ink3">{SCORE_HINTS[readScore ?? 0]}</p>
          <p className="t-caption mt-2 text-ink3">
            Imtihonchi tushunarliligini baholaydi — urg‘u emas. Sekin, lekin aniq o‘qish 4 ball bo‘lishi mumkin.
          </p>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
        <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
          <button onClick={leaveRead} disabled={readScore === null} className="btn-primary tap">
            Keyingi: 2-topshiriq
          </button>
        </div>
      </div>
    </div>
  )
}
