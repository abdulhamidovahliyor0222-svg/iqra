import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'
import { Headphones, Volume2 } from 'lucide-react'
import { Ring, Toast, cx } from '../components/ui'
import { VideoSheet } from '../components/VideoSheet'
import { actions, dueCards, useApp, type AppState } from '../lib/store'
import { intervalLabel } from '../lib/format'
import { speak, stopSpeaking } from '../lib/speech'
import { buildWordPlaylist } from '../lib/playlist'
import { player } from '../lib/player'
import { toCyrillic } from '../lib/translit'
import { WORDS } from '../data/vocab'
import { videoFor, UNIT_LABEL } from '../data/videos'
import type { Word } from '../data/types'

/** The deck is the built-in word list plus every card the AI agent has made. */
const deckOf = (s: AppState): Word[] => [
  ...Object.values(s.custom).map(
    (c) =>
      ({
        id: c.id,
        ko: c.ko,
        ro: c.ro,
        pos: 'AI',
        uz: c.uz,
        mnemonic: 'AI Ustoz yaratgan karta.',
        ko_ex: c.ko_ex,
        uz_ex: c.uz_ex,
        unit: (c.unit || 'c2-9') as Word['unit'],
        level: c.level,
      }) as Word,
  ),
  ...WORDS,
]

const bOf = (level: 1 | 2 | 3) => (level === 1 ? -0.8 : level === 2 ? 0.1 : 0.9)

function buildQueue(s: AppState): string[] {
  const words = deckOf(s)
  const due = dueCards(s)
  const fresh = words.filter((w) => !s.srs[w.id]).map((w) => w.id)
  const rest = words.filter((w) => s.srs[w.id] && !due.includes(w.id))
    .sort((a, b) => (s.srs[a.id]?.interval ?? 0) - (s.srs[b.id]?.interval ?? 0))
    .map((w) => w.id)
  const q = [...due, ...fresh, ...rest].slice(0, 20)
  return q.length > 0 ? q : words.slice(0, 8).map((w) => w.id)
}

export function Sozlar({ onBack }: { onBack: () => void }) {
  const s = useApp()
  const [queue] = useState<string[]>(() => buildQueue(s))
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [toast, setToast] = useState('')
  const [videoOpen, setVideoOpen] = useState(false)
  const [grades, setGrades] = useState({ good: 0, hard: 0 })
  const shownAt = useRef(Date.now())
  const dragged = useRef(false)

  const word = deckOf(s).find((w) => w.id === queue[Math.min(idx, queue.length - 1)]) ?? WORDS[0]
  const video = word ? videoFor(word.unit) : undefined
  const total = queue.length
  const done = Math.min(idx, total)
  const finished = idx >= total

  const uzText = (text: string) => (s.script === 'cyrillic' ? toCyrillic(text) : text)

  const advance = () => {
    stopSpeaking()
    setFlipped(false)
    setIdx((i) => i + 1)
    shownAt.current = Date.now()
    dragged.current = false
  }

  const grade = (g: 'again' | 'hard' | 'good') => {
    if (!word || finished) return
    actions.gradeWord(word.id, g)
    actions.record({ b: bOf(word.level), correct: g !== 'again', source: 'srs', skill: 'soz' })
    if (g === 'again') {
      actions.addMistake({
        id: `word-${word.id}`,
        kind: 'word',
        title_ko: word.ko,
        answer_ko: word.uz,
        note_uz: word.mnemonic,
      })
    }
    const nextInterval = g === 'again' ? 0 : g === 'hard' ? 1 : word.level === 1 ? 3 : 3
    setToast(intervalLabel(nextInterval))
    window.setTimeout(() => setToast(''), 1200)
    setGrades((x) => ({ ...x, [g === 'good' ? 'good' : 'hard']: x[g === 'good' ? 'good' : 'hard'] + 1 }))
    advance()
  }

  const decideGood = () => {
    const elapsed = Date.now() - shownAt.current
    grade(flipped || elapsed > 7000 ? 'hard' : 'good')
  }


  return (
    <>
      <div className="fixed inset-0 z-40 flex overflow-y-auto bg-canvas">
        <div className="mx-auto flex w-full max-w-[560px] flex-col px-6 pb-6 pt-2">
          {/* chrome */}
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              aria-label="Yopish"
              className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full text-ink2 active:bg-inset"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
            <span className="t-headline">So‘zlar</span>
            <span className="num t-secondary w-14 text-right text-ink2">
              {done} / {total}
            </span>
          </div>

          <div className="mt-2 flex gap-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <span key={i} className={cx('stepseg', done / total > i / 5 && 'stepseg-on')} />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between">
            <span className="t-caption flex items-center gap-1.5 text-ink3">
              <span className="h-1.5 w-1.5 rounded-full bg-good" /> sintetik ovoz · ko-KR
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  const { tracks, startAt } = buildWordPlaylist(s, word?.id)
                  player.open(tracks, startAt)
                }}
                aria-label="Kartalarni audio pleylistda tinglash"
                className="chip-grey tap gap-1"
              >
                <Headphones size={12} className="text-accent" /> Pleylist
              </button>
              <div className="flex gap-1 rounded-full bg-inset p-0.5">
              {(['latin', 'cyrillic'] as const).map((sc) => (
                <button
                  key={sc}
                  onClick={() => actions.setScript(sc)}
                  className={cx(
                    'rounded-full px-2.5 py-1 text-[11px] font-semibold',
                    s.script === sc ? 'bg-card text-ink shadow-sm' : 'text-ink2',
                  )}
                >
                  {sc === 'latin' ? 'Lotin' : 'Kirill'}
                </button>
              ))}
              </div>
            </div>
          </div>

          {finished ? (
            <div className="mt-16 text-center">
              <Ring value={100} size={96} stroke={7} tone="good">
                <span className="text-[15px] font-bold text-good">100%</span>
              </Ring>
              <h2 className="t-title mt-6">Sessiya tugadi</h2>
              <p className="t-body mt-1 text-ink2">
                {total} karta · {grades.good} yodlandi · {grades.hard} qiyin
              </p>
              <button
                onClick={onBack}
                className="btn-primary tap mx-auto mt-8 w-[240px]"
              >
                Bugunga qaytish
              </button>
            </div>
          ) : (
            <>
              <div className="mt-5 flex flex-1 items-center justify-center pb-2">
                <motion.div
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.55}
                  onDragStart={() => (dragged.current = true)}
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 90) grade('good')
                    else if (info.offset.x < -90) grade('again')
                    else window.setTimeout(() => (dragged.current = false), 60)
                  }}
                  onClick={() => {
                    if (!dragged.current) setFlipped((f) => !f)
                  }}
                  className="relative h-[392px] w-full cursor-pointer"
                  style={{ perspective: 1200 }}
                >
                  <motion.div
                    className="relative h-full w-full"
                    style={{ transformStyle: 'preserve-3d' }}
                    animate={{ rotateY: flipped ? 180 : 0 }}
                    transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                  >
                    {/* front */}
                    <div
                      className="card absolute inset-0 flex flex-col items-center justify-center px-6"
                      style={{ backfaceVisibility: 'hidden' }}
                    >
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={word.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.18 }}
                          className="flex flex-col items-center"
                        >
                          <span className="text-[44px] font-bold leading-[52px] tracking-[-0.04em]" lang="ko">
                            {word.ko}
                          </span>
                          <span className="t-secondary mt-2 text-ink3">
                            {word.ro} · {word.pos}
                          </span>
                          <button
                            aria-label="Talaffuz"
                            onClick={(e) => {
                              e.stopPropagation()
                              speak(word.ko)
                            }}
                            className="tap mt-7 grid h-[52px] w-[52px] place-items-center rounded-full bg-inset active:bg-[#E7E7EC]"
                          >
                            <Volume2 size={21} className="text-accent" strokeWidth={2.1} />
                          </button>
                          <span className="t-caption mt-4 text-ink3">bosing — ma’noni ko‘rish</span>
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    {/* back */}
                    <div
                      className="card absolute inset-0 flex flex-col justify-center px-6"
                      style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                    >
                      <span className="t-micro text-accent">MA’NOSI</span>
                      <p className="mt-2 text-[26px] font-bold leading-[32px] tracking-[-0.02em]">
                        {uzText(word.uz)}
                      </p>
                      <p className="t-secondary mt-2 text-ink2">{uzText(word.mnemonic)}</p>
                      <div className="hairline my-5" />
                      <div className="flex items-start gap-2">
                        <span className="flex-1" lang="ko">
                          <span className="t-body block">{word.ko_ex}</span>
                          <span className="t-secondary mt-1 block text-ink2">{uzText(word.uz_ex)}</span>
                        </span>
                        <button
                          aria-label="Gapni eshitish"
                          onClick={(e) => {
                            e.stopPropagation()
                            speak(word.ko_ex)
                          }}
                          className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset"
                        >
                          <Volume2 size={16} className="text-accent" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button
                  onClick={() => setVideoOpen(true)}
                  className="chip-grey tap"
                  disabled={!video}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-bad" />
                  {UNIT_LABEL[word.unit]} · video
                </button>
                <span className="t-caption text-ink3">{word.level === 3 ? 'qiyin so‘z' : word.level === 2 ? 'o‘rta' : 'oson'}</span>
              </div>

              <div className="mt-4 flex gap-3">
                <button onClick={() => grade('hard')} className="btn-quiet flex-1 text-warn">
                  Qiyin
                </button>
                <button onClick={decideGood} className="btn-good flex-1">
                  Yodladim
                </button>
              </div>
              <p className="t-caption mt-3 text-center text-ink3">
                Chang suring yoki bosing — chap: qiyin · o‘ng: yodladim
              </p>
            </>
          )}
        </div>
      </div>

      <Toast text={toast} show={Boolean(toast)} />

      <VideoSheet
        video={videoOpen ? (video ?? null) : null}
        onClose={() => setVideoOpen(false)}
        level={video?.unit.startsWith('c1') ? '초급1' : '초급2 → 중급1'}
      />
    </>
  )
}
