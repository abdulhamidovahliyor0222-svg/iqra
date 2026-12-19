import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Layers,
  ListChecks,
  Lock,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Zap,
  Volume2,
} from 'lucide-react'
import { cx } from '../components/ui'
import { SuccessCheck } from '../components/Motion'
import { TappableKorean } from '../components/TapWord'
import { audioStudio, audioStudioProgress, useAudioStudio } from '../lib/audioStudio'
import { screenOffAudio } from '../lib/screenOffAudio'
import { AUDIO_CATEGORIES, AUDIO_LESSONS, type AudioCategory, type AudioLesson } from '../data/audioLessons'
import { actions, useApp } from '../lib/store'
import { pick, useUiLang } from '../lib/i18n'
import { playKo } from '../lib/audio'

/**
 * Ovozli dars / Audio Studio — bilingual (UZ / EN) Korean audio lessons with a real HTML5 audio
 * element, lockscreen Media Session controls, transcript and the AI Ustoz companion (notes,
 * flashcards, mini-tests). Audio keeps playing across tabs through the docked mini-player.
 */
export function AudioStudio({ onBack }: { onBack: () => void }) {
  const lang = useUiLang()
  const s = useApp()
  const studio = useAudioStudio()
  // Strict single-track: general hears 0% Hangul + Life in Korea, TOPIK hears TOPIK, KIIP hears KIIP.
  const allowedCats: AudioCategory[] =
    s.track === 'topik' ? ['topik'] : s.track === 'kiip' ? ['kiip'] : ['hangul', 'life']
  const [cat, setCat] = useState<AudioCategory>(() => allowedCats[0])
  useEffect(() => {
    if (!allowedCats.includes(cat)) setCat(allowedCats[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.track])
  const [tab, setTab] = useState<'notes' | 'cards' | 'quiz'>('notes')
  const [cardIdx, setCardIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [finished, setFinished] = useState(false)
  const [bonus, setBonus] = useState('')

  const lesson = studio.lesson
  const lessons = useMemo(() => AUDIO_LESSONS.filter((l) => l.category === cat), [cat])
  const doneCount = Object.keys(s.audioDone ?? {}).length
  const seg = lesson ? lesson.segments[Math.min(studio.index, lesson.segments.length - 1)] : null
  const pct = audioStudioProgress(studio)
  const t = (uz: string, en: string) => pick(uz, en)
  const tr = (uz: string, en: string) => (lang === 'en' ? en : uz)

  // Leaving the screen is handled by `leave()` below: an unfinished lesson is docked into the
  // mini-player instead of stopping, so the audio keeps playing across tabs.

  // When the whole lesson finishes, remember it exactly once (deferred, ref-guarded — never a render loop).
  const autoDoneRef = useRef<string | null>(null)
  useEffect(() => {
    if (!lesson || !studio.finished || finished) return
    if (autoDoneRef.current === lesson.id) return
    autoDoneRef.current = lesson.id
    setFinished(true)
    const lessonId = lesson.id
    const xp = lesson.xp
    const t = window.setTimeout(() => {
      actions.markAudioDone(lessonId)
      actions.award({ xp })
      const r = actions.awardMystery()
      if (r.kind === 'xp') setBonus(`+${r.amount} XP · ${lang === 'en' ? 'Mystery bonus' : 'Sirli bonus'}`)
      else if (r.kind === 'hint') setBonus(`+${r.amount} · ${lang === 'en' ? 'Mystery hint' : 'Sirli maslahat'}`)
    }, 0)
    return () => window.clearTimeout(t)
  }, [studio.finished, lesson, finished, lang])

  useEffect(() => {
    autoDoneRef.current = null
    if (lesson) {
      actions.setAudioBookmark(lesson.id)
      if (s.audioDone?.[lesson.id]) setFinished(true)
    }
  }, [lesson?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const openLesson = (l: AudioLesson) => {
    setTab('notes')
    setCardIdx(0)
    setFlipped(false)
    setAnswers({})
    setBonus('')
    setFinished(Boolean(s.audioDone?.[l.id]))
    screenOffAudio.stop()
    audioStudio.open(l)
    actions.setAudioBookmark(l.id)
  }

  const changeTone = (value: 'notes' | 'cards' | 'quiz') => setTab(value)

  const quiz = lesson?.quiz ?? []
  const answeredCount = Object.keys(answers).length
  const quizDone = quiz.length > 0 && answeredCount >= quiz.length

  const finishLesson = () => {
    if (!lesson) return
    if (!finished) {
      setFinished(true)
      actions.markAudioDone(lesson.id)
      actions.award({ xp: lesson.xp })
      const r = actions.awardMystery()
      if (r.kind === 'xp') setBonus(`+${r.amount} XP · ${tr('Sirli bonus', 'Mystery bonus')}`)
      else if (r.kind === 'hint') setBonus(`+${r.amount} · ${tr('Sirli maslahat', 'Mystery hint')}`)
    }
  }

  const backToStudio = () => {
    audioStudio.close()
    setFinished(false)
    setAnswers({})
    setBonus('')
  }

  const leave = () => {
    // Dock the audio if one is playing; otherwise just close the screen.
    if (studio.lesson && (studio.playing || studio.progress > 0) && !studio.finished) audioStudio.minimize()
    else audioStudio.close()
    onBack()
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="audio-studio">
      <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-3 sm:px-6 md:pb-16">
        {/* header */}
        <div className="flex items-center gap-3">
          <button
            onClick={leave}
            aria-label={t('Orqaga', 'Back')}
            data-testid="audio-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-accent">{t('OVOZLI DARS', 'AUDIO STUDIO')}</p>
            <h2 className="t-title leading-tight">{t('Ovozli dars', 'Audio lesson')}</h2>
          </div>
          <span className="chip-good hidden shrink-0 gap-1 sm:inline-flex" title={t('Ekran qulflansa ham davom etadi', 'Keeps playing with the screen locked')}>
            <Lock size={11} /> {t('Qulflangan ekran tayyor', 'Lockscreen ready')}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-7">
          {/* ── lesson list (left on desktop, full on mobile when no lesson is open) ── */}
          <aside className={cx('min-w-0', lesson && 'hidden md:block')}>
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto rounded-full bg-inset p-1 text-[12.5px]">
              {AUDIO_CATEGORIES.filter((c) => allowedCats.includes(c.key)).map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCat(c.key)}
                  data-testid={`audio-cat-${c.key}`}
                  aria-pressed={cat === c.key}
                  className={cx(
                    'tap shrink-0 whitespace-nowrap rounded-full px-3 py-2 font-semibold transition',
                    cat === c.key ? 'bg-card text-ink shadow-sm' : 'text-ink2',
                  )}
                >
                  {pick(c.uz, c.en)}
                </button>
              ))}
            </div>
            <p className="t-caption mt-2.5 text-ink2">
              {AUDIO_CATEGORIES.find((c) => c.key === cat)?.[lang === 'en' ? 'desc_en' : 'desc_uz']}
            </p>

            <div className="mt-3 space-y-2">
              {lessons.map((l) => {
                const active = lesson?.id === l.id
                const done = Boolean(s.audioDone?.[l.id])
                return (
                  <button
                    key={l.id}
                    onClick={() => openLesson(l)}
                    data-testid={`audio-lesson-${l.id}`}
                    aria-pressed={active}
                    className={cx(
                      'tap flex w-full items-center gap-3 rounded-[16px] border p-3 text-left transition',
                      active ? 'border-accent bg-accentSoft' : 'border-hairline bg-card hover:shadow-hero',
                    )}
                  >
                    <span
                      className={cx(
                        'grid h-10 w-10 shrink-0 place-items-center rounded-[12px]',
                        active ? 'bg-accent text-white' : 'bg-inset text-accent',
                      )}
                    >
                      {active && studio.playing ? <Volume2 size={17} /> : <Headphones size={17} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-secondary block truncate font-bold text-ink">{pick(l.title_uz, l.title_en)}</span>
                      <span className="t-caption block truncate text-ink3">
                        {pick(l.sub_uz, l.sub_en)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="chip-grey num px-2 py-0.5 text-[10px]">{l.level}</span>
                      <span className="t-caption num text-ink3">
                        {done ? <Check size={11} className="inline text-good" /> : `${l.minutes} ${t('daq', 'min')}`}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="t-caption mt-4 flex items-center gap-1.5 text-ink3">
              <Zap size={11} className="text-accent" />
              {AUDIO_LESSONS.filter((l) => allowedCats.includes(l.category)).length} {t('dars', 'lessons')} · {doneCount} {t('tugallandi', 'completed')}
            </p>
          </aside>

          {/* ── player ── */}
          <section className={cx('min-w-0', !lesson && 'hidden md:block')} data-testid="audio-player">
            {!lesson ? (
              <div className="card flex h-full min-h-[280px] flex-col items-center justify-center p-8 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-accentSoft text-accent">
                  <Headphones size={28} />
                </span>
                <p className="t-headline mt-4">{t('Darsni tanlang', 'Pick a lesson')}</p>
                <p className="t-secondary mt-1 max-w-[300px] text-ink2">
                  {t(
                    'Ovozli dars ekran qulflangan telefonda ham yangraydi va AI Ustoz hamrohi bilan birga keladi.',
                    'Audio lessons keep playing on a locked phone and come with an AI Ustoz companion.',
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* now playing card */}
                <div className="hero relative overflow-hidden p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={backToStudio}
                      aria-label={t('Darslar', 'Lessons')}
                      className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-ink2 md:hidden"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span
                      className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-accent text-white shadow-hero"
                      aria-hidden
                    >
                      {studio.playing ? <Volume2 size={24} /> : <Headphones size={24} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="chip-blue num">{lesson.level}</span>
                        <span className="chip-grey num">{lesson.xp} XP</span>
                        <span className="chip-good gap-1 sm:hidden">
                          <Lock size={10} />
                        </span>
                      </div>
                      <h3 className="t-headline mt-1.5 leading-[24px]">{pick(lesson.title_uz, lesson.title_en)}</h3>
                      <p className="t-caption text-ink2">{pick(lesson.sub_uz, lesson.sub_en)}</p>
                    </div>
                  </div>

                  {/* progress */}
                  <div className="mt-4">
                    <div className="bar">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <div className="num t-caption mt-1 flex justify-between text-ink2">
                      <span>
                        {studio.index + 1} / {lesson.segments.length} {t('qator', 'line')}
                      </span>
                      <span>{pct}%</span>
                    </div>
                  </div>

                  {/* transport */}
                  <div className="mt-3 flex items-center justify-center gap-3">
                    <button
                      onClick={() => audioStudio.cycleRate()}
                      aria-label={`${t('Tezlik', 'Speed')}: ${studio.rate}×`}
                      data-testid="audio-rate"
                      className="num tap h-9 shrink-0 rounded-full bg-card px-2.5 text-[11.5px] font-bold text-ink2 ring-1 ring-hairline"
                    >
                      {studio.rate === 1 ? '1×' : `${studio.rate}×`}
                    </button>
                    <button
                      onClick={() => audioStudio.prev()}
                      aria-label={t('Avvalgi qator', 'Previous line')}
                      data-testid="audio-prev-line"
                      className="tap grid h-11 w-11 place-items-center rounded-full bg-card text-ink ring-1 ring-hairline"
                    >
                      <SkipBack size={18} />
                    </button>
                    <button
                      onClick={() => audioStudio.toggle()}
                      aria-label={studio.playing ? t('To‘xtatish', 'Pause') : t('Tinglash', 'Listen')}
                      data-testid="audio-play"
                      data-playing={studio.playing ? 'true' : 'false'}
                      className="tap grid h-14 w-14 place-items-center rounded-full bg-accent text-white shadow-hero"
                    >
                      {studio.playing ? <Pause size={22} /> : <Play size={22} className="ml-[2px]" />}
                    </button>
                    <button
                      onClick={() => audioStudio.next()}
                      aria-label={t('Keyingi qator', 'Next line')}
                      data-testid="audio-next-line"
                      className="tap grid h-11 w-11 place-items-center rounded-full bg-card text-ink ring-1 ring-hairline"
                    >
                      <SkipForward size={18} />
                    </button>
                    <button
                      onClick={() => playKo(seg?.ko ?? '', { rate: s.audioRate })}
                      aria-label={t('Sekin eshitish', 'Hear it slowly')}
                      title={t('Sekin eshitish', 'Hear it slowly')}
                      className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-accent ring-1 ring-hairline"
                    >
                      <RotateCcw size={15} />
                    </button>
                  </div>

                  {studio.error && (
                    <p className="t-caption mt-2 rounded-[10px] bg-warn/15 px-3 py-2 text-warn" role="status">
                      {studio.error}
                    </p>
                  )}

                  {/* current line */}
                  {seg && (
                    <div className="mt-4 rounded-[16px] bg-card/90 px-3.5 py-3 ring-1 ring-hairline">
                      <p className="text-[18px] font-semibold leading-[28px] text-ink" lang="ko">
                        <TappableKorean text={seg.ko} testId="audio-current-line" />
                      </p>
                      <p className="t-caption mt-1 text-ink3">
                        {t('So‘zga bosing — ma’nosi va «So‘zlarimga saqlash»', 'Tap any word — meaning and «Save to My Words»')}
                      </p>
                      <p className="t-secondary mt-0.5 text-ink2">{tr(seg.uz, seg.en)}</p>
                    </div>
                  )}

                  {finished && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[16px] bg-goodSoft px-3.5 py-3">
                      <SuccessCheck size={34} testId="audio-success-check" />
                      <div className="min-w-0 flex-1">
                        <p className="t-secondary font-bold text-good">
                          {t('Dars tugadi!', 'Lesson complete!')} +{lesson.xp} XP
                        </p>
                        {bonus && <p className="t-caption text-ink2">{bonus}</p>}
                      </div>
                      <button
                        onClick={() => { setFinished(false); setAnswers({}); audioStudio.seek(0); audioStudio.play() }}
                        className="btn-quiet tap h-9 px-3 text-[12px]"
                      >
                        {t('Qayta tinglash', 'Listen again')}
                      </button>
                    </div>
                  )}
                </div>

                {/* transcript */}
                <div className="card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
                    <p className="t-micro text-ink3">{t('Matn', 'Transcript')}</p>
                    <span className="t-caption num text-ink3">
                      {lesson.segments.length} {t('qator', 'lines')}
                    </span>
                  </div>
                  <ol className="max-h-[230px] overflow-y-auto p-2" data-testid="audio-transcript">
                    {lesson.segments.map((item, i) => {
                      const active = i === studio.index
                      return (
                        <li key={i}>
                          <button
                            onClick={() => audioStudio.seek(i)}
                            data-testid={`audio-seg-${i}`}
                            aria-current={active ? 'true' : undefined}
                            className={cx(
                              'flex w-full items-start gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition',
                              active ? 'bg-accentSoft' : 'hover:bg-inset',
                            )}
                          >
                            <span
                              className={cx(
                                'num mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10.5px] font-bold',
                                active ? 'bg-accent text-white' : 'bg-inset text-ink3',
                              )}
                            >
                              {i + 1}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14.5px] font-semibold leading-[22px] text-ink" lang="ko">
                                {item.ko}
                              </span>
                              <span className="t-caption block text-ink2">{tr(item.uz, item.en)}</span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>

                {/* AI Ustoz companion */}
                <div className="card overflow-hidden" data-testid="audio-companion">
                  <div className="flex items-center gap-2 border-b border-hairline px-4 py-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-white">
                      <Zap size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="t-secondary font-bold leading-tight text-ink">{t('AI Ustoz hamrohi', 'AI Ustoz companion')}</p>
                      <p className="t-caption text-ink3">{pick(lesson.title_uz, lesson.title_en)}</p>
                    </div>
                  </div>

                  <div className="flex gap-1 border-b border-hairline p-1.5">
                    {(
                      [
                        ['notes', t('Konspekt', 'Notes'), NotebookPen],
                        ['cards', t('Kartochkalar', 'Flashcards'), Layers],
                        ['quiz', t('Mini-test', 'Mini-test'), ListChecks],
                      ] as const
                    ).map(([key, label, Icon]) => (
                      <button
                        key={key}
                        onClick={() => changeTone(key)}
                        data-testid={`audio-tab-${key}`}
                        aria-pressed={tab === key}
                        className={cx(
                          'tap flex flex-1 items-center justify-center gap-1.5 rounded-[11px] py-2 text-[12.5px] font-semibold',
                          tab === key ? 'bg-accentSoft text-accent' : 'text-ink2',
                        )}
                      >
                        <Icon size={14} /> {label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4">
                    {tab === 'notes' && (
                      <div data-testid="audio-notes">
                        <p className="t-micro text-ink3">{t('ASOSIY QOIDALAR', 'KEY RULES')}</p>
                        <ul className="mt-2 space-y-2">
                          {(lang === 'en' ? lesson.notes.en : lesson.notes.uz).map((line, i) => (
                            <li key={i} className="t-secondary flex items-start gap-2 text-ink">
                              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="t-caption mt-3 rounded-[12px] bg-inset px-3 py-2 text-ink2">
                          <span className="font-semibold text-accent">{t('Kalit so‘zlar', 'Key words')}: </span>
                          {lesson.flashcards.map((c) => c.ko).join(' · ')}
                        </p>
                      </div>
                    )}

                    {tab === 'cards' && (
                      <div data-testid="audio-cards">
                        <AnimatePresence mode="wait">
                          <motion.button
                            key={`${lesson.id}-${cardIdx}-${flipped}`}
                            initial={{ opacity: 0, rotateY: -14, y: 6 }}
                            animate={{ opacity: 1, rotateY: 0, y: 0 }}
                            exit={{ opacity: 0, rotateY: 14, y: -6 }}
                            transition={{ duration: 0.18 }}
                            onClick={() => setFlipped((f) => !f)}
                            data-testid="audio-card"
                            className="flex min-h-[128px] w-full flex-col items-center justify-center rounded-[16px] bg-inset px-4 py-5 text-center"
                          >
                            <p className="text-[26px] font-extrabold leading-[34px] text-ink" lang="ko">
                              {lesson.flashcards[cardIdx]?.ko}
                            </p>
                            {flipped ? (
                              <>
                                <p className="t-secondary mt-1 text-ink2">{tr(lesson.flashcards[cardIdx]?.uz ?? '', lesson.flashcards[cardIdx]?.en ?? '')}</p>
                                {lesson.flashcards[cardIdx]?.rom && (
                                  <p className="t-caption mt-1 text-ink3">[{lesson.flashcards[cardIdx]?.rom}]</p>
                                )}
                              </>
                            ) : (
                              <p className="t-caption mt-1 text-ink3">{t('Tarjimani ko‘rish uchun bosing', 'Tap to see the meaning')}</p>
                            )}
                          </motion.button>
                        </AnimatePresence>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <button
                            onClick={() => { setFlipped(false); setCardIdx((i) => (i - 1 + lesson.flashcards.length) % lesson.flashcards.length) }}
                            className="btn-quiet tap h-9 px-3 text-[12px]"
                            aria-label={t('Avvalgi karta', 'Previous card')}
                          >
                            <ChevronLeft size={15} />
                          </button>
                          <span className="num t-caption text-ink3">
                            {cardIdx + 1} / {lesson.flashcards.length}
                          </span>
                          <button
                            onClick={() => { setFlipped(false); setCardIdx((i) => (i + 1) % lesson.flashcards.length) }}
                            data-testid="audio-card-next"
                            className="btn-quiet tap h-9 px-3 text-[12px]"
                            aria-label={t('Keyingi karta', 'Next card')}
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </div>
                    )}

                    {tab === 'quiz' && (
                      <div data-testid="audio-quiz" className="space-y-4">
                        {quiz.map((q, qi) => {
                          const chosen = answers[qi]
                          const answered = chosen !== undefined
                          const right = chosen === q.answer
                          return (
                            <div key={qi} className="rounded-[14px] bg-inset p-3.5">
                              <p className="t-micro text-ink3">
                                {qi + 1} / {quiz.length}
                              </p>
                              <p className="t-secondary mt-1 font-semibold text-ink">{tr(q.q_uz, q.q_en)}</p>
                              <div className="mt-2.5 space-y-1.5">
                                {q.options.map((opt, oi) => {
                                  const isChosen = chosen === oi
                                  const isRight = oi === q.answer
                                  return (
                                    <button
                                      key={oi}
                                      disabled={answered}
                                      onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                                      data-testid={`audio-quiz-${qi}-${oi}`}
                                      className={cx(
                                        'tap flex w-full items-center gap-2 rounded-[11px] border px-3 py-2 text-left text-[13.5px]',
                                        !answered && 'border-hairline bg-card text-ink',
                                        answered && isRight && 'border-good/50 bg-goodSoft text-good',
                                        answered && isChosen && !isRight && 'border-bad/50 bg-badSoft text-bad',
                                        answered && !isRight && !isChosen && 'border-hairline bg-card text-ink3',
                                      )}
                                    >
                                      <span className="min-w-0 flex-1">{opt}</span>
                                      {answered && isRight && <Check size={14} />}
                                    </button>
                                  )
                                })}
                              </div>
                              {answered && (
                                <p className={cx('t-caption mt-2', right ? 'text-good' : 'text-warn')} role="status">
                                  {right ? t('To‘g‘ri javob!', 'Correct!') : `${t('Yana urinib ko‘ring', 'Not quite')} — ${tr(q.hint_uz, q.hint_en)}`}
                                </p>
                              )}
                            </div>
                          )
                        })}
                        {quizDone && !finished && (
                          <button onClick={finishLesson} className="btn-primary tap" data-testid="audio-finish">
                            <Zap size={16} /> {t('Yakunlash', 'Finish')} · +{lesson.xp} XP
                          </button>
                        )}
                        {quizDone && finished && (
                          <p className="t-secondary flex items-center gap-2 font-semibold text-good">
                            <Check size={16} /> {t('Dars tugadi!', 'Lesson complete!')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
