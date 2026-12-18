import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, ChevronRight, Lightbulb, NotebookPen, RotateCcw, Sparkles } from 'lucide-react'
import { SectionLabel, cx } from './ui'
import {
  STUDIO,
  STUDIO_PLAYLIST,
  studioLang,
  type StudioTrack,
  type StudioVideo,
} from '../data/videoStudio'
import { actions, useApp } from '../lib/store'
import { agentChat } from '../lib/api'
import { studioPlayer, useStudioPlayer } from '../lib/studioPlayer'
import { cloudAvailable } from '../lib/api'
import { pick, useUiLang } from '../lib/i18n'

/**
 * The Video Studio: a verified YouTube lesson, the notes you keep on it, the cards you flip, and the
 * quiz that follows. Notes are saved in the store (`videoNotes`) and therefore travel to the other
 * device through `/api/sync` like every other piece of progress.
 *
 * «AI Xulosa» asks AI Ustoz for a structured summary of this lesson — it is marked as AI-made, never
 * as the official video script.
 */
type TrackPick = StudioTrack | 'all'

/** What each pick contains: General = Ibrat (0%) + TTMIK / GO! Billy; All = every verified lesson. */
const poolFor = (pick: TrackPick): StudioVideo[] => {
  if (pick === 'all') return STUDIO
  if (pick === 'general') return STUDIO.filter((v) => v.track === 'starter' || v.track === 'general')
  return STUDIO.filter((v) => v.track === pick)
}

export function VideoStudio({ onBack, initialTrack }: { onBack: () => void; initialTrack?: StudioTrack }) {
  const s = useApp()
  const lang = useUiLang()
  // Default strictly to the active app track (General = Ibrat + TTMIK + GO! Billy).
  const appTrack: StudioTrack = s.track === 'kiip' ? 'kiip' : s.track === 'topik' ? 'topik' : 'general'
  const startPick: TrackPick =
    !initialTrack ? appTrack : initialTrack === 'starter' && appTrack === 'general' ? 'general' : initialTrack
  const [track, setTrack] = useState<TrackPick>(startPick)
  // In `en` the English-taught lessons come first; in `uz` the Ibrat Farzandlari and KIIP set does.
  // The learner can pin one language or browse both.
  const [filter, setFilter] = useState<'auto' | 'uz' | 'en'>('auto')
  const [openId, setOpenId] = useState<string | null>(null)
  const list = useMemo(() => {
    const base = [...poolFor(track)].sort((a, b) => a.level - b.level)
    if (filter !== 'auto') return base.filter((v) => studioLang(v) === filter)
    const want = lang
    return [...base.filter((v) => studioLang(v) === want), ...base.filter((v) => studioLang(v) !== want)]
  }, [track, filter, lang])
  const chipOf = (t: TrackPick) =>
    t === 'all'
      ? pick('Barchasi', 'All')
      : t === 'general'
        ? pick('Umumiy koreys', 'General Korean')
        : t === 'starter'
          ? '0% · Hangul'
          : t === 'topik'
            ? 'TOPIK I & II'
            : 'KIIP'
  const chips: TrackPick[] = Array.from(new Set<TrackPick>([startPick, 'all']))
  const noteOf = (t: TrackPick) =>
    t === 'all'
      ? pick('Barcha tekshirilgan darslar: 0% Hangul, Umumiy, KIIP va TOPIK.', 'Every verified lesson: 0% Hangul, General, KIIP and TOPIK.')
      : t === 'general'
        ? pick(
            'Ibrat Farzandlari (0% Hangul) · Talk To Me In Korean · GO! Billy Korean',
            'Ibrat Farzandlari (0% Hangul) · Talk To Me In Korean · GO! Billy Korean',
          )
        : t === 'topik'
          ? pick('TOPIK tinglash, o‘qish va mock tahlillari.', 'TOPIK listening, reading and mock walkthroughs.')
          : t === 'kiip'
            ? pick('Yun Korean TOPIK kanalidagi 3- va 4-bosqich darslari.', 'Stage 3 and 4 lessons from the Yun Korean TOPIK channel.')
            : pick('O‘zbek tilida tushuntirilgan 0% boshlang‘ich darslar.', '0% beginner lessons explained in Uzbek.')
  const video = openId ? STUDIO.find((v) => v.id === openId) ?? null : null

  /* One player for the whole app: opening a lesson hands it to `StudioPlayer`, and leaving the
     screen docks it at the bottom instead of stopping it. */
  const openLesson = (v: StudioVideo) => {
    setOpenId(v.id)
    studioPlayer.open(v)
  }
  const leave = () => {
    // The lesson keeps playing: back docks it and shows the list, and leaving the screen keeps it
    // docked. Only the dock's own × stops the video.
    if (video) {
      studioPlayer.minimize()
      setOpenId(null)
      return
    }
    studioPlayer.minimize()
    studioPlayer.closeScreen()
    onBack()
  }

  // Expanding the dock brings the learner back to the lesson they were watching.
  const dock = useStudioPlayer()
  useEffect(() => {
    if (dock.open && dock.video && !openId) setOpenId(dock.video.id)
    // only on mount: later changes are the learner's own taps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="fixed inset-0 z-[48] overflow-y-auto overscroll-contain bg-canvas" data-testid="video-studio">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-28 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={leave}
            aria-label={pick('Orqaga', 'Back')}
            data-testid="studio-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-ink3">{pick('VIDEO STUDIO', 'VIDEO STUDIO')}</p>
          </div>
          <span className="chip-grey num">{list.length}/{STUDIO.length}</span>
        </div>

        {video ? (
          <Lesson
            video={video}
            onClose={() => {
              studioPlayer.close()
              setOpenId(null)
            }}
            lang={lang}
          />
        ) : (
          <>
            <h2 className="t-display mt-3">{pick('Video darslar', 'Video lessons')}</h2>
            <p className="t-secondary mt-1 text-ink2">
              {pick(
                'Tekshirilgan YouTube darslari: 0% dan 100% gacha, har biriga konspekt, kartochka va test.',
                'Verified YouTube lessons from 0% to 100%, each with notes, cards and a quiz.',
              )}
            </p>

            <div className="mt-4 flex items-center gap-1.5">
              {(
                [
                  { key: 'auto', uz: 'Avto', en: 'Auto' },
                  { key: 'en', uz: 'English', en: 'English' },
                  { key: 'uz', uz: 'O‘zbekcha', en: 'Uzbek' },
                ] as const
              ).map((f) => {
                const on = filter === f.key
                return (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    aria-pressed={on}
                    data-testid={`studio-lang-${f.key}`}
                    className={cx(
                      'tap rounded-full border px-3 py-1.5 text-[11.5px] font-semibold',
                      on ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                    )}
                  >
                    {pick(f.uz, f.en)}
                  </button>
                )
              })}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {chips.map((t) => {
                const on = t === track
                return (
                  <button
                    key={t}
                    onClick={() => setTrack(t)}
                    aria-pressed={on}
                    data-testid={`studio-${t}`}
                    className={cx(
                      'tap flex-1 rounded-[14px] border px-2 py-2 text-center',
                      on ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                    )}
                  >
                    <span className="t-caption block truncate font-semibold">{chipOf(t)}</span>
                    <span className="num t-caption block text-[10px] text-ink3">{poolFor(t).length}</span>
                  </button>
                )
              })}
            </div>
            <p className="t-caption mt-2 text-ink3">{noteOf(track)}</p>

            <div className="mt-3 space-y-2.5">
              {list.map((v) => {
                const note = s.videoNotes[v.id]
                const best = s.videoQuiz[v.id]?.best
                return (
                  <button
                    key={v.id}
                    onClick={() => openLesson(v)}
                    data-testid={`studio-video-${v.id}`}
                    className="card tap w-full p-3.5 text-left"
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-accentSoft text-[11px] font-extrabold text-accent">
                        {v.level}%
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-headline block truncate">{pick(v.title_uz, v.title_en)}</span>
                        <span className="t-caption mt-0.5 block truncate text-ink3">
                          {v.author} · {v.minutes} {pick('daqiqa', 'min')} ·{' '}
                          {studioLang(v) === 'en' ? 'English' : pick('O‘zbekcha', 'Uzbek')}
                        </span>
                        <span className="t-secondary mt-1 block text-ink2">{pick(v.desc_uz, v.desc_en)}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="chip-grey num">{v.cards.length} {pick('karta', 'cards')}</span>
                          <span className="chip-grey num">{v.quiz.length} {pick('savol', 'questions')}</span>
                          {note ? <span className="chip-blue">{pick('konspekt', 'notes')}</span> : null}
                          {best ? <span className="chip-good num">{best}%</span> : null}
                        </span>
                      </span>
                      <ChevronRight size={17} className="mt-1 shrink-0 text-ink3" />
                    </div>
                    <div className="bar mt-2.5">
                      <i style={{ width: `${v.level}%` }} />
                    </div>
                  </button>
                )
              })}
            </div>

            <a
              href={STUDIO_PLAYLIST}
              target="_blank"
              rel="noreferrer"
              className="t-caption mt-4 flex items-center gap-1 font-semibold text-accent"
            >
              {pick('To‘liq pleylistni ochish', 'Open the full playlist')} <ArrowRight size={12} />
            </a>
          </>
        )}
      </div>
    </div>
  )
}

function Lesson({ video, onClose, lang }: { video: StudioVideo; onClose: () => void; lang: string }) {
  const s = useApp()
  const saved = s.videoNotes[video.id]?.text ?? ''
  const [draft, setDraft] = useState(saved)
  const [savedFlash, setSavedFlash] = useState(false)
  const [ai, setAi] = useState<{ text: string; busy: boolean; error: string }>({ text: '', busy: false, error: '' })
  const [card, setCard] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [hint, setHint] = useState<number | null>(null)

  useEffect(() => {
    setDraft(saved)
  }, [video.id])

  const correct = useMemo(
    () => video.quiz.filter((q, i) => answers[i] === q.answer).length,
    [answers, video.quiz],
  )
  const allAnswered = Object.keys(answers).length === video.quiz.length

  const save = () => {
    actions.setVideoNote(video.id, draft.trim())
    setSavedFlash(true)
    window.setTimeout(() => setSavedFlash(false), 1600)
  }

  const askAi = async () => {
    if (!cloudAvailable) {
      setAi({ text: '', busy: false, error: pick('AI hozir mavjud emas — konspektni o‘zingiz yozing.', 'AI is unavailable — write your own notes.') })
      return
    }
    setAi({ text: '', busy: true, error: '' })
    try {
      const out = await agentChat({
        message:
          lang === 'en'
            ? `Summarise this video lesson as 4 short key points and 3 example sentences in Korean with English glosses. Title: ${video.title_en}. Topic: ${video.desc_en}. Answer in English, max 120 words, plain text.`
            : `Shu video darsni 4 ta qisqa asosiy nuqta va koreyscha 3 misol gap bilan (o‘zbekcha izohi bilan) xulosala. Sarlavha: ${video.title_uz}. Mavzu: ${video.desc_uz}. O‘zbek tilida, 120 so‘zdan ko‘p emas, oddiy matn.`,
        appContext: { screen: 'VideoStudio', video: { id: video.id, level: video.level, track: video.track } },
        history: [],
        screen: 'VideoStudio',
        lang: lang === 'en' ? 'en' : 'uz',
      })
      setAi({ text: out.reply, busy: false, error: '' })
    } catch (e) {
      setAi({
        text: '',
        busy: false,
        error: pick('AI javob bermadi — quyidagi asosiy nuqtalardan foydalaning.', 'AI did not answer — use the key points below.'),
      })
    }
  }

  const finishQuiz = () => {
    const best = Math.round((correct / video.quiz.length) * 100)
    actions.award({ xp: 15, correct })
    actions.setVideoQuizBest(video.id, best)
  }

  const current = video.cards[card]

  return (
    <>
      <h2 className="t-display mt-2">{pick(video.title_uz, video.title_en)}</h2>
      <p className="t-caption mt-1 text-ink3">
        {video.author} · {video.minutes} {pick('daqiqa', 'min')} · {video.level}% ·{' '}
        {video.track === 'starter' ? pick('0% boshlang‘ich', '0% starter') : video.track.toUpperCase()}
      </p>

      {/* the player itself is the app-level StudioPlayer, floating over this space */}
      <div className="mt-3 aspect-video w-full rounded-[16px] bg-inset" data-testid="studio-player-slot" />

      <div className="mt-4">
        <SectionLabel>{pick('ASOSIY NUQTALAR', 'KEY POINTS')}</SectionLabel>
        <ul className="mt-2 space-y-1.5">
          {(lang === 'en' ? video.points_en : video.points_uz).map((p) => (
            <li key={p} className="t-secondary flex gap-2 text-ink2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              {p}
            </li>
          ))}
        </ul>
      </div>

      {/* notes */}
      <div className="mt-5">
        <SectionLabel right={saved ? pick('saqlangan', 'saved') : undefined}>{pick('KONSPEKT', 'NOTES')}</SectionLabel>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={4}
          data-testid="studio-notes"
          placeholder={pick('Shu darsdan eslatmalaringiz…', 'Your notes from this lesson…')}
          className="mt-2 w-full resize-y rounded-[14px] border border-hairline bg-card p-3 text-[14px] leading-[21px] text-ink outline-none"
        />
        <div className="mt-2 flex gap-2">
          <button onClick={save} data-testid="studio-notes-save" className="btn-primary tap h-11 flex-1 justify-center text-[14px]">
            <NotebookPen size={15} />
            {savedFlash ? pick('Saqlandi', 'Saved') : pick('Saqlash', 'Save')}
          </button>
          <button onClick={askAi} data-testid="studio-ai" className="btn-quiet tap h-11 flex-1 justify-center text-[14px]">
            <Sparkles size={15} />
            {ai.busy ? pick('Yozilmoqda…', 'Writing…') : pick('AI Xulosa', 'AI notes')}
          </button>
        </div>
        {ai.error ? <p className="t-caption mt-2 text-bad">{ai.error}</p> : null}
        {ai.text ? (
          <div className="mt-2 rounded-[14px] border border-hairline bg-inset p-3">
            <p className="t-secondary whitespace-pre-wrap text-ink">{ai.text}</p>
            <button
              onClick={() => setDraft((d) => (d ? `${d}\n\n${ai.text}` : ai.text))}
              className="t-caption mt-2 font-semibold text-accent"
            >
              {pick('Konspektga qo‘shish', 'Add to my notes')}
            </button>
          </div>
        ) : null}
      </div>

      {/* flashcards */}
      <div className="mt-6">
        <SectionLabel right={`${card + 1}/${video.cards.length}`}>{pick('KARTOCHKALAR', 'FLASHCARDS')}</SectionLabel>
        <button
          onClick={() => setFlipped((f) => !f)}
          data-testid="studio-card"
          className="mt-2 w-full [perspective:900px]"
          aria-label={pick('Kartani aylantirish', 'Flip the card')}
        >
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="relative h-[150px] w-full [transform-style:preserve-3d]"
          >
            <div className="absolute inset-0 grid place-items-center rounded-[18px] border border-hairline bg-card p-4 [backface-visibility:hidden]">
              <span className="text-[30px] font-bold leading-none" lang="ko">
                {current.ko}
              </span>
              <span className="t-caption absolute bottom-3 text-ink3">{pick('bosing — ma’noni ko‘rish', 'tap to see the meaning')}</span>
            </div>
            <div className="absolute inset-0 grid place-items-center rounded-[18px] border border-accent/30 bg-accentSoft p-4 [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <span className="t-headline text-center">{current.ro}</span>
              <span className="t-secondary mt-1 block text-center text-ink2">{pick(current.uz, current.en)}</span>
            </div>
          </motion.div>
        </button>
        <div className="mt-2 flex items-center justify-between">
          <button
            onClick={() => {
              setFlipped(false)
              setCard((c) => (c - 1 + video.cards.length) % video.cards.length)
            }}
            className="btn-quiet tap h-10 px-4 text-[13px]"
          >
            {pick('Oldingi', 'Previous')}
          </button>
          <button
            onClick={() => {
              setFlipped(false)
              setCard((c) => (c + 1) % video.cards.length)
            }}
            data-testid="studio-card-next"
            className="btn-quiet tap h-10 px-4 text-[13px]"
          >
            <RotateCcw size={13} />
            {pick('Keyingi karta', 'Next card')}
          </button>
        </div>
      </div>

      {/* quiz */}
      <div className="mt-6">
        <SectionLabel right={`${correct}/${video.quiz.length}`}>{pick('VIDEODAN KEYIN TEST', 'QUIZ AFTER THE VIDEO')}</SectionLabel>
        <div className="mt-2 space-y-2.5">
          {video.quiz.map((q, qi) => {
            const chosen = answers[qi]
            const answered = chosen !== undefined
            return (
              <div key={q.q_uz} className="card p-3.5">
                <p className="t-headline">{pick(q.q_uz, q.q_en)}</p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {q.options.map((opt, oi) => {
                    const right = answered && oi === q.answer
                    const wrong = answered && oi === chosen && oi !== q.answer
                    return (
                      <button
                        key={opt}
                        disabled={answered}
                        data-testid={`studio-opt-${qi}-${oi}`}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        className={cx(
                          'tap rounded-[12px] border px-2 py-2 text-[13.5px] font-semibold',
                          right && 'border-good bg-goodSoft text-good',
                          wrong && 'border-bad bg-badSoft text-bad',
                          !answered && 'border-hairline bg-card text-ink',
                          answered && !right && !wrong && 'border-hairline bg-card text-ink3',
                        )}
                        lang={/[가-힣]/.test(opt) ? 'ko' : undefined}
                      >
                        {right ? <Check size={12} className="mr-1 inline" /> : null}
                        {opt}
                      </button>
                    )
                  })}
                </div>
                {!answered ? (
                  <button
                    onClick={() => setHint(hint === qi ? null : qi)}
                    className="t-caption mt-2 flex items-center gap-1 font-semibold text-accent"
                  >
                    <Lightbulb size={12} /> {pick('Maslahat', 'Hint')}
                  </button>
                ) : null}
                {hint === qi && !answered ? (
                  <p className="t-caption mt-1.5 rounded-[10px] bg-accentSoft px-2.5 py-1.5 text-accent">{pick(q.hint_uz, q.hint_en)}</p>
                ) : null}
              </div>
            )
          })}
        </div>
        <AnimatePresence>
          {allAnswered ? (
            <motion.button
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={finishQuiz}
              data-testid="studio-quiz-finish"
              className="btn-primary tap mt-3 h-12 w-full justify-center text-[15px]"
            >
              {pick('Natijani saqlash', 'Save the result')} · +15 XP
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      <p className="t-caption mt-4 text-ink3">
        {pick(
          'Video muallifning o‘z kanalida — youtube-nocookie orqali joylashtirilgan. AI xulosa rasmiy matn emas.',
          'The video plays from the author’s own channel through youtube-nocookie. AI notes are not the official script.',
        )}
      </p>

      <button onClick={onClose} className="btn-quiet tap mt-4 h-11 w-full justify-center text-[14px]">
        {pick('Boshqa videolar', 'Other videos')}
      </button>
    </>
  )
}
