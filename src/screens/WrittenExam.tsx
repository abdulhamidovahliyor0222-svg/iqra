import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock3, LayoutGrid } from 'lucide-react'
import { Header, Segmented, Sheet, cx } from '../components/ui'
import { SPRING_PRESS } from '../lib/spring'
import { HintPill } from '../components/Hint'
import { actions, useApp } from '../lib/store'
import { EXAM_SETS, setOf, totalOf } from '../data/examSets'
import type { ExamItem, ExamSection } from '../data/types'
import { clock, shortDate } from '../lib/format'
import type { StepRoute } from '../lib/plans'
import { newAttempt, seededShuffle, seedFor, shuffleFor, type ShuffledMcq } from '../lib/shuffle'

/** The displayed options of every MC item for this attempt: display index → authored index. */
type View = Map<string, ShuffledMcq>

function viewOf(items: ExamItem[], attempt: number): View {
  const view: View = new Map()
  for (const item of items) {
    if (item.options && item.options.length > 1) view.set(item.id, shuffleFor(item.options, item.answer ?? 0, attempt, item.id))
  }
  return view
}

const optionsOf = (item: ExamItem, view: View): string[] => view.get(item.id)?.options ?? item.options ?? []
const keyOf = (item: ExamItem, view: View): number => view.get(item.id)?.answer ?? item.answer ?? 0

const LIMIT = 70 * 60

const norm = (t: string) => t.replace(/[\s.,!?~]/g, '').replace(/[’']/g, '').toLowerCase()

const SKILL: Record<ExamSection, 'soz' | 'grammatika' | 'oqish' | 'madaniyat'> = {
  어휘: 'soz',
  문법: 'grammatika',
  읽기: 'oqish',
  듣기: 'oqish',
  한국사회: 'oqish',
  한국문화: 'madaniyat',
  '법·제도': 'madaniyat',
  쓰기: 'grammatika',
}

type Answers = Record<string, number | string[]>

function isRight(item: ExamItem, given: number | string[] | undefined, view: View) {
  if (item.options) return given === keyOf(item, view)
  const arr = (given as string[] | undefined) ?? []
  return (item.blanks ?? []).every((variants, i) => variants.some((v) => norm(v) === norm(arr[i] ?? '')))
}

function gradeAll(items: ExamItem[], answers: Answers, view: View) {
  const rows = items.map((item) => ({ item, ok: isRight(item, answers[item.id], view) }))
  const score = rows.reduce((s, r) => s + (r.ok ? r.item.points : 0), 0)
  return { rows, score }
}

/** Where to review each section, for the weak-section list on the OMR result. */
const REVIEW_ROUTE: Record<string, { route: StepRoute; label: string }> = {
  어휘: { route: 'sozlar', label: 'Mashq → So‘zlar' },
  문법: { route: 'grammatika', label: 'Mashq → Grammatika' },
  읽기: { route: 'oqish', label: 'Mashq → O‘qish' },
  한국사회: { route: 'xatolar', label: 'Mashq → Xatolar' },
  한국문화: { route: 'xatolar', label: 'Mashq → Xatolar' },
  '법·제도': { route: 'xatolar', label: 'Mashq → Xatolar' },
  쓰기: { route: 'grammatika', label: 'Mashq → Grammatika' },
}

export function WrittenExam({
  setId,
  onSetId,
  onDone,
  onGoOral,
  onReview,
}: {
  setId: 'set1' | 'set2'
  onSetId: (id: 'set1' | 'set2') => void
  onDone: () => void
  onGoOral: (pair: 'set1' | 'set2') => void
  onReview?: (route: StepRoute) => void
}) {
  const s = useApp()
  const set = setOf(setId)
  const items = set.items
  const TOTAL = totalOf(set)
  const [phase, setPhase] = useState<'intro' | 'run' | 'result'>('intro')
  const [mode, setMode] = useState<'cbt' | 'pbt'>('cbt')
  const [answers, setAnswers] = useState<Answers>({})
  const [cur, setCur] = useState(0)
  const [left, setLeft] = useState(LIMIT)
  const [navOpen, setNavOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [result, setResult] = useState<{ score: number; okCount: number } | null>(null)
  // One permutation per sitting: re-rendering never moves a tapped option, and a retake reshuffles.
  const [attempt, setAttempt] = useState(newAttempt)
  const view = useMemo(() => viewOf(items, attempt), [items, attempt])
  // The question order is freshly shuffled per sitting too, so a retake is never the same sequence.
  const round = useMemo(() => seededShuffle(items, seedFor('exam-order', attempt)), [items, attempt])
  const submittedRef = useRef(false)

  useEffect(() => {
    if (phase !== 'run') return
    const t = window.setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000)
    return () => window.clearInterval(t)
  }, [phase])

  useEffect(() => {
    if (phase === 'run' && left === 0) submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase])

  const item = round[Math.min(cur, round.length - 1)]
  const answeredCount = useMemo(
    () =>
      items.filter((i) =>
        i.options ? answers[i.id] !== undefined : (answers[i.id] as string[])?.some(Boolean),
      ).length,
    [answers, items],
  )

  const setAnswer = (v: number | string[]) => setAnswers((a) => ({ ...a, [item.id]: v }))

  const submit = () => {
    if (submittedRef.current) return
    submittedRef.current = true
    const { rows, score } = gradeAll(items, answers, view)
    const okCount = rows.filter((r) => r.ok).length
    rows.forEach(({ item: it, ok }) => {
      actions.record({ b: it.b, correct: ok, source: 'exam', skill: SKILL[it.section], section: it.section })
      if (!ok)
        actions.addMistake({
          id: `x-${it.id}`,
          kind: it.section === '한국문화' || it.section === '법·제도' ? 'culture' : 'exam',
          title_ko: it.stem_ko,
          answer_ko: it.options ? (optionsOf(it, view)[keyOf(it, view)] ?? '') : (it.blanks?.[0][0] ?? ''),
          note_uz: it.explain_uz,
        })
    })
    actions.addExam({ score: Math.round(score * 10) / 10, correct: okCount, total: items.length, mode, setId })
    actions.completeStep('sinov', 45)
    actions.awardHintsForScore(Math.round((score / TOTAL) * 100), 'KIIP yozma sinov')
    setResult({ score, okCount })
    setConfirmOpen(false)
    setPhase('result')
  }

  const last = [...s.exams].reverse().find((e) => (e.setId ?? 'set1') === setId)
  const oralThis = [...s.orals].reverse().find((o) => o.pair === setId) ?? null

  // ── intro ───────────────────────────────────────────────────────────────
  if (phase === 'intro') {
    return (
      <div>
        <Segmented
          items={EXAM_SETS.map((x) => ({ key: x.id, label: x.label_uz }))}
          value={setId}
          onChange={(id) => onSetId(id)}
          id="written-set"
          size="sm"
        />

        <section className="hero mt-4 p-5">
          <p className="t-micro text-accent">RASMIY FORMATGA MOSLANGAN</p>
          <h2 className="mt-2 text-[26px] font-extrabold leading-[31px] tracking-[-0.03em]" lang="ko">
            {set.label_ko}
          </h2>
          <p className="t-body mt-1 text-ink2">{set.blurb_uz}</p>
          <p className="num t-caption mt-1 text-ink3">
            {set.no}-variant · {set.stage}-bosqich
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              [String(items.length), 'savol'],
              [String(TOTAL), 'ball'],
              ['70', 'daqiqa'],
            ].map(([n, l]) => (
              <div key={l} className="rounded-[14px] bg-card/70 py-2.5">
                <div className="num text-[19px] font-bold leading-none">{n}</div>
                <div className="t-caption mt-1 text-ink3">{l}</div>
              </div>
            ))}
          </div>
          <button
            onClick={() => {
              setAttempt(newAttempt())
              submittedRef.current = false
              setAnswers({})
              setCur(0)
              setPhase('run')
              setLeft(LIMIT)
            }}
            className="btn-primary tap mt-4"
          >
            Sinovni boshlash
          </button>
        </section>

        <div className="mt-7">
          <p className="t-micro text-ink3">REJIM</p>
          <div className="mt-3 flex gap-1 rounded-full bg-inset p-1">
            {(
              [
                ['cbt', 'CBT · kompyuter'],
                ['pbt', 'PBT · qog‘oz'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={cx(
                  'flex-1 rounded-full py-2 text-[13px] font-semibold',
                  mode === k ? 'bg-card text-ink shadow-sm' : 'text-ink2',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="t-secondary mt-3 text-ink2">
            {mode === 'cbt'
              ? 'CBT: savol raqamlari paneli, taymer doim ko‘rinadi, javobni istalgan payt o‘zgartirish mumkin.'
              : 'PBT: qog‘oz kabi varaq, taymer yashirin, javoblar oxirida bir marta tekshiriladi.'}
          </p>
        </div>

        <div className="card mt-6 p-4">
          <p className="t-secondary text-ink2">Tarkib: {set.composition_uz}.</p>
          {last ? (
            <p className="t-secondary mt-2 text-ink2">
              Oxirgi yozma: <span className="num font-semibold text-ink">{last.score}/75</span> ·{' '}
              {last.correct}/{last.total} to‘g‘ri · {shortDate(last.at)}
            </p>
          ) : (
            <p className="t-secondary mt-2 text-ink3">Bu variant hali topshirilmagan.</p>
          )}
        </div>

        <div className="card mt-4 p-4">
          <div className="flex items-baseline justify-between">
            <p className="t-micro text-ink3">100 BALLIK IMTHON</p>
            <span
              className={cx(
                'num chip',
                last && oralThis ? 'chip-blue' : 'chip-grey',
              )}
            >
              {last && oralThis ? `${Math.round((last.score + oralThis.total) * 10) / 10} / 100` : 'to‘liq emas'}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Yozma · 75</span>
              <span className={cx('num t-body font-semibold', last ? '' : 'text-ink3')}>
                {last ? `${last.score} / 75` : '— / 75'}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Og‘zaki · 25</span>
              <span className={cx('num t-body font-semibold', oralThis ? '' : 'text-ink3')}>
                {oralThis ? `${oralThis.total} / 25` : '— / 25'}
              </span>
            </div>
          </div>
          <p className="t-caption mt-3 text-ink3">
            {last && oralThis
              ? `Jami: ${Math.round((last.score + oralThis.total) * 10) / 10}/100 — ikki qism birga baholanadi.`
              : last
                ? 'Og‘zaki suhbat (25 ball) qo‘shilsa, 100 ballik yakuniy natija chiqadi.'
                : 'Yozma (75) + og‘zaki (25) = 100 ball.'}
          </p>
        </div>
      </div>
    )
  }

  // ── result ──────────────────────────────────────────────────────────────
  if (phase === 'result' && result) {
    const bySection = items.reduce<Record<string, { got: number; total: number }>>((acc, it) => {
      const ok = isRight(it, answers[it.id], view)
      acc[it.section] = acc[it.section] ?? { got: 0, total: 0 }
      acc[it.section].total += it.points
      if (ok) acc[it.section].got += it.points
      return acc
    }, {})
    const pctScore = Math.round((result.score / TOTAL) * 100)
    const weak = Object.entries(bySection)
      .map(([sec, v]) => ({
        sec,
        ...v,
        pct: v.total ? Math.round((v.got / v.total) * 100) : 0,
        missed: items.filter((it) => it.section === sec && !isRight(it, answers[it.id], view)).length,
      }))
      .filter((x) => x.pct < 60)
      .sort((a, b) => a.pct - b.pct)
    const oralForThisSet = [...s.orals].reverse().find((o) => o.pair === setId)
    const total100 = oralForThisSet ? Math.round((result.score + oralForThisSet.total) * 10) / 10 : null

    return (
      <div>
        <Header
          title="Sinov natijasi"
          sub={`${result.okCount}/${items.length} to‘g‘ri · xatolar daftariga yozildi`}
        />
        <div className="hero mt-5 p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="num text-[56px] font-extrabold leading-none tracking-[-0.04em]">
                {Math.round(result.score * 10) / 10}
              </p>
              <p className="t-secondary mt-1 text-ink2">/ 75 ball · yozma qism</p>
            </div>
            <span className="chip-blue num">{pctScore}%</span>
          </div>
          <div className="bar mt-5">
            <i style={{ width: `${pctScore}%` }} />
          </div>
          <p className="t-caption mt-2 text-ink3" lang="ko">
            {set.label_uz} · {shortDate(Date.now())}
          </p>
        </div>

        <div className="mt-6">
          <p className="t-micro text-ink3">BO‘LIMLAR</p>
          <div className="card mt-3 overflow-hidden">
            {Object.entries(bySection).map(([sec, v], i) => (
              <div key={sec} className={cx('row', i > 0 && 'border-t border-hairline')}>
                <span className="t-body flex-1" lang="ko">
                  {sec}
                </span>
                <span className="num t-secondary text-ink2">
                  {Math.round(v.got * 10) / 10} / {v.total}
                </span>
                <div className="bar w-[64px]">
                  <i style={{ width: `${v.total ? (v.got / v.total) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6" data-testid="omr-sheet">
          <div className="flex items-baseline justify-between">
            <p className="t-micro text-ink3">OMR VARAQA · TEST KUNI</p>
            <span className="t-caption text-ink3">{items.length} savol</span>
          </div>
          <div className="card mt-2.5 p-3">
            <div className="grid grid-cols-4 gap-x-2 gap-y-[7px] sm:grid-cols-5">
              {round.map((it, i) => {
                const given = answers[it.id]
                const shown = it.options ? optionsOf(it, view) : null
                const key = it.options ? keyOf(it, view) : 0
                const chosen = shown && typeof given === 'number' ? given : null
                return (
                  <div key={it.id} className="flex items-center gap-1">
                    <span className="num w-[13px] shrink-0 text-[8.5px] text-ink3">{i + 1}</span>
                    {shown ? (
                      <span className="flex items-center gap-[3px]">
                        {shown.map((_, oi) => {
                          const isChosen = chosen === oi
                          const isKey = key === oi
                          return (
                            <span
                              key={oi}
                              className={cx(
                                'h-[7px] w-[7px] rounded-full border',
                                isChosen && isKey
                                  ? 'border-good bg-good'
                                  : isChosen
                                    ? 'border-bad bg-bad'
                                    : isKey
                                      ? 'border-good bg-goodSoft'
                                      : 'border-dot',
                              )}
                            />
                          )
                        })}
                      </span>
                    ) : (
                      <span className="t-caption text-[8px] font-semibold text-ink3" lang="ko">
                        쓰기
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-hairline pt-2">
              <span className="t-caption flex items-center gap-1 text-ink3">
                <span className="h-[7px] w-[7px] rounded-full bg-good" /> to‘g‘ri
              </span>
              <span className="t-caption flex items-center gap-1 text-ink3">
                <span className="h-[7px] w-[7px] rounded-full bg-bad" /> xato belgilangan
              </span>
              <span className="t-caption flex items-center gap-1 text-ink3">
                <span className="h-[7px] w-[7px] rounded-full border border-good bg-goodSoft" /> kalit
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <p className="t-micro text-ink3">ZAIF BO‘LIMLAR · 60% DAN PAST</p>
          {weak.length === 0 ? (
            <div className="card mt-2.5 p-4">
              <p className="t-secondary font-semibold text-ink">Har bo‘lim 60% dan yuqori</p>
              <p className="t-caption mt-1 text-ink2">Keyingi qadam — vaqtni ushlab, ikkinchi variantni yechish.</p>
            </div>
          ) : (
            <div className="card mt-2.5 overflow-hidden">
              {weak.map((w, i) => (
                <div key={w.sec} className={cx('row px-3', i > 0 && 'border-t border-hairline')}>
                  <span className="t-body w-16 shrink-0" lang="ko">
                    {w.sec}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="num t-secondary block font-semibold text-ink">
                      {Math.round(w.got * 10) / 10} / {w.total} · {w.pct}%
                    </span>
                    <span className="t-caption block text-ink3">
                      {w.missed} savol xato · {REVIEW_ROUTE[w.sec]?.label}
                    </span>
                  </span>
                  {onReview && REVIEW_ROUTE[w.sec] ? (
                    <button
                      onClick={() => onReview(REVIEW_ROUTE[w.sec].route)}
                      aria-label={`${w.sec} bo‘limini mashq qilish`}
                      className="btn-ghost tap shrink-0 px-2"
                    >
                      Mashq
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card mt-5 p-4">
          <div className="flex items-baseline justify-between">
            <p className="t-micro text-ink3">100 BALLIK IMTHON</p>
            <span className={cx('num chip', total100 !== null ? 'chip-blue' : 'chip-grey')}>
              {total100 !== null ? `${total100} / 100` : 'og‘zaki qoldi'}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Yozma · 75</span>
              <span className="num t-body font-semibold">{Math.round(result.score * 10) / 10} / 75</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Og‘zaki · 25</span>
              <span className={cx('num t-body font-semibold', oralForThisSet ? '' : 'text-ink3')}>
                {oralForThisSet ? `${oralForThisSet.total} / 25` : '— / 25'}
              </span>
            </div>
          </div>
          {total100 !== null ? (
            <div className="bar mt-3">
              <i style={{ width: `${total100}%` }} />
            </div>
          ) : (
            <p className="t-caption mt-3 text-ink3">
              Og‘zaki suhbatni topshirsangiz, jami 100 ballik natija chiqadi.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {total100 === null ? (
            <button onClick={() => onGoOral(setId)} className="btn-primary tap">
              Og‘zaki qismni topshirish · 25 ball
            </button>
          ) : null}
          <button onClick={onDone} className={total100 === null ? 'btn-quiet tap' : 'btn-primary tap'}>
            Natijani ko‘rish
          </button>
          <button
            onClick={() => {
              submittedRef.current = false
              setAnswers({})
              setCur(0)
              setResult(null)
              setAttempt(newAttempt())
              setPhase('intro')
            }}
            className="btn-quiet tap"
          >
            Qaytadan
          </button>
        </div>
      </div>
    )
  }

  // ── run ─────────────────────────────────────────────────────────────────
  const isWrite = Boolean(item.blanks)
  const chosen = answers[item.id]

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-canvas" data-testid="written-exam">
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col overflow-hidden px-6 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setConfirmOpen(true)}
            aria-label="Sinovdan chiqish"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
          <div className="flex flex-1 items-center gap-2">
            <span className="t-caption text-ink3" lang="ko">
              {item.section}
            </span>
            <span className="num t-caption text-ink3">
              {cur + 1}/{items.length}
            </span>
            <span className="chip-grey num">#{set.no}</span>
          </div>
          {mode === 'cbt' ? (
            <span className={cx('num chip', left < 300 ? 'bg-badSoft text-bad' : 'bg-inset text-ink2')}>
              <Clock3 size={12} /> {clock(left)}
            </span>
          ) : (
            <span className="chip-grey">PBT</span>
          )}
          <button
            onClick={() => setNavOpen(true)}
            aria-label="Savollar paneli"
            className="tap grid h-9 w-9 place-items-center rounded-full bg-inset text-ink2"
          >
            <LayoutGrid size={15} />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2.5">
          <div className="bar h-[3px] flex-1">
            <i style={{ width: `${(answeredCount / items.length) * 100}%` }} />
          </div>
          <HintPill compact testId="written-hint-pill" />
          <span className="num t-caption shrink-0 text-ink3">{answeredCount} javob</span>
        </div>

        <div className="scrollbar-none mt-5 flex-1 overflow-y-auto pb-40">
          {item.box_ko && (
            <div className="card-inset mb-4 p-4">
              <p className="text-[16px] leading-[29px] tracking-[-0.02em]" lang="ko">
                {item.box_ko}
              </p>
            </div>
          )}
          <p className="text-[18px] font-semibold leading-[30px] tracking-[-0.02em]" lang="ko">
            {item.stem_ko}
          </p>

          {isWrite ? (
            <div className="mt-4 space-y-2">
              {(item.blanks ?? []).map((_, i) => (
                <input
                  key={i}
                  aria-label={`Bo‘sh joy ${i + 1}`}
                  lang="ko"
                  value={((chosen as string[]) ?? ['', ''])[i] ?? ''}
                  onChange={(e) => {
                    const next = [...((chosen as string[]) ?? ['', ''])]
                    next[i] = e.target.value
                    setAnswer(next)
                  }}
                  placeholder={`${i + 1}-bo‘sh joy`}
                  className="t-body h-[52px] w-full rounded-[14px] border border-hairline bg-card px-4 focus:border-accent"
                />
              ))}
            </div>
          ) : (
            <div className="card mt-4 overflow-hidden">
              {optionsOf(item, view).map((o, i) => {
                const on = chosen === i
                return (
                  <motion.button
                    key={i}
                    aria-label={`Variant ${i + 1}: ${o}`}
                    onClick={() => setAnswer(i)}
                    whileTap={{ scale: 0.975, x: 2 }}
                    animate={{ scale: on ? 1.008 : 1 }}
                    transition={SPRING_PRESS}
                    className={cx('row tap w-full', i > 0 && 'border-t border-hairline', on && 'bg-accentSoft')}
                    lang="ko"
                  >
                    <motion.span
                      className={cx(
                        'num grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold',
                        on ? 'bg-accent text-white' : 'bg-inset text-ink2',
                      )}
                      animate={{ scale: on ? 1.14 : 1 }}
                      transition={SPRING_PRESS}
                    >
                      {i + 1}
                    </motion.span>
                    <span className={cx('t-body flex-1', on && 'font-medium text-accent')}>{o}</span>
                  </motion.button>
                )
              })}
            </div>
          )}

          <p className="t-caption mt-4 text-ink3">
            {answeredCount}/{items.length} javob berildi · {mode === 'cbt' ? 'javobni o‘zgartirsa bo‘ladi' : 'PBT rejimi'}
          </p>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
        <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
          <div className="flex gap-3">
            <button
              onClick={() => setCur((c) => Math.max(0, c - 1))}
              disabled={cur === 0}
              className="btn-quiet flex-1"
            >
              Oldingi
            </button>
            {cur === items.length - 1 ? (
              <button onClick={() => setConfirmOpen(true)} className="btn-primary flex-1">
                Yakunlash
              </button>
            ) : (
              <button onClick={() => setCur((c) => Math.min(items.length - 1, c + 1))} className="btn-primary flex-1">
                Keyingi savol
              </button>
            )}
          </div>
        </div>
      </div>

      <Sheet open={navOpen} onClose={() => setNavOpen(false)}>
        <p className="t-headline">Savollar paneli</p>
        <p className="t-secondary mt-1 text-ink2">
          {answeredCount}/{items.length} javob berildi · {set.label_uz}
        </p>
        <div className="mt-4 grid grid-cols-7 gap-2">
          {round.map((it, i) => (
            <button
              key={it.id}
              onClick={() => {
                setCur(i)
                setNavOpen(false)
              }}
              className={cx(
                'num grid h-10 place-items-center rounded-[10px] text-[13px] font-semibold',
                i === cur
                  ? 'bg-accent text-white'
                  : answers[it.id] !== undefined
                    ? 'bg-accentSoft text-accent'
                    : 'bg-inset text-ink2',
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            setNavOpen(false)
            setConfirmOpen(true)
          }}
          className="btn-primary tap mt-5"
        >
          Sinovni yakunlash
        </button>
      </Sheet>

      <AnimatePresence>
        {confirmOpen && (
          <Sheet open={confirmOpen} onClose={() => setConfirmOpen(false)}>
            <p className="t-headline">Sinovni yakunlaysizmi?</p>
            <p className="t-secondary mt-1 text-ink2">
              {items.length - answeredCount} savol javobsiz. Yakunlagandan keyin o‘zgartirib bo‘lmaydi.
            </p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setConfirmOpen(false)} className="btn-quiet flex-1">
                Davom etish
              </button>
              <button onClick={submit} className="btn-primary flex-1">
                Yakunlash
              </button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  )
}
