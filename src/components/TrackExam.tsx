import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Clock, RotateCcw, Volume2, X } from 'lucide-react'
import { cx } from './ui'
import { HintPill } from './Hint'
import { actions } from '../lib/store'
import { speak } from '../lib/speech'
import { levelFor, trackItems, trackOf, type TrackId } from '../data/topik'
import { newAttempt, seededShuffle, seedFor, shuffleFor } from '../lib/shuffle'
import { issueCertificate, type Certificate } from '../lib/v7'
import { useCloud, notifyEvent } from '../lib/api'
import type { ExamItem } from '../data/types'
import { CertificateCard } from './CertificateCard'

/**
 * One runner for the TOPIK I / TOPIK II / general tracks: a timed mock (all items, score at the end,
 * a real certificate) and a short drill (six items with the Uzbek reason after each answer).
 * Listening items play the Korean line and keep the script hidden until the learner asks for it.
 */
export function TrackExam({
  track,
  mode,
  onExit,
}: {
  track: TrackId
  mode: 'mock' | 'drill'
  onExit: () => void
}) {
  const meta = trackOf(track)
  const all = useMemo(() => trackItems(track), [track])
  // A fresh attempt seed per sitting: a retake re-orders the paper and reshuffles every option.
  const [attempt, setAttempt] = useState(newAttempt)
  /** v12: after a mock, «Practice weak area» focuses the drill on the weakest section. */
  const [focusSection, setFocusSection] = useState<string | null>(null)
  const items = useMemo(() => {
    if (mode === 'mock') return seededShuffle(all, seedFor('track-order', attempt))
    const focused = focusSection ? all.filter((it) => it.section === focusSection) : []
    const pool = [...(focused.length >= 2 ? focused : all)]
    const pick: ExamItem[] = []
    while (pick.length < Math.min(6, pool.length)) {
      pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
    }
    return seededShuffle(pick, seedFor(focused.length >= 2 ? `drill-${focusSection}-order` : 'drill-order', attempt))
  }, [all, mode, attempt, focusSection])

  // Every sitting permutes the options, so the key is not always the first row.
  const shownItems = useMemo(
    () =>
      items.map((it) => {
        const sh = it.options ? shuffleFor(it.options, it.answer ?? 0, attempt, it.id) : null
        return { it, options: sh?.options ?? [], answer: sh?.answer ?? it.answer ?? 0 }
      }),
    [items, attempt],
  )
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null))
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false))
  const [submitted, setSubmitted] = useState(false)
  const [showScript, setShowScript] = useState<Record<string, boolean>>({})
  const [left, setLeft] = useState(meta.minutes * 60)
  const [cert, setCert] = useState<Certificate | null>(null)
  const [certBusy, setCertBusy] = useState(false)
  const [certMsg, setCertMsg] = useState('')
  const startedAt = useRef(Date.now())
  const doneRef = useRef(false)
  const cloud = useCloud()

  // A timed mock owns the screen: the floating tab bar steps out so it can never cover the actions.
  useEffect(() => {
    document.body.classList.add('mock-open')
    return () => document.body.classList.remove('mock-open')
  }, [])

  const current = shownItems[index]
  const item = current.it
  const answered = answers.filter((a) => a !== null).length
  const correct = items.reduce((n, _it, i) => (answers[i] === shownItems[i].answer ? n + 1 : n), 0)
  const pct = items.length > 0 ? Math.round((correct / items.length) * 100) : 0

  // The mock is timed; the drill is not.
  useEffect(() => {
    if (mode !== 'mock' || submitted) return
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(t)
  }, [mode, submitted])

  useEffect(() => {
    if (mode === 'mock' && left === 0 && !submitted) void finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left])

  const pick = (choice: number) => {
    if (submitted) return
    setAnswers((a) => a.map((v, i) => (i === index ? choice : v)))
    if (mode === 'drill' && !checked[index]) {
      const it = items[index]
      const ok = choice === shownItems[index].answer
      setChecked((c) => c.map((v, i) => (i === index ? true : v)))
      actions.record({
        b: it.b,
        correct: ok,
        source: 'exam',
        skill: skillOf(it.section),
        section: it.section,
      })
      actions.award({ correct: ok ? 1 : 0, xp: ok ? 6 : 0 })
    }
  }

  async function finish() {
    if (submitted || doneRef.current) return
    doneRef.current = true
    setSubmitted(true)
    const right = items.reduce((n, _it, i) => (answers[i] === shownItems[i].answer ? n + 1 : n), 0)
    const percent = items.length > 0 ? Math.round((right / items.length) * 100) : 0
    actions.award({ correct: right, xp: 4 * right })
    if (mode !== 'mock') return
    actions.awardHintsForScore(percent, `${meta.name} mock`)
    // Weakest section for the automatic Telegram notification.
    const weakSec = [...new Set(items.map((i) => i.section))]
      .map((sec) => {
        const list = items.map((it, i) => ({ it, i })).filter((x) => x.it.section === sec)
        const ok = list.filter((x) => answers[x.i] === shownItems[x.i].answer).length
        return { sec, pct: ok / Math.max(1, list.length), n: list.length }
      })
      .sort((a, b) => a.pct - b.pct || b.n - a.n)[0]?.sec
    void notifyEvent({ kind: 'mock', exam: meta.name, score: percent, xp: 4 * right, weak: weakSec ? `${weakSec}` : undefined }).catch(() => undefined)
    const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)
    if (!signedIn) {
      setCertMsg('Sertifikat bulutga bog‘langan hisobda beriladi — kirmagansiz.')
      return
    }
    setCertBusy(true)
    try {
      const res = await issueCertificate({
        examType: meta.certificate.examType,
        title: meta.certificate.title,
        score: percent,
        maxScore: 100,
        levelLabel: levelFor(track, percent),
      })
      setCert(res.certificate)
    } catch (e) {
      setCertMsg(e instanceof Error ? e.message : 'Sertifikat berilmadi.')
    } finally {
      setCertBusy(false)
    }
  }

  const restart = () => {
    doneRef.current = false
    setFocusSection(null)
    setAttempt(newAttempt())
    setAnswers(items.map(() => null))
    setChecked(items.map(() => false))
    setSubmitted(false)
    setIndex(0)
    setLeft(meta.minutes * 60)
    setCert(null)
    setCertMsg('')
    startedAt.current = Date.now()
  }

  /** «Practice weak area»: a 6-question drill drawn only from the weakest section. */
  const practiceWeak = (section: string) => {
    const pool = all.filter((it) => it.section === section)
    const fresh = pool.length >= 2 ? pool : all
    const picked: ExamItem[] = []
    const copy = [...fresh]
    while (picked.length < Math.min(6, copy.length)) {
      picked.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0])
    }
    doneRef.current = false
    setFocusSection(section)
    setAttempt(newAttempt())
    setAnswers(picked.map(() => null))
    setChecked(picked.map(() => false))
    setSubmitted(false)
    setIndex(0)
    setLeft(meta.minutes * 60)
    setCert(null)
    setCertMsg('')
    startedAt.current = Date.now()
  }

  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  /* ── result ─────────────────────────────────────────────────────────────── */
  if (submitted) {
    const sections = [...new Set(items.map((i) => i.section))]
    return (
      <div className="pb-24" data-testid="track-result">
        <div className="mt-1 flex items-center gap-2">
          <button onClick={onExit} aria-label="Orqaga" className="tap -ml-2 grid h-10 w-10 place-items-center rounded-full text-ink active:bg-inset">
            <X size={19} />
          </button>
          <p className="t-caption text-ink3">{meta.name} · natija</p>
        </div>

        <section className="hero mt-3 p-5">
          <p className="t-micro text-accent">{mode === 'mock' ? 'MOCK NATIJASI' : 'MASHQ NATIJASI'}</p>
          <div className="mt-1 flex items-end gap-2">
            <span className="num text-[54px] font-extrabold leading-[54px] tracking-[-0.04em]">{pct}</span>
            <span className="t-secondary mb-1.5 text-ink3">/100</span>
            <span className="ml-auto chip-blue num">
              {correct} / {items.length} to‘g‘ri
            </span>
          </div>
          <p className="t-body mt-2 text-ink2">
            {mode === 'mock'
              ? `Taxminiy daraja: ${levelFor(track, pct)}. Bu Iqra mustaqil mashq natijasi — rasmiy imtihon balli emas.`
              : 'Har bir javobdan keyin o‘zbekcha izoh chiqdi. Xato javoblar Xatolar daftariga tushadi.'}
          </p>
        </section>

        <section className="mt-6">
          <p className="t-micro text-ink3">BO‘LIMLAR</p>
          <div className="card mt-2.5 divide-y divide-hairline">
            {sections.map((sec) => {
              const list = items.map((it, i) => ({ it, i })).filter((x) => x.it.section === sec)
              const ok = list.filter((x) => answers[x.i] === shownItems[x.i].answer).length
              const p = Math.round((ok / Math.max(1, list.length)) * 100)
              return (
                <div key={sec} className="flex items-center gap-3 px-4 py-3">
                  <span className="t-secondary w-16 font-semibold" lang="ko">{sec}</span>
                  <div className="bar flex-1">
                    <i style={{ width: `${p}%`, background: p >= 60 ? undefined : '#D93A3A' }} />
                  </div>
                  <span className="num t-caption w-14 text-right text-ink2">{ok}/{list.length}</span>
                </div>
              )
            })}
          </div>
        </section>

        {/* v12 · Weak-Type Breakdown: Listening · Reading · Grammar · Vocabulary */}
        {(() => {
          const TYPES: { key: string; uz: string; en: string }[] = [
            { key: '듣기', uz: 'Tinglash', en: 'Listening' },
            { key: '읽기', uz: 'O‘qish', en: 'Reading' },
            { key: '문법', uz: 'Grammatika', en: 'Grammar' },
            { key: '어휘', uz: 'Lug‘at', en: 'Vocabulary' },
            { key: '한국문화', uz: 'Madaniyat', en: 'Culture' },
            { key: '한국사회', uz: 'Jamiyat', en: 'Society' },
            { key: '쓰기', uz: 'Yozish', en: 'Writing' },
          ]
          const rows = TYPES.map((ty) => {
            const list = items.map((it, i) => ({ it, i })).filter((x) => x.it.section === ty.key)
            const ok = list.filter((x) => answers[x.i] === shownItems[x.i].answer).length
            return { ...ty, count: list.length, ok, pct: Math.round((ok / Math.max(1, list.length)) * 100) }
          }).filter((r) => r.count > 0)
          if (rows.length === 0) return null
          const weakest = [...rows].sort((a, b) => a.pct - b.pct || b.count - a.count)[0]
          return (
            <section className="mt-6" data-testid="weak-type-breakdown">
              <p className="t-micro text-ink3">ZAIF TUR · TOPIK WEAK-TYPE BREAKDOWN</p>
              <div className="card mt-2.5 p-4">
                <div className="space-y-3">
                  {rows.map((r) => {
                    const weak = r.key === weakest.key
                    return (
                      <div key={r.key} className={cx('rounded-[12px] p-1', weak && 'bg-badSoft')}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="t-secondary flex items-center gap-1.5 font-semibold text-ink">
                            <span lang="ko">{r.key}</span> · {r.en}
                            {weak && <span className="chip-bad px-1.5 py-0 text-[9.5px]">eng zaif · weakest</span>}
                          </span>
                          <span className="num t-caption font-bold text-ink2">{r.ok}/{r.count} · {r.pct}%</span>
                        </div>
                        <div className="bar mt-1.5">
                          <i style={{ width: `${r.pct}%`, background: weak ? 'rgb(var(--c-bad))' : r.pct >= 60 ? 'rgb(var(--c-good))' : 'rgb(var(--c-warn))' }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => practiceWeak(weakest.key)}
                  data-testid="practice-weak"
                  className="btn-primary tap mt-4"
                >
                  {`Practice weak area · ${weakest.key} (${weakest.en})`}
                </button>
                <p className="t-caption mt-2 text-ink3">
                  Zaif turdan 6 savollik qisqa mashq tuziladi. · Builds a 6-question drill from the weakest section.
                </p>
              </div>
            </section>
          )
        })()}

        {mode === 'mock' && (
          <section className="mt-6">
            <p className="t-micro text-ink3">SERTIFIKAT</p>
            {cert ? (
              <div className="mt-2.5">
                <CertificateCard certificate={cert} />
              </div>
            ) : (
              <div className="card mt-2.5 p-4">
                <p className="t-secondary text-ink2">
                  {certBusy ? 'Sertifikat yasalmoqda…' : certMsg || 'Sertifikat QR kod bilan beriladi.'}
                </p>
              </div>
            )}
          </section>
        )}

        <section className="mt-6">
          <p className="t-micro text-ink3">JAVOBLAR</p>
          <div className="mt-2.5 space-y-2">
            {items.map((it, i) => {
              const ok = answers[i] === shownItems[i].answer
              return (
                <div key={it.id} className={cx('rounded-[14px] border p-3', ok ? 'border-good/40 bg-goodSoft' : 'border-bad/40 bg-badSoft')}>
                  <div className="flex items-start gap-2">
                    <span className={cx('num t-caption mt-0.5 shrink-0 font-bold', ok ? 'text-good' : 'text-bad')}>{i + 1}</span>
                    <div className="min-w-0">
                      <p className="t-secondary font-medium" lang="ko">{it.stem_ko}</p>
                      <p className="t-caption mt-1 text-ink2">
                        To‘g‘ri: <span className="font-semibold" lang="ko">{shownItems[i].options[shownItems[i].answer]}</span>
                      </p>
                      <p className="t-caption mt-1 text-ink2">{it.explain_uz}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <button onClick={restart} className="btn-quiet tap mt-6 w-full">
          <RotateCcw size={16} className="text-accent" /> Qaytadan
        </button>
        <button onClick={onExit} className="btn-primary tap mt-2">
          Sinovga qaytish
        </button>
      </div>
    )
  }

  /* ── question ───────────────────────────────────────────────────────────── */
  const isListening = item.section === '듣기'
  const scriptOpen = Boolean(showScript[item.id])
  const chosen = answers[index]
  const showWhy = mode === 'drill' && checked[index]

  return (
    <div className="pb-28" data-testid="track-exam">
      <div className="flex items-center gap-2">
        <button onClick={onExit} aria-label="Chiqish" className="tap -ml-2 grid h-10 w-10 place-items-center rounded-full text-ink active:bg-inset">
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="t-caption font-semibold text-ink2">{meta.name} · {mode === 'mock' ? 'mock' : 'mashq'}</p>
          <div className="mt-1 flex gap-1">
            {items.map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                aria-label={`${i + 1}-savol`}
                className={cx('stepseg', i === index && 'bg-ink2', answers[i] !== null && i !== index && 'stepseg-on')}
                style={{ height: 3 }}
              />
            ))}
          </div>
        </div>
        {mode === 'mock' && (
          <span className={cx('num chip-grey', left < 60 && 'chip-bad')}>
            <Clock size={11} /> {mm}:{ss}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-baseline justify-between">
        <span className="chip-grey num">{index + 1} / {items.length}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          <HintPill compact testId="track-hint-pill" />
          <span className="t-caption text-ink3" lang="ko">{item.section}</span>
        </span>
      </div>

      {item.box_ko && (
        <div className="card-inset mt-3 px-3.5 py-3">
          <p className="t-secondary leading-[22px] text-ink2" lang="ko">{item.box_ko}</p>
        </div>
      )}

      <div className="mt-3">
        {isListening ? (
          <div className="card p-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => void speak(item.stem_ko, { rate: 1 })}
                className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-white"
                aria-label="Tinglash"
                data-testid="track-listen"
              >
                <Volume2 size={19} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="t-secondary font-semibold text-ink">Tinglang</p>
                <p className="t-caption text-ink3">Korean audio · {scriptOpen ? 'skript ochiq' : 'skript yashirin'}</p>
              </div>
              <button
                onClick={() => setShowScript((s) => ({ ...s, [item.id]: !s[item.id] }))}
                className="t-caption font-semibold text-accent"
              >
                {scriptOpen ? 'Yashirish' : 'Skript'}
              </button>
            </div>
            {scriptOpen && (
              <p className="t-secondary mt-3 leading-[22px]" lang="ko">{item.stem_ko}</p>
            )}
          </div>
        ) : (
          <p className="t-title leading-[30px]" lang="ko">
            {item.stem_ko}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-2">
        {current.options.map((opt, i) => {
          const on = chosen === i
          const right = showWhy && i === current.answer
          const wrong = showWhy && on && i !== current.answer
          return (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={mode === 'mock' ? false : checked[index]}
              aria-pressed={on}
              className={cx(
                'tap flex w-full items-center gap-3 rounded-[14px] border px-3.5 py-3 text-left',
                right ? 'border-good bg-goodSoft' : wrong ? 'border-bad bg-badSoft' : on ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
              )}
            >
              <span className={cx('num grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold',
                right ? 'bg-good text-white' : wrong ? 'bg-bad text-white' : on ? 'bg-accent text-white' : 'bg-inset text-ink2')}>
                {i + 1}
              </span>
              <span className="t-body min-w-0 flex-1" lang="ko">{opt}</span>
              {right && <Check size={16} className="text-good" />}
            </button>
          )
        })}
      </div>

      {showWhy && (
        <p className={cx('t-caption mt-3 rounded-[12px] px-3 py-2', chosen === current.answer ? 'bg-goodSoft text-good' : 'bg-badSoft text-bad')} role="status">
          {item.explain_uz}
        </p>
      )}

      {mode === 'drill' && checked[index] && (
        <button
          onClick={() => (index + 1 < items.length ? setIndex(index + 1) : void finish())}
          className="btn-primary tap mt-5"
        >
          {index + 1 < items.length ? 'Keyingi savol' : 'Natijani ko‘rish'} <ChevronRight size={18} />
        </button>
      )}

      {mode === 'mock' && (
        <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[560px] border-t border-hairline bg-canvas px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 md:max-w-3xl">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              className="btn-quiet tap h-12 flex-1 text-[14px] disabled:opacity-40"
            >
              Oldingi
            </button>
            {index + 1 < items.length ? (
              <button onClick={() => setIndex((i) => i + 1)} className="btn-primary tap h-12 flex-1 text-[15px]">
                Keyingi
              </button>
            ) : (
              <button onClick={() => void finish()} className="btn-primary tap h-12 flex-1 text-[15px]" data-testid="track-submit">
                Yakunlash ({answered}/{items.length})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

type SkillBucket = 'soz' | 'grammatika' | 'oqish' | 'madaniyat'

const skillOf = (section: string): SkillBucket =>
  section === '어휘' ? 'soz' : section === '문법' ? 'grammatika' : section === '한국문화' || section === '한국사회' ? 'madaniyat' : 'oqish'

