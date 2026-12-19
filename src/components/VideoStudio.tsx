import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, ChevronRight, Lightbulb, NotebookPen, RotateCcw, Zap } from 'lucide-react'
import { SectionLabel, cx } from './ui'
import { StudioFrame } from './StudioPlayer'
import {
  STUDIO_PLAYLIST,
  STUDIO_PLAYLIST_EN,
  studioLang,
  studioPoolFor,
  type StudioTrack,
  type StudioTrackPick,
  type StudioVideo,
} from '../data/videoStudio'
import { actions, useApp } from '../lib/store'
import { cloudAvailable, studioStudyPack, type StudioPack } from '../lib/api'
import { studioPlayer, useStudioPlayer } from '../lib/studioPlayer'
import {
  formatStudioPackNotes,
  mergeStudioCards,
  mergeStudioQuiz,
  readLocalStudioPack,
  writeLocalStudioPack,
} from '../lib/studioPack'
import { pick, useUiLang } from '../lib/i18n'

/**
 * The Video Studio: a verified YouTube lesson, the notes you keep on it, the cards you flip, and the
 * quiz that follows. Notes are saved in the store (`videoNotes`) and therefore travel to the other
 * device through `/api/sync` like every other piece of progress.
 *
 * The YouTube iframe lives in normal document flow inside the lesson (see `StudioFrame`), so iOS
 * Safari scrolls it together with the notes, cards and quiz instead of detaching a fixed frame over
 * them. While a lesson is docked in the background, the same screen stays mounted out of the way and
 * the iframe shrinks to a hidden 1px holder so playback continues without being reparented.
 *
 * «AI Xulosa» asks AI Ustoz for the Deep AI Study Pack (notes, subtitles, 8+ flashcards and 5+ quiz
 * questions built from the lesson's own title and key points via Gemini, cached per video + language).
 * It is marked as AI-made, never as the official video script.
 *
 * Language matching is strict: the English interface lists only English-taught lessons and the
 * O‘zbekcha interface only Uzbek-taught lessons, in Video Studio and in Bugun's video card alike.
 */
type TrackPick = StudioTrackPick

export function VideoStudio({ onBack, initialTrack }: { onBack: () => void; initialTrack?: StudioTrack }) {
  const s = useApp()
  const lang = useUiLang()
  const dock = useStudioPlayer()
  const hidden = dock.screen === null
  const video = dock.video
  const showLesson = Boolean(dock.open && video)

  // Default strictly to the active app track (General = Ibrat + TTMIK + GO! Billy).
  const appTrack: StudioTrack = s.track === 'kiip' ? 'kiip' : s.track === 'topik' ? 'topik' : 'general'
  const startPick: TrackPick =
    !initialTrack ? appTrack : initialTrack === 'starter' && appTrack === 'general' ? 'general' : initialTrack
  const [track, setTrack] = useState<TrackPick>(startPick)
  // In `en` the English-taught lessons come first; in `uz` the Ibrat Farzandlari and KIIP set does.
  // The learner can pin one language or browse both.
  const [filter, setFilter] = useState<'auto' | 'uz' | 'en'>('auto')
  const prevScreen = useRef<StudioTrack | null>(dock.screen)

  // Opening the studio screen from Materiallar (or expanding the dock) starts on that screen's
  // track and language pick, like a fresh open. The screen stays mounted while a lesson is docked,
  // so the single iframe is never detached in the background.
  useEffect(() => {
    if (dock.screen && dock.screen !== prevScreen.current) {
      setTrack(startPick)
      setFilter('auto')
    }
    prevScreen.current = dock.screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dock.screen, startPick])

  const list = useMemo(() => studioPoolFor(track, { lang, filter }), [track, filter, lang])
  // Every count and every list follows the active language: `auto` = the interface language.
  const activeLang: 'uz' | 'en' = filter === 'auto' ? lang : filter
  const poolFor = (pickKey: TrackPick): StudioVideo[] => studioPoolFor(pickKey, { lang, filter })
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
      ? pick(
          'Barcha tekshirilgan darslar: 0% Hangul, Umumiy, KIIP va TOPIK.',
          'Every verified English-taught lesson: General Korean, KIIP and TOPIK.',
        )
      : t === 'general'
        ? pick(
            'Ibrat Farzandlari (0% Hangul) — o‘zbek tilida tushuntirilgan darslar.',
            'Talk To Me In Korean · GO! Billy Korean — English-taught from Hangul to intermediate.',
          )
        : t === 'topik'
          ? pick(
              'TOPIK tinglash, o‘qish va mock tahlillari.',
              'English-taught TOPIK I & II: introduction, listening, reading and writing strategies.',
            )
          : t === 'kiip'
            ? pick(
                'Yun Korean TOPIK kanalidagi 3- va 4-bosqich darslari.',
                'English-taught KIIP: K-Catalogue, EASY KOREAN ACADEMY, HanSups and Say Speaking.',
              )
            : pick('O‘zbek tilida tushuntirilgan 0% boshlang‘ich darslar.', '0% beginner lessons explained in Uzbek.')

  /* One player for the whole app: opening a lesson hands it to the shared studio state, and leaving
     the lesson docks it at the bottom instead of stopping it. */
  const openLesson = (v: StudioVideo) => {
    studioPlayer.open(v)
  }
  const leave = () => {
    // Back from a lesson docks the player and shows the list; back from the list closes the screen
    // and returns to the tab that opened it. Only closing the video itself stops playback.
    if (showLesson) {
      studioPlayer.minimize()
      return
    }
    studioPlayer.minimize()
    studioPlayer.closeScreen()
    onBack()
  }

  return (
    <div
      data-testid={hidden ? 'video-studio-hidden' : 'video-studio'}
      aria-hidden={hidden || undefined}
      className={
        hidden
          ? 'pointer-events-none fixed left-0 top-0 z-[-1] h-px w-px overflow-hidden opacity-0'
          : 'fixed inset-0 z-[48] overflow-y-auto overscroll-contain bg-canvas'
      }
    >
      <div className="mx-auto w-full max-w-[560px] px-6 pb-28 pt-2">
        {!hidden && (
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
            <span className="chip-grey num">{list.length}/{poolFor('all').length}</span>
          </div>
        )}

        {!hidden && showLesson && video && (
          <>
            <h2 className="t-display mt-2">{pick(video.title_uz, video.title_en)}</h2>
            <p className="t-caption mt-1 text-ink3">
              {video.author} · {video.minutes} {pick('daqiqa', 'min')} · {video.level}% ·{' '}
              {video.track === 'starter' ? pick('0% boshlang‘ich', '0% starter') : video.track.toUpperCase()}
            </p>
          </>
        )}

        {/* The one YouTube iframe: in normal document flow in the lesson (never fixed/sticky or
            transformed over the scrolling content), or a hidden 1px holder while docked. */}
        {video && (
          <div
            data-testid={showLesson ? 'studio-player-card' : 'studio-player-docked'}
            className={
              showLesson
                ? 'relative mt-3 w-full aspect-video rounded-2xl overflow-hidden bg-black'
                : 'pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0'
            }
          >
            <StudioFrame />
          </div>
        )}

        {!hidden && showLesson && video && (
          <LessonBody key={video.id} video={video} onClose={() => studioPlayer.close()} lang={lang} />
        )}

        {!hidden && !showLesson && (
          <>
            <h2 className="t-display mt-3">{pick('Video darslar', 'Video lessons')}</h2>
            <p className="t-secondary mt-1 text-ink2">
              {pick(
                'Tekshirilgan YouTube darslari: 0% dan 100% gacha, har biriga konspekt, kartochka va test.',
                'Verified YouTube lessons taught in English from 0% to 100%, each with notes, cards and a quiz.',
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
              href={activeLang === 'en' ? STUDIO_PLAYLIST_EN : STUDIO_PLAYLIST}
              target="_blank"
              rel="noreferrer"
              className="t-caption mt-4 flex items-center gap-1 font-semibold text-accent"
            >
              {activeLang === 'en'
                ? 'Talk To Me In Korean on YouTube'
                : pick('To‘liq pleylistni ochish', 'Open the full playlist')} <ArrowRight size={12} />
            </a>
          </>
        )}
      </div>
    </div>
  )
}

function LessonBody({ video, onClose, lang }: { video: StudioVideo; onClose: () => void; lang: string }) {
  const s = useApp()
  const uiLang: 'uz' | 'en' = lang === 'en' ? 'en' : 'uz'
  const saved = s.videoNotes[video.id]?.text ?? ''
  const [draft, setDraft] = useState(saved)
  const [savedFlash, setSavedFlash] = useState(false)
  const [pack, setPack] = useState<StudioPack | null>(() => readLocalStudioPack(video.id, uiLang))
  const [packBusy, setPackBusy] = useState(false)
  const [packError, setPackError] = useState('')
  const [packMeta, setPackMeta] = useState<{ cached?: boolean; model?: string } | null>(null)
  const [card, setCard] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [hint, setHint] = useState<number | null>(null)

  useEffect(() => {
    setDraft(saved)
  }, [video.id])

  // A pack cached on this device for the new interface language loads immediately.
  useEffect(() => {
    setPack(readLocalStudioPack(video.id, uiLang))
  }, [video.id, uiLang])

  const cards = useMemo(() => mergeStudioCards(video.cards, pack, uiLang), [video.cards, pack, uiLang])
  const quiz = useMemo(() => mergeStudioQuiz(video.quiz, pack), [video.quiz, pack])
  const aiCards = Math.max(0, cards.length - video.cards.length)
  const aiQuiz = Math.max(0, quiz.length - video.quiz.length)

  const correct = useMemo(
    () => quiz.filter((q, i) => answers[i] === q.answer).length,
    [answers, quiz],
  )
  const allAnswered = quiz.length > 0 && Object.keys(answers).length === quiz.length

  const save = () => {
    actions.setVideoNote(video.id, draft.trim())
    setSavedFlash(true)
    window.setTimeout(() => setSavedFlash(false), 1600)
  }

  const askAi = async () => {
    if (!cloudAvailable) {
      setPackError(pick('AI hozir mavjud emas — konspektni o‘zingiz yozing.', 'AI is unavailable — write your own notes.'))
      return
    }
    setPackBusy(true)
    setPackError('')
    try {
      const res = await studioStudyPack({
        videoId: video.id,
        lang: uiLang,
        video: {
          yt: video.yt,
          title_uz: video.title_uz,
          title_en: video.title_en,
          author: video.author,
          minutes: video.minutes,
          level: video.level,
          track: video.track,
          desc_uz: video.desc_uz,
          desc_en: video.desc_en,
          points_uz: video.points_uz,
          points_en: video.points_en,
          cards: video.cards,
        },
      })
      setPack(res.pack)
      setPackMeta({ cached: res.cached, model: res.model })
      writeLocalStudioPack(video.id, uiLang, res.pack)
    } catch (e) {
      setPackError(
        pick(
          'AI javob bermadi — birozdan keyin qayta urinib ko‘ring.',
          'AI did not answer — try again in a moment.',
        ),
      )
    } finally {
      setPackBusy(false)
    }
  }

  const finishQuiz = () => {
    if (quiz.length === 0) return
    const best = Math.round((correct / quiz.length) * 100)
    actions.award({ xp: 15, correct })
    actions.setVideoQuizBest(video.id, best)
  }

  const current = cards[Math.min(card, Math.max(0, cards.length - 1))]

  return (
    <>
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
          className="mt-2 w-full resize-y rounded-[14px] border border-hairline bg-card p-3 text-[14px] leading-[21px] text-ink"
        />
        <div className="mt-2 flex gap-2">
          <button onClick={save} data-testid="studio-notes-save" className="btn-primary tap h-11 flex-1 justify-center text-[14px]">
            <NotebookPen size={15} />
            {savedFlash ? pick('Saqlandi', 'Saved') : pick('Saqlash', 'Save')}
          </button>
          <button
            onClick={askAi}
            disabled={packBusy}
            data-testid="studio-ai"
            data-busy={packBusy ? 'true' : 'false'}
            className="btn-quiet tap h-11 flex-1 justify-center text-[14px]"
          >
            <Zap size={15} />
            {packBusy ? pick('AI Xulosa tayyorlanmoqda…', 'Building AI Summary…') : pick('AI Xulosa', 'AI Summary')}
          </button>
        </div>
        {packError ? <p className="t-caption mt-2 text-bad" data-testid="studio-ai-error">{packError}</p> : null}

        {pack ? (
          <div className="mt-2 rounded-[16px] border border-accent/30 bg-card p-3.5" data-testid="studio-ai-pack">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip-blue">Deep AI Study Pack</span>
              {packMeta?.cached ? <span className="chip-grey">{pick('kesh', 'cached')}</span> : null}
              <span className="chip-good num ml-auto">+{aiCards} {pick('karta', 'cards')} · +{aiQuiz} {pick('savol', 'quiz')}</span>
            </div>
            <h3 className="t-headline mt-2" data-testid="studio-ai-title">{pack.title}</h3>
            <p className="t-secondary mt-1 text-ink2" data-testid="studio-ai-overview">{pack.overview}</p>

            {(pack.grammar?.length ?? 0) > 0 && (
              <div className="mt-3" data-testid="studio-ai-grammar">
                <p className="t-micro text-ink3">{pick('GRAMMATIKA QOLIPLARI', 'GRAMMAR PATTERNS')}</p>
                <div className="mt-1.5 space-y-2">
                  {pack.grammar.map((g, gi) => (
                    <div key={`${g.pattern}-${gi}`} className="rounded-[12px] border border-hairline bg-inset/60 p-2.5" data-testid={`studio-ai-grammar-${gi}`}>
                      <p className="t-secondary font-bold text-ink" lang={/[가-힣]/.test(g.pattern) ? 'ko' : undefined}>{g.pattern}</p>
                      <p className="t-caption mt-1 leading-[18px] text-ink2">{g.explanation}</p>
                      {(g.examples?.length ?? 0) > 0 && (
                        <ul className="mt-1.5 space-y-1">
                          {g.examples.map((ex, ei) => (
                            <li key={ei} className="t-caption leading-[18px] text-ink2">
                              <span lang="ko" className="font-semibold text-ink">{ex.ko}</span>
                              {ex.ro ? <span className="text-ink3"> · {ex.ro}</span> : null}
                              <span className="block">{ex.meaning}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(pack.usageRules?.length ?? 0) > 0 && (
              <div className="mt-3" data-testid="studio-ai-rules">
                <p className="t-micro text-ink3">{pick('FOYDALANISH QOIDALARI', 'USAGE RULES')}</p>
                <ul className="mt-1.5 space-y-1">
                  {pack.usageRules.map((r, ri) => (
                    <li key={ri} className="t-caption flex gap-2 leading-[18px] text-ink2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(pack.cultureTips?.length ?? 0) > 0 && (
              <div className="mt-3" data-testid="studio-ai-culture">
                <p className="t-micro text-ink3">{pick('MADANIYAT MASLAHATLARI', 'CULTURE TIPS')}</p>
                <ul className="mt-1.5 space-y-1">
                  {pack.cultureTips.map((c, ci) => (
                    <li key={ci} className="t-caption flex gap-2 leading-[18px] text-ink2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(pack.subtitles?.length ?? 0) > 0 && (
              <div className="mt-3" data-testid="studio-ai-subtitles">
                <p className="t-micro text-ink3">{pick('ASOSIY SUBTITLAR / DIALOG HIGHLIGHTS', 'KEY SUBTITLES / DIALOGUE HIGHLIGHTS')}</p>
                <div className="mt-1.5 space-y-1.5">
                  {pack.subtitles.map((sub, si) => (
                    <div key={si} className="rounded-[10px] border border-hairline bg-inset/60 px-2.5 py-1.5" data-testid={`studio-ai-subtitle-${si}`}>
                      <p className="t-secondary font-semibold text-ink" lang="ko">{sub.ko}</p>
                      {sub.ro ? <p className="t-caption text-ink3">{sub.ro}</p> : null}
                      <p className="t-caption text-ink2">{sub.meaning}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pack.studyTip ? (
              <p className="t-caption mt-3 rounded-[10px] bg-accentSoft px-2.5 py-1.5 text-accent" data-testid="studio-ai-tip">
                {pack.studyTip}
              </p>
            ) : null}

            <p className="t-caption mt-2 text-ink3">
              {pick(
                'Dars sarlavhasi va asosiy nuqtalari asosida tuzilgan AI o‘quv paketi — YouTube ovozi yoki matni o‘qilmaydi.',
                'AI study pack built from the lesson title and key points — YouTube audio or transcripts are not read.',
              )}
            </p>
            <button
              onClick={() => {
                const text = formatStudioPackNotes(pack)
                setDraft((d) => (d ? `${d}\n\n${text}` : text))
              }}
              data-testid="studio-ai-add-notes"
              className="t-caption mt-2 font-semibold text-accent"
            >
              {pick('Konspektga qo‘shish', 'Add to my notes')}
            </button>
          </div>
        ) : null}
      </div>

      {/* flashcards */}
      <div
        className="mt-6"
        data-testid="studio-cards"
        data-total={cards.length}
        data-ai-count={aiCards}
      >
        <SectionLabel right={`${Math.min(card + 1, cards.length)}/${cards.length}${aiCards > 0 ? ` · AI +${aiCards}` : ''}`}>
          {pick('KARTOCHKALAR', 'FLASHCARDS')}
        </SectionLabel>
        <button
          onClick={() => setFlipped((f) => !f)}
          data-testid="studio-card"
          data-ai={current?.ai ? 'true' : 'false'}
          className="mt-2 w-full [perspective:900px]"
          aria-label={pick('Kartani aylantirish', 'Flip the card')}
        >
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="relative h-[150px] w-full [transform-style:preserve-3d]"
          >
            <div className="absolute inset-0 grid place-items-center rounded-[18px] border border-hairline bg-card p-4 [backface-visibility:hidden]">
              {current?.ai ? <span className="chip-blue absolute left-3 top-3 px-1.5 py-0 text-[9px]">AI</span> : null}
              <span className="text-[30px] font-bold leading-none" lang="ko">
                {current?.ko}
              </span>
              <span className="t-caption absolute bottom-3 text-ink3">{pick('bosing — ma’noni ko‘rish', 'tap to see the meaning')}</span>
            </div>
            <div className="absolute inset-0 grid place-items-center rounded-[18px] border border-accent/30 bg-accentSoft p-4 [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <span className="t-headline text-center">{current?.ro}</span>
              <span className="t-secondary mt-1 block text-center text-ink2">{current ? pick(current.uz, current.en) : ''}</span>
            </div>
          </motion.div>
        </button>
        <div className="mt-2 flex items-center justify-between">
          <button
            onClick={() => {
              setFlipped(false)
              setCard((c) => (c - 1 + cards.length) % cards.length)
            }}
            data-testid="studio-card-prev"
            className="btn-quiet tap h-10 px-4 text-[13px]"
          >
            {pick('Oldingi', 'Previous')}
          </button>
          <button
            onClick={() => {
              setFlipped(false)
              setCard((c) => (c + 1) % cards.length)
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
      <div className="mt-6" data-testid="studio-quiz" data-total={quiz.length} data-ai-count={aiQuiz}>
        <SectionLabel right={`${correct}/${quiz.length}${aiQuiz > 0 ? ` · AI +${aiQuiz}` : ''}`}>
          {pick('VIDEODAN KEYIN TEST', 'QUIZ AFTER THE VIDEO')}
        </SectionLabel>
        <div className="mt-2 space-y-2.5">
          {quiz.map((q, qi) => {
            const chosen = answers[qi]
            const answered = chosen !== undefined
            return (
              <div
                key={`${q.q_uz}-${qi}`}
                className="card p-3.5"
                data-testid={`studio-quiz-${qi}`}
                data-ai={q.ai ? 'true' : 'false'}
              >
                <div className="flex items-start gap-2">
                  <p className="t-headline flex-1">{pick(q.q_uz, q.q_en)}</p>
                  {q.ai ? <span className="chip-blue shrink-0 px-1.5 py-0 text-[9px]">AI</span> : null}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {(lang === 'en' && q.options_en?.length === q.options.length ? q.options_en : q.options).map((opt, oi) => {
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
                {!answered && (q.hint_uz || q.hint_en) ? (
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
                {answered && q.explanation ? (
                  <p
                    className="t-caption mt-2 rounded-[10px] bg-inset px-2.5 py-1.5 leading-[18px] text-ink2"
                    data-testid={`studio-opt-explain-${qi}`}
                    data-ai={q.ai ? 'true' : 'false'}
                  >
                    {q.explanation}
                  </p>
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
          'Video muallifning o‘z kanalida — youtube-nocookie orqali joylashtirilgan. AI Study Pack dars sarlavhasi va nuqtalari asosida tuzilgan, rasmiy matn emas.',
          'The video plays from the author’s own channel through youtube-nocookie. The AI Study Pack is built from the lesson title and points, not the official script.',
        )}
      </p>

      <button onClick={onClose} className="btn-quiet tap mt-4 h-11 w-full justify-center text-[14px]">
        {pick('Boshqa videolar', 'Other videos')}
      </button>
    </>
  )
}
