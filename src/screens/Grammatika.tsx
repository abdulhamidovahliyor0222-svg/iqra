import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Segmented, cx } from '../components/ui'
import { HintPill, HintRevealButton, useHintReveal } from '../components/Hint'
import { FeedbackBanner, LessonComplete, LessonTopBar } from '../components/Lesson'
import { actions, useApp } from '../lib/store'
import { speak } from '../lib/speech'
import { toCyrillic } from '../lib/translit'
import { GRAMMAR, WRITING } from '../data/grammar'
import type { GrammarDrill, WritingDrill } from '../data/types'
import { newAttempt, seededShuffle, seedFor, shuffleTiles } from '../lib/shuffle'

type Item = { kind: 'tile'; drill: GrammarDrill } | { kind: 'write'; drill: WritingDrill }

const TILE_COUNT = 8
const WRITE_COUNT = 3

/** A fresh session per visit: 8 random particle drills + 3 random writing drills, tiles shuffled. */
function buildSession(attempt: number): Item[] {
  return [
    ...seededShuffle(GRAMMAR, seedFor('grammar-session', attempt))
      .slice(0, Math.min(TILE_COUNT, GRAMMAR.length))
      .map((d) => ({ kind: 'tile' as const, drill: d })),
    ...seededShuffle(WRITING, seedFor('writing-session', attempt))
      .slice(0, Math.min(WRITE_COUNT, WRITING.length))
      .map((d) => ({ kind: 'write' as const, drill: d })),
  ]
}

const norm = (t: string) => t.replace(/[\s.,!?~]/g, '').replace(/[’']/g, '').toLowerCase()

const TAG_LABEL: Record<string, string> = {
  loc_action: 'harakat joyi · -에서',
  loc_static: 'turgan joy · -에',
  direction: 'manzil · -에',
  object: 'tushum · -을/를',
  topic: 'mavzu · -은/는',
  subject: 'ega · -이/가',
  dative: 'kimga · -에게/한테',
  honorific_dative: 'hurmat · -께',
  honorific_subject: 'hurmat ega · -께서',
  reason: 'sabab · -아서/어서',
  sequence: 'ketma-ketlik · -고',
  means: 'vosita · -(으)로',
  time: 'vaqt · -에',
  range_start: 'boshlanish · -부터',
  copula: 'inkor · 이/가 아니에요',
}

export function Grammatika({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const s = useApp()
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [solved, setSolved] = useState(false)
  const [ruleShown, setRuleShown] = useState(false)
  const [inputs, setInputs] = useState<string[]>(['', ''])
  const [checked, setChecked] = useState<null | boolean>(null)
  const [stats, setStats] = useState({ correct: 0, wrong: 0 })
  const [finished, setFinished] = useState(false)
  const [xpTotal, setXpTotal] = useState(0)
  const [feedback, setFeedback] = useState<null | { ok: boolean; title: string; detail: string; answer?: string; xp: number }>(null)
  // The tiles are authored with the answer wherever it fell; shuffle them once per session so the
  // correct tile is not always first (and never moves under the finger after a tap).
  const [attempt] = useState(newAttempt)
  const session = useMemo(() => buildSession(attempt), [attempt])
  const hint = useHintReveal()
  const tileCount = Math.min(TILE_COUNT, GRAMMAR.length)
  const writeCount = Math.min(WRITE_COUNT, WRITING.length)
  const writePreview = session.find((it) => it.kind === 'write')

  const item = session[Math.min(idx, session.length - 1)]
  const total = session.length
  const done = Math.min(idx, total)
  const uz = (t: string) => (s.script === 'cyrillic' ? toCyrillic(t) : t)

  const next = () => {
    setFeedback(null)
    setIdx((i) => i + 1)
    setPicked([])
    setSolved(false)
    setRuleShown(false)
    setInputs(['', ''])
    setChecked(null)
    if (idx + 1 >= total) {
      setFinished(true)
      actions.completeStep('grammatika', 45)
    }
  }

  const tapTile = (tile: string) => {
    if (item.kind !== 'tile' || solved) return
    const d = item.drill
    if (tile === d.answer) {
      setSolved(true)
      setStats((x) => ({ ...x, correct: x.correct + 1 }))
      actions.record({ b: 0.1, correct: true, source: 'drill', skill: 'grammatika' })
      actions.award({ xp: 10, correct: 1 })
      setXpTotal((n) => n + 10)
      setFeedback({
        ok: true,
        title: 'To‘g‘ri!',
        detail: d.rule_uz,
        answer: `${d.pre} ${d.answer} ${d.post}`,
        xp: 10,
      })
      speak(`${d.pre}${d.answer}${d.post}`.replace(/\?/g, ''))
    } else {
      setPicked((p) => (p.includes(tile) ? p : [...p, tile]))
      setRuleShown(true)
      setStats((x) => ({ ...x, wrong: x.wrong + 1 }))
      actions.record({ b: 0.1, correct: false, source: 'drill', skill: 'grammatika' })
      actions.award({ xp: 2 })
      setXpTotal((n) => n + 2)
      actions.addMistake({
        id: `g-${d.id}-${tile}`,
        kind: 'grammar',
        title_ko: `${d.pre} [ ? ] ${d.post}`,
        answer_ko: `${d.pre} ${d.answer} ${d.post}`,
        note_uz: d.rule_uz,
      })
    }
  }

  const checkWriting = () => {
    if (item.kind !== 'write' || checked !== null) return
    const d = item.drill
    const ok1 = d.blanks[0].some((a) => norm(a) === norm(inputs[0]))
    const ok2 = d.blanks[1].some((a) => norm(a) === norm(inputs[1]))
    const ok = ok1 && ok2
    setChecked(ok)
    setStats((x) => ({ ...x, correct: x.correct + (ok ? 1 : 0), wrong: x.wrong + (ok ? 0 : 1) }))
    actions.record({ b: 0.7, correct: ok, source: 'writing', skill: 'grammatika' })
    actions.award({ xp: ok ? 15 : 2, correct: ok ? 1 : 0 })
    setXpTotal((n) => n + (ok ? 15 : 2))
    setFeedback({
      ok,
      title: ok ? 'Ajoyib!' : 'Yana bir bor ko‘ramiz',
      detail: ok ? d.hint_uz : 'To‘g‘ri javob quyida.',
      answer: `${d.blanks[0][0]} · ${d.blanks[1][0]}`,
      xp: ok ? 15 : 2,
    })
    if (ok) actions.markWriting(d.id)
    else
      actions.addMistake({
        id: `w-${d.id}`,
        kind: 'grammar',
        title_ko: d.stem_ko,
        answer_ko: `${d.blanks[0][0]} / ${d.blanks[1][0]}`,
        note_uz: d.hint_uz,
      })
  }

  if (finished) {
    return (
      <LessonComplete
        correct={stats.correct}
        total={total}
        xp={xpTotal}
        title="Grammatika tugadi!"
        note={`${stats.correct} to‘g‘ri · ${stats.wrong} xato daftariga tushdi`}
        onDone={onDone}
      />
    )
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-40 pt-2">
        <LessonTopBar
          onClose={onBack}
          done={done}
          total={total}
          title="GRAMMATIKA · QO‘SHIMCHA VA YOZMA"
          right={
            <span className="flex shrink-0 items-center gap-2">
              <HintPill compact />
              <span className="num t-caption font-semibold text-ink3">
                {done}/{total}
              </span>
            </span>
          }
        />

        <div className="mt-5">
          <p className="t-micro text-ink3">GRAMMATIKA · QO‘SHIMCHA</p>
          <h2 className="mt-1 text-[26px] font-extrabold leading-[31px] tracking-[-0.03em]">
            {item.kind === 'tile' ? 'Bo‘sh joyni to‘ldiring' : 'O‘zingiz yozing'}
          </h2>
        </div>

        <div className="mt-5">
          <Segmented
            size="sm"
            id="gramtab"
            items={[
              { key: 'tile', label: `${tileCount} qo‘shimcha` },
              { key: 'write', label: `${writeCount} yozma` },
            ]}
            value={item.kind}
            onChange={(v) => {
              const target = v === 'tile' ? 0 : tileCount
              setIdx(target)
              setPicked([])
              setSolved(false)
              setRuleShown(false)
              setInputs(['', ''])
              setChecked(null)
            }}
          />
        </div>

        <AnimatePresence mode="wait">
          {item.kind === 'tile' ? (
            <motion.section
              key={`tile-${item.drill.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="card mt-5 p-5"
            >
              <span className="chip-blue">{TAG_LABEL[item.drill.tag]}</span>

              <div className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-3 text-[23px] font-semibold leading-[34px] tracking-[-0.02em]" lang="ko">
                <span>{item.drill.pre}</span>
                <motion.span
                  animate={solved ? { scale: [1, 1.06, 1] } : {}}
                  transition={{ duration: 0.22 }}
                  className={cx(
                    'grid h-[40px] min-w-[64px] place-items-center rounded-[11px] border px-2 text-[20px]',
                    solved ? 'border-accent bg-accentSoft text-accent' : 'border-accent bg-card text-accent',
                  )}
                >
                  {solved ? item.drill.answer : '?'}
                </motion.span>
                <span>{item.drill.post}</span>
              </div>

              {solved || hint.isVisible(item.drill.id) ? (
                <motion.p
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  data-testid="grammar-hint-uz"
                  className="t-secondary mt-3 text-ink2"
                >
                  {uz(item.drill.gloss_uz)}
                </motion.p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <HintRevealButton
                    paid={hint.isPaid(item.drill.id)}
                    visible={false}
                    onClick={() => hint.toggle(item.drill.id)}
                    testId="grammar-hint-button"
                  />
                  <span className="t-caption text-ink3">gapning o‘zbekcha tarjimasi</span>
                </div>
              )}
              <div className="hairline my-4" />

              <div className="grid grid-cols-3 gap-2">
                {shuffleTiles(item.drill.tiles, attempt, item.drill.id).map((tile) => {
                  const wrong = picked.includes(tile)
                  return (
                    <motion.button
                      key={tile}
                      onClick={() => tapTile(tile)}
                      animate={wrong && ruleShown ? { x: [0, -4, 4, 0] } : {}}
                      transition={{ duration: 0.24 }}
                      className={cx(
                        'tap flex h-[54px] items-center justify-center rounded-[14px] text-[19px] font-semibold',
                        wrong
                          ? 'bg-badSoft text-bad'
                          : solved && tile === item.drill.answer
                            ? 'bg-accentSoft text-accent'
                            : 'bg-inset text-ink',
                      )}
                      lang="ko"
                    >
                      {tile}
                    </motion.button>
                  )
                })}
              </div>

              <AnimatePresence>
                {ruleShown && !solved && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 flex gap-2 border-l-[3px] border-warn pl-3">
                      <p className="t-secondary text-warn">{uz(item.drill.rule_uz)}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {solved && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex items-center gap-2">
                  <span className="chip-good">to‘g‘ri</span>
                  <button
                    onClick={() => speak(`${item.drill.pre} ${item.drill.answer} ${item.drill.post}`)}
                    className="chip-grey tap"
                  >
                    <Volume2 size={13} /> eshitish
                  </button>
                </motion.div>
              )}
            </motion.section>
          ) : (
            <motion.section
              key={`write-${item.drill.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="card mt-5 p-5"
            >
              <span className="t-micro text-ink3">주관식 · 2 BO‘SH JOY</span>
              <p className="t-body mt-3 whitespace-pre-line" lang="ko">
                {item.drill.stem_ko}
              </p>
              {checked !== null || hint.isVisible(item.drill.id) ? (
                <motion.p
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  data-testid="grammar-hint-uz"
                  className="t-secondary mt-2 text-ink2"
                >
                  {uz(item.drill.stem_uz)}
                </motion.p>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <HintRevealButton
                    paid={hint.isPaid(item.drill.id)}
                    visible={false}
                    onClick={() => hint.toggle(item.drill.id)}
                    testId="grammar-hint-button"
                  />
                  <span className="t-caption text-ink3">gapning o‘zbekcha tarjimasi</span>
                </div>
              )}

              <div className="mt-4 space-y-2">
                {[0, 1].map((i) => (
                  <input
                    key={i}
                    value={inputs[i]}
                    onChange={(e) => {
                      const v = [...inputs]
                      v[i] = e.target.value
                      setInputs(v)
                    }}
                    disabled={checked !== null}
                    lang="ko"
                    placeholder={`${i + 1}-bo‘sh joy…`}
                    className={cx(
                      't-body h-[50px] w-full rounded-[14px] border bg-inset px-4 outline-none placeholder:text-ink3',
                      checked === null
                        ? 'border-transparent focus:border-accent focus:bg-card'
                        : checked
                          ? 'border-good bg-goodSoft'
                          : 'border-bad bg-badSoft',
                    )}
                  />
                ))}
              </div>

              {checked === false && (
                <p className="t-secondary mt-3 text-bad">
                  To‘g‘ri javob: <span lang="ko">{item.drill.blanks[0][0]}</span> ·{' '}
                  <span lang="ko">{item.drill.blanks[1][0]}</span>
                </p>
              )}
              {checked === true && (
                <p className="t-secondary mt-3 text-good">To‘g‘ri! «{item.drill.hint_uz}»</p>
              )}
              {checked === null && hint.isVisible(item.drill.id) && (
                <p className="t-caption mt-3 text-ink3">{uz(item.drill.hint_uz)}</p>
              )}
            </motion.section>
          )}
        </AnimatePresence>

        {item.kind === 'tile' ? (
          <div className="card mt-4 p-4">
            <div className="flex items-center justify-between">
              <span className="t-micro text-ink3">주관식 · 2 BO‘SH JOY</span>
              <button
                onClick={() => {
                  setIdx(8)
                  setPicked([])
                  setSolved(false)
                  setRuleShown(false)
                  setInputs(['', ''])
                  setChecked(null)
                }}
                className="btn-ghost px-0"
              >
                Yozishga o‘tish →
              </button>
            </div>
            <p className="t-secondary mt-2 whitespace-pre-line text-ink2" lang="ko">
              {writePreview && writePreview.kind === 'write' ? writePreview.drill.stem_ko : WRITING[0]?.stem_ko}
            </p>
          </div>
        ) : (
          <p className="t-secondary mt-4 text-ink2">Javobni yozing — ilova imlo farqini kechiradi.</p>
        )}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
        <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
          {item.kind === 'tile' ? (
            <button
              onClick={next}
              disabled={!solved}
              className="btn-primary tap"
            >
              Keyingi mashq
            </button>
          ) : checked === null ? (
            <button onClick={checkWriting} className="btn-primary tap" disabled={!inputs[0] || !inputs[1]}>
              Tekshirish
            </button>
          ) : (
            <button onClick={next} className="btn-primary tap">
              Keyingi
            </button>
          )}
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
              <span className="t-body mt-0.5 block font-semibold text-ink">{feedback.answer}</span>
            </span>
          ) : null
        }
        onNext={next}
      />
    </div>
  )
}
