import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Lightbulb, Sparkles, Volume2 } from 'lucide-react'
import { cx } from '../components/ui'
import { SuccessCheck } from '../components/Motion'
import { TappableKorean } from '../components/TapWord'
import { MICRO_TRACKS, type MicroTrack } from '../data/microTracks'
import { actions, useApp } from '../lib/store'
import { pick, useUiLang } from '../lib/i18n'
import { playKo } from '../lib/audio'

/**
 * Hayot Koreyada / Life in Korea — four 3-minute micro-tracks (Part-time job, Bank & hospital,
 * University, Visa & KIIP). Each is phrases with TTS, a two-line exchange and a two-question check;
 * finishing pays +20 XP and rolls the mystery bonus once.
 */
export function MicroTracks({ onBack }: { onBack: () => void }) {
  const lang = useUiLang()
  const s = useApp()
  const [open, setOpen] = useState<MicroTrack | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [done, setDone] = useState(false)
  const [bonus, setBonus] = useState('')

  const tr = (uz: string, en: string) => (lang === 'en' ? en : uz)
  const t = (uz: string, en: string) => pick(uz, en)

  useEffect(() => {
    setAnswers({})
    setBonus('')
    setDone(Boolean(open && s.micro[open.key]))
  }, [open?.key]) // eslint-disable-line react-hooks/exhaustive-deps

  const quizDone = open ? open.quiz.every((_, i) => answers[i] !== undefined) : false

  const finish = () => {
    if (!open || done) return
    setDone(true)
    actions.completeMicro(open.key)
    actions.award({ xp: open.xp })
    const r = actions.awardMystery()
    if (r.kind === 'xp') setBonus(`+${r.amount} XP · ${t('Sirli bonus', 'Mystery bonus')}`)
    else if (r.kind === 'hint') setBonus(`+${r.amount} 💡 · ${t('Sirli maslahat', 'Mystery hint')}`)
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="micro-tracks">
      <div className="mx-auto w-full max-w-5xl px-5 pb-24 pt-3 sm:px-6 md:pb-16">
        <div className="flex items-center gap-3">
          <button
            onClick={() => (open ? setOpen(null) : onBack())}
            aria-label={t('Orqaga', 'Back')}
            data-testid="micro-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-accent">{t('HAYOT KOREYADA', 'LIFE IN KOREA')}</p>
            <h2 className="t-title leading-tight">{open ? pick(open.title_uz, open.title_en) : t('Mikro-yo‘nalishlar', 'Micro-tracks')}</h2>
          </div>
          <span className="chip-grey num hidden shrink-0 sm:inline-flex">
            {MICRO_TRACKS.filter((m) => s.micro[m.key]).length}/{MICRO_TRACKS.length} {t('tugallandi', 'done')}
          </span>
        </div>

        {!open ? (
          <>
            <p className="t-secondary mt-3 max-w-[560px] text-ink2">
              {t(
                '4 ta real vaziyat — har biri 3 daqiqa. Iboralarni tinglang, savol-javobni o‘qing va qisqa tekshiruvdan o‘ting.',
                'Four real situations — three minutes each. Listen to the phrases, read the exchange and pass a short check.',
              )}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MICRO_TRACKS.map((m) => {
                const finished = Boolean(s.micro[m.key])
                return (
                  <button
                    key={m.key}
                    onClick={() => setOpen(m)}
                    data-testid={`micro-track-${m.key}`}
                    className="tap flex items-start gap-3 rounded-[18px] border border-hairline bg-card p-4 text-left transition hover:shadow-hero"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-accentSoft text-[22px]">{m.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="t-headline truncate">{pick(m.title_uz, m.title_en)}</span>
                        {finished && <Check size={15} className="shrink-0 text-good" />}
                      </span>
                      <span className="t-secondary mt-0.5 block text-ink2">{pick(m.desc_uz, m.desc_en)}</span>
                      <span className="mt-2 flex items-center gap-1.5">
                        <span className="chip-blue num px-2 py-0.5 text-[10px]">+{m.xp} XP</span>
                        <span className="chip-grey num px-2 py-0.5 text-[10px]">
                          {m.minutes} {t('daq', 'min')}
                        </span>
                        {finished && <span className="chip-good px-2 py-0.5 text-[10px]">{t('Tugallandi', 'Completed')}</span>}
                      </span>
                    </span>
                    <ChevronRight size={17} className="mt-1 shrink-0 text-ink3" />
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
            <div className="min-w-0 space-y-4">
              {/* phrases */}
              <section className="card p-4">
                <p className="t-micro text-ink3">{t('IBORALAR', 'PHRASES')}</p>
                <ul className="mt-2.5 space-y-2.5">
                  {open.phrases.map((p, i) => (
                    <li key={i} className="flex items-start gap-2.5" data-testid={`micro-phrase-${i}`}>
                      <button
                        onClick={() => playKo(p.ko, { rate: s.audioRate })}
                        aria-label={t('Eshitish', 'Listen')}
                        className="tap mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accentSoft text-accent"
                      >
                        <Volume2 size={14} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15.5px] font-semibold leading-[24px] text-ink" lang="ko">
                          <TappableKorean text={p.ko} testId={`micro-phrase-ko-${i}`} />
                        </p>
                        <p className="t-caption mt-0.5 text-ink2">{tr(p.uz, p.en)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* exchange */}
              <section className="card p-4">
                <p className="t-micro text-ink3">{t('SAVOL-JAVOB', 'EXCHANGE')}</p>
                <div className="mt-2.5 space-y-2.5">
                  {open.exchange.map((line, i) => (
                    <div key={i} className={cx('rounded-[14px] px-3 py-2.5', i % 2 === 0 ? 'bg-inset' : 'bg-accentSoft')}>
                      <div className="flex items-start gap-2">
                        <button
                          onClick={() => playKo(line.ko, { rate: s.audioRate })}
                          aria-label={t('Eshitish', 'Listen')}
                          className="tap mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-card text-accent"
                        >
                          <Volume2 size={13} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14.5px] font-semibold leading-[23px] text-ink" lang="ko">
                            <TappableKorean text={line.ko} testId={`micro-exchange-ko-${i}`} />
                          </p>
                          <p className="t-caption mt-0.5 text-ink2">{tr(line.uz, line.en)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* check */}
            <section className="card min-w-0 p-4">
              <p className="t-micro text-ink3">{t('TEKSHIRISH SAVOLI', 'CHECK')}</p>
              <div className="mt-2.5 space-y-4">
                {open.quiz.map((q, qi) => {
                  const chosen = answers[qi]
                  const answered = chosen !== undefined
                  const right = chosen === q.answer
                  return (
                    <div key={qi} className="rounded-[14px] bg-inset p-3.5">
                      <p className="t-caption font-semibold text-accent">
                        {qi + 1}/{open.quiz.length}
                      </p>
                      <p className="t-secondary mt-1 font-semibold text-ink">{tr(q.q_uz, q.q_en)}</p>
                      <div className="mt-2.5 space-y-1.5">
                        {q.options.map((opt, oi) => (
                          <button
                            key={oi}
                            disabled={answered}
                            onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                            data-testid={`micro-quiz-${qi}-${oi}`}
                            className={cx(
                              'tap flex w-full items-center gap-2 rounded-[11px] border px-3 py-2 text-left text-[13.5px]',
                              !answered && 'border-hairline bg-card text-ink',
                              answered && oi === q.answer && 'border-good/50 bg-goodSoft text-good',
                              answered && chosen === oi && oi !== q.answer && 'border-bad/50 bg-badSoft text-bad',
                              answered && oi !== q.answer && chosen !== oi && 'border-hairline bg-card text-ink3',
                            )}
                          >
                            <span className="min-w-0 flex-1">{opt}</span>
                            {answered && oi === q.answer && <Check size={14} />}
                          </button>
                        ))}
                      </div>
                      {answered && (
                        <p className={cx('t-caption mt-2 flex items-start gap-1', right ? 'text-good' : 'text-warn')} role="status">
                          {!right && <Lightbulb size={12} className="mt-[2px] shrink-0" />}
                          {right ? t('To‘g‘ri javob!', 'Correct!') : tr(q.hint_uz, q.hint_en)}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              {done ? (
                <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-goodSoft px-3.5 py-3" data-testid="micro-done">
                  <SuccessCheck size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="t-secondary font-bold text-good">
                      {t('Mikro-dars tugadi!', 'Micro-lesson complete!')} +{open.xp} XP
                    </p>
                    {bonus && <p className="t-caption text-ink2">{bonus}</p>}
                  </div>
                </div>
              ) : (
                <button
                  onClick={finish}
                  disabled={!quizDone}
                  data-testid="micro-finish"
                  className="btn-primary tap mt-4"
                >
                  <Sparkles size={16} /> {t('Yakunlash', 'Finish')} · +{open.xp} XP
                </button>
              )}
              {!quizDone && (
                <p className="t-caption mt-2 text-ink3">
                  {t('Ikkala savolga javob bering — keyin yakunlanadi.', 'Answer both questions to finish.')}
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
