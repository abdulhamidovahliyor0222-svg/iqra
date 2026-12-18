import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { cx } from '../components/ui'
import { HintPill, HintRevealButton, useHintReveal } from '../components/Hint'
import { actions, useApp } from '../lib/store'
import { toCyrillic } from '../lib/translit'
import { TRAPS } from '../data/culture'
import type { TrapCard } from '../data/types'
import { newAttempt, seededShuffle, seedFor } from '../lib/shuffle'
import { WrongOnlyDrill } from '../components/WrongOnlyDrill'
import { pick, useUiLang } from '../lib/i18n'

type QueueItem = { trap: TrapCard; inverted: boolean; key: string }

function buildQueue(): QueueItem[] {
  const seed = newAttempt()
  return seededShuffle(
    TRAPS.map((t) => ({ trap: t, inverted: false, key: t.id })),
    seedFor('trap-order', seed),
  )
}

export function Xatolar({ onBack }: { onBack: () => void }) {
  const s = useApp()
  const [tab, setTab] = useState<'notebook' | 'culture'>('notebook')
  const [smart, setSmart] = useState(false)
  useUiLang()
  const t = (uz: string, en: string) => pick(uz, en)
  const [queue, setQueue] = useState<QueueItem[]>(buildQueue)
  const [idx, setIdx] = useState(0)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const hint = useHintReveal()
  const [open, setOpen] = useState<string | null>(null)

  const uz = (t: string) => (s.script === 'cyrillic' ? toCyrillic(t) : t)
  const item = queue[Math.min(idx, queue.length - 1)]
  const done = Math.min(idx, queue.length)
  const stats = useMemo(() => {
    const right = Object.values(s.traps).reduce((a, b) => a + b.right, 0)
    const wrong = Object.values(s.traps).reduce((a, b) => a + b.wrong, 0)
    return { right, wrong }
  }, [s.traps])

  const answerTrap = (said: boolean) => {
    if (!item || answer !== null) return
    const truth = item.inverted ? item.trap.inverted_is_true : item.trap.is_true
    const ok = said === truth
    setAnswer(ok)
    actions.addTrapResult(item.trap.id, ok)
    actions.record({ b: 0.3, correct: ok, source: 'trap', skill: 'madaniyat' })
    if (!ok) {
      actions.addMistake({
        id: `t-${item.trap.id}-${item.inverted ? 'inv' : 'std'}`,
        kind: 'culture',
        title_ko: item.inverted ? item.trap.inverted_ko : item.trap.claim_ko,
        answer_ko: item.trap.pivot_ko,
        note_uz: item.trap.rule_uz,
      })
    }
    if (ok) window.setTimeout(() => advance(ok), 650)
  }

  const advance = (wasRight: boolean) => {
    const nextQueue = [...queue]
    if (!wasRight && item) {
      // a fallen trap re-queues inverted three cards later
      const insertAt = Math.min(nextQueue.length, idx + 4)
      nextQueue.splice(insertAt, 0, {
        trap: item.trap,
        inverted: !item.inverted,
        key: `${item.trap.id}-${item.inverted ? 'i2' : 'i1'}`,
      })
      setQueue(nextQueue)
    }
    setAnswer(null)
    setIdx((i) => i + 1)
  }

  if (smart) return <WrongOnlyDrill onExit={() => setSmart(false)} />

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
          <div className="flex flex-1" />
          <HintPill compact testId="xatolar-hint-pill" />
          <span className="t-caption text-ink3">
            {s.mistakes.length} xato · {TRAPS.length} tuzoq
          </span>
        </div>

        <h2 className="t-display mt-3">Xatolar</h2>
        <p className="t-secondary mt-1 text-ink2">Mashq va sinovdagi xatolar shu yerga tushadi</p>

        <div className="mt-5 flex gap-1 rounded-full bg-inset p-1 text-[13px]">
          {(
            [
              ['notebook', `Daftar ${s.mistakes.length ? `· ${s.mistakes.length}` : ''}`],
              ['culture', `Madaniyat · ${TRAPS.length}`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={cx(
                'relative flex-1 rounded-full py-2 font-semibold',
                tab === key ? 'bg-card text-ink shadow-sm' : 'text-ink2',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'notebook' ? (
          <div className="mt-5">
            {s.mistakes.length > 0 && (
              <button
                type="button"
                onClick={() => setSmart(true)}
                data-testid="wrong-only-start"
                className="tap mb-3 flex w-full items-center gap-3 rounded-[18px] border border-accent/40 bg-accentSoft p-3.5 text-left"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-secondary block font-bold text-ink">{t('Faqat xatolarni takrorlash', 'Wrong-only smart review')}</span>
                  <span className="t-caption block text-ink2">
                    {s.mistakes.length} {t('xato', 'mistakes')} · {t('Xato qilingan savol qayta navbatga qo‘shiladi', 'A missed item is re-queued until you get it right')}
                  </span>
                </span>
                <span className="chip-blue num shrink-0">+5 XP</span>
              </button>
            )}
            {s.mistakes.length === 0 ? (
              <div className="card px-5 py-10 text-center">
                <p className="t-headline">Daftar bo‘sh</p>
                <p className="t-secondary mx-auto mt-1 max-w-[280px] text-ink2">
                  Grammatika yoki Sinovda xato qilsangiz, savol shu yerga avtomatik yoziladi.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {s.mistakes.map((m) => (
                  <div key={m.id} className="card p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className={cx(
                          'mt-1 h-2 w-2 shrink-0 rounded-full',
                          m.kind === 'culture' ? 'bg-warn' : m.kind === 'grammar' ? 'bg-bad' : 'bg-accent',
                        )}
                      />
                      <button onClick={() => setOpen(open === m.id ? null : m.id)} className="min-w-0 flex-1 text-left">
                        <p className="t-headline balance" lang="ko">
                          {m.title_ko}
                        </p>
                        <p className="t-secondary mt-1 text-ink2">
                          To‘g‘ri: <span lang="ko">{m.answer_ko}</span>
                        </p>
                        <AnimatePresence>
                          {open === m.id && (
                            <motion.p
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="t-secondary overflow-hidden text-ink2"
                            >
                              <span className="mt-1 block">{uz(m.note_uz)}</span>
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </button>
                      <div className="flex flex-col items-end gap-2">
                        {m.count > 1 && <span className="chip-bad num">{m.count}×</span>}
                        <button onClick={() => actions.resolveMistake(m.id)} className="btn-ghost px-1 text-good">
                          o‘rgandim
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5">
            {done >= queue.length ? (
              <div className="card px-5 py-10 text-center">
                <p className="t-headline">Barcha tuzoq ko‘rildi</p>
                <p className="t-secondary mt-1 text-ink2">
                  {stats.right} to‘g‘ri · {stats.wrong} tuzoqqa tushdingiz
                </p>
                <button
                  onClick={() => {
                    setQueue(buildQueue())
                    setIdx(0)
                    setAnswer(null)
                  }}
                  className="btn-quiet tap mx-auto mt-5"
                >
                  Qaytadan
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="num t-caption text-ink3">
                    {done + 1} / {queue.length}
                  </span>
                  {(() => {
                    const trapKey = `xatolar:${item.trap.id}:${item.inverted ? 'inv' : 'std'}`
                    const showUz = hint.isVisible(trapKey)
                    return (
                      <HintRevealButton
                        paid={hint.isPaid(trapKey)}
                        visible={showUz}
                        onClick={() => hint.toggle(trapKey)}
                        testId="xatolar-hint-button"
                      />
                    )
                  })()}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={item.key + String(done)}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="card mt-3 p-5"
                  >
                    <span className="chip-grey">{item.inverted ? 'teskari savol' : item.trap.topic}</span>
                    <p className="mt-4 text-[21px] font-semibold leading-[32px] tracking-[-0.02em]" lang="ko">
                      {item.inverted ? item.trap.inverted_ko : item.trap.claim_ko}
                    </p>
                    {hint.isVisible(`xatolar:${item.trap.id}:${item.inverted ? 'inv' : 'std'}`) && (
                      <motion.p
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        data-testid="xatolar-hint-uz"
                        className="t-secondary mt-2 text-ink2"
                      >
                        {uz(item.inverted ? item.trap.inverted_uz : item.trap.claim_uz)}
                      </motion.p>
                    )}

                    <div className="mt-6 grid grid-cols-2 gap-3">
                      <button
                        onClick={() => answerTrap(true)}
                        className={cx(
                          'tap h-[54px] rounded-[14px] border text-[16px] font-semibold',
                          answer !== null && (item.inverted ? item.trap.inverted_is_true : item.trap.is_true)
                            ? 'border-good bg-goodSoft text-good'
                            : 'border-hairline bg-card text-ink',
                        )}
                      >
                        To‘g‘ri
                      </button>
                      <button
                        onClick={() => answerTrap(false)}
                        className={cx(
                          'tap h-[54px] rounded-[14px] border text-[16px] font-semibold',
                          answer !== null && !(item.inverted ? item.trap.inverted_is_true : item.trap.is_true)
                            ? 'border-warn bg-warn/12 text-warn'
                            : 'border-hairline bg-card text-ink',
                        )}
                      >
                        Tuzoq
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <AnimatePresence>
                  {answer !== null && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="card-inset mt-4 p-5">
                        <div className="flex items-center gap-2">
                          <span className={answer ? 'chip-good' : 'chip-warn'}>
                            {answer ? 'to‘g‘ri' : 'tuzoq — buni yodda tuting'}
                          </span>
                          <span className="t-caption text-ink3">
                            kalit so‘z: <span lang="ko">{item.trap.pivot_ko}</span>
                          </span>
                        </div>
                        <p className="t-secondary mt-3 text-ink">{uz(item.trap.rule_uz)}</p>
                        <p className="t-secondary mt-2 text-ink2">{uz(item.trap.contrast_uz)}</p>
                        {!answer && (
                          <button onClick={() => advance(false)} className="btn-primary tap mt-4">
                            Keyingi
                          </button>
                        )}
                        {answer && <p className="t-caption mt-3 text-ink3">keyingi karta…</p>}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
