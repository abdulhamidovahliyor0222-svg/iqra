import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  House,
  Lightbulb,
  Package,
  Play,
  ShieldCheck,
  ShoppingBag,
  Zap,
  TrainFront,
  Volume2,
  type LucideIcon,
} from 'lucide-react'
import { cx } from '../components/ui'
import { SuccessCheck } from '../components/Motion'
import { TappableKorean } from '../components/TapWord'
import { MICRO_TRACKS, type MicroTrack, type MicroTrackIcon } from '../data/microTracks'
import { actions, useApp } from '../lib/store'
import { pick, useUiLang } from '../lib/i18n'
import { playKo } from '../lib/audio'
import { TextbookMap } from '../components/TextbookMap'

/** Vector icon for each micro-track — soft tinted rounded square, never a raw emoji. */
const ICON: Record<MicroTrackIcon, LucideIcon> = {
  briefcase: Briefcase,
  hospital: Building2,
  graduation: GraduationCap,
  shield: ShieldCheck,
  home: House,
  train: TrainFront,
  package: Package,
  shopping: ShoppingBag,
}

const TONE: Record<MicroTrackIcon, string> = {
  briefcase: 'bg-accentSoft text-accent',
  hospital: 'bg-[#E7F1FF] text-[#2563EB] dark:bg-[#16324F] dark:text-[#7DB8FF]',
  graduation: 'bg-[#F1EBFF] text-[#6D28D9] dark:bg-[#2A2145] dark:text-[#B99AFF]',
  shield: 'bg-[#E9F7EF] text-[#15803D] dark:bg-[#143223] dark:text-[#6EE7A0]',
  home: 'bg-[#FFF1E6] text-[#C2410C] dark:bg-[#3A2417] dark:text-[#FDBA74]',
  train: 'bg-[#E6F7F5] text-[#0F766E] dark:bg-[#103230] dark:text-[#5EEAD4]',
  package: 'bg-[#FDF3D7] text-[#A16207] dark:bg-[#3A2F12] dark:text-[#FCD34D]',
  shopping: 'bg-[#FCE7F3] text-[#BE185D] dark:bg-[#3A1B2C] dark:text-[#F9A8D4]',
}

/**
 * Hayot Koreyada / Life in Korea — eight 3-minute micro-tracks (Part-time job, Bank & hospital,
 * University, Visa & KIIP, Housing & rent, Transport & metro, Delivery & post, Pharmacy & shopping).
 * Each is phrases with TTS, a two-line exchange, a two-question check and an Extra Tip & Video card;
 * finishing pays +20 XP and rolls the mystery bonus once.
 */
export function MicroTracks({ onBack }: { onBack: () => void }) {
  useUiLang()
  const s = useApp()
  const [open, setOpen] = useState<MicroTrack | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [done, setDone] = useState(false)
  const [bonus, setBonus] = useState('')

  const L = (uz: string, en: string) => pick(uz, en)

  useEffect(() => {
    setAnswers({})
    setBonus('')
    setDone(Boolean(open && s.micro[open.key]))
  }, [open?.key]) // eslint-disable-line react-hooks/exhaustive-deps

  const quizDone = open ? open.quiz.every((_, i) => answers[i] !== undefined) : false
  const doneCount = MICRO_TRACKS.filter((m) => s.micro[m.key]).length

  const finish = () => {
    if (!open || done) return
    setDone(true)
    actions.completeMicro(open.key)
    actions.award({ xp: open.xp })
    const r = actions.awardMystery()
    if (r.kind === 'xp') setBonus(`+${r.amount} XP · ${L('Sirli bonus', 'Mystery bonus')}`)
    else if (r.kind === 'hint') setBonus(`+${r.amount} · ${L('Sirli maslahat', 'Mystery hint')}`)
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="micro-tracks">
      <div className="mx-auto w-full max-w-5xl px-5 pb-24 pt-3 sm:px-6 md:pb-16">
        <div className="flex items-center gap-3">
          <button
            onClick={() => (open ? setOpen(null) : onBack())}
            aria-label={L('Orqaga', 'Back')}
            data-testid="micro-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-accent">{L('HAYOT KOREYADA', 'LIFE IN KOREA')}</p>
            <h2 className="t-title leading-tight">{open ? pick(open.title_uz, open.title_en) : L('Mikro-yo‘nalishlar', 'Micro-tracks')}</h2>
          </div>
          <span className="chip-grey num hidden shrink-0 sm:inline-flex">
            {doneCount}/{MICRO_TRACKS.length} {L('tugallandi', 'done')}
          </span>
        </div>

        {!open ? (
          <>
            <p className="t-secondary mt-3 max-w-[600px] text-ink2">
              {L(
                '8 ta real vaziyat — har biri 3 daqiqa. Iboralarni tinglang, savol-javobni o‘qing, qisqa tekshiruvdan o‘ting va qo‘shimcha maslahat bilan videoni ko‘ring.',
                'Eight real situations — three minutes each. Listen to the phrases, read the exchange, pass a short check, then get an extra tip and a companion video.',
              )}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MICRO_TRACKS.map((m) => {
                const finished = Boolean(s.micro[m.key])
                const Icon = ICON[m.icon]
                return (
                  <button
                    key={m.key}
                    onClick={() => setOpen(m)}
                    data-testid={`micro-track-${m.key}`}
                    className="tap flex items-start gap-3 rounded-[18px] border border-hairline bg-card p-4 text-left transition hover:shadow-hero"
                  >
                    <span className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-[14px]', TONE[m.icon])}>
                      <Icon size={22} strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="t-headline truncate">{pick(m.title_uz, m.title_en)}</span>
                        {finished && <Check size={15} className="shrink-0 text-good" />}
                      </span>
                      <span className="t-secondary mt-0.5 block text-ink2">{pick(m.desc_uz, m.desc_en)}</span>
                      <span className="mt-2 flex items-center gap-1.5">
                        <span className="chip-blue num px-2 py-0.5 text-[10px]">+{m.xp} XP</span>
                        <span className="chip-grey num px-2 py-0.5 text-[10px]">
                          {m.minutes} {L('daq', 'min')}
                        </span>
                        {finished && <span className="chip-good px-2 py-0.5 text-[10px]">{L('Tugallandi', 'Completed')}</span>}
                      </span>
                    </span>
                    <ChevronRight size={17} className="mt-1 shrink-0 text-ink3" />
                  </button>
                )
              })}
            </div>

            {/* v16 · official KIIP textbook map (0–5) — which book each level uses */}
            <div className="mt-6" data-testid="micro-textbook-wrap">
              <p className="t-micro mb-2 text-ink3">{L('KIIP DARSLIKLAR XARITASI', 'KIIP TEXTBOOK MAP')}</p>
              <TextbookMap testId="micro-textbook-map" />
            </div>
          </>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
            <div className="min-w-0 space-y-4">
              {/* phrases */}
              <section className="card p-4">
                <p className="t-micro text-ink3">{L('IBORALAR', 'PHRASES')}</p>
                <ul className="mt-2.5 space-y-2.5">
                  {open.phrases.map((p, i) => (
                    <li key={i} className="flex items-start gap-2.5" data-testid={`micro-phrase-${i}`}>
                      <button
                        onClick={() => playKo(p.ko, { rate: s.audioRate })}
                        aria-label={L('Eshitish', 'Listen')}
                        className="tap mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accentSoft text-accent"
                      >
                        <Volume2 size={14} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15.5px] font-semibold leading-[24px] text-ink" lang="ko">
                          <TappableKorean text={p.ko} testId={`micro-phrase-ko-${i}`} />
                        </p>
                        <p className="t-caption mt-0.5 text-ink2">{L(p.uz, p.en)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* exchange */}
              <section className="card p-4">
                <p className="t-micro text-ink3">{L('SAVOL-JAVOB', 'EXCHANGE')}</p>
                <div className="mt-2.5 space-y-2.5">
                  {open.exchange.map((line, i) => (
                    <div key={i} className={cx('rounded-[14px] px-3 py-2.5', i % 2 === 0 ? 'bg-inset' : 'bg-accentSoft')}>
                      <div className="flex items-start gap-2">
                        <button
                          onClick={() => playKo(line.ko, { rate: s.audioRate })}
                          aria-label={L('Eshitish', 'Listen')}
                          className="tap mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-card text-accent"
                        >
                          <Volume2 size={13} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14.5px] font-semibold leading-[23px] text-ink" lang="ko">
                            <TappableKorean text={line.ko} testId={`micro-exchange-ko-${i}`} />
                          </p>
                          <p className="t-caption mt-0.5 text-ink2">{L(line.uz, line.en)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* extra tip & video */}
              <section className="card overflow-hidden p-4" data-testid="micro-extra">
                <p className="t-micro flex items-center gap-1.5 text-ink3">
                  <Lightbulb size={12} className="text-accent" />
                  {L('QO‘SHIMCHA BILIM · EXTRA TIP & VIDEO', 'EXTRA TIP & VIDEO')}
                </p>
                <p className="t-secondary mt-2 leading-[22px] text-ink2">{L(open.extra.tip_uz, open.extra.tip_en)}</p>
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(open.extra.video_query)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="micro-extra-video"
                  className="tap mt-3 flex items-center gap-3 rounded-[14px] border border-hairline bg-inset px-3 py-2.5 text-left"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-white">
                    <Play size={15} className="ml-[2px]" fill="currentColor" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="t-secondary block truncate font-semibold text-ink">{L(open.extra.video_uz, open.extra.video_en)}</span>
                    <span className="t-caption block truncate text-ink3">{L('YouTube’da mos darslarni ochish', 'Open matching lessons on YouTube')}</span>
                  </span>
                  <ExternalLink size={14} className="shrink-0 text-ink3" />
                </a>
              </section>
            </div>

            {/* check */}
            <section className="card min-w-0 p-4">
              <p className="t-micro text-ink3">{L('TEKSHIRISH SAVOLI', 'CHECK')}</p>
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
                      <p className="t-secondary mt-1 font-semibold text-ink">{L(q.q_uz, q.q_en)}</p>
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
                          {right ? L('To‘g‘ri javob!', 'Correct!') : L(q.hint_uz, q.hint_en)}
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
                      {L('Mikro-dars tugadi!', 'Micro-lesson complete!')} +{open.xp} XP
                    </p>
                    {bonus && <p className="t-caption text-ink2">{bonus}</p>}
                  </div>
                </div>
              ) : (
                <button onClick={finish} disabled={!quizDone} data-testid="micro-finish" className="btn-primary tap mt-4">
                  <Zap size={16} /> {L('Yakunlash', 'Finish')} · +{open.xp} XP
                </button>
              )}
              {!quizDone && (
                <p className="t-caption mt-2 text-ink3">
                  {L(`Ikkala savolga javob bering — keyin yakunlanadi.`, 'Answer both questions to finish.')}
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
