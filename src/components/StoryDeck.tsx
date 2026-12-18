import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { storyDeckFor, type StoryCard } from '../data/stories'
import { actions, dayNumber, todayKey, useApp } from '../lib/store'
import { cx } from './ui'
import { newAttempt, shuffleFor } from '../lib/shuffle'

/**
 * Instagram-Stories-shaped daily micro-deck: six circles at the top of Bugun,
 * a full-screen viewer with segmented progress, tap-right/tap-left navigation,
 * a tap-quiz card and a per-day "seen" state. The ring is the app's own
 * blue→teal gradient, not borrowed artwork.
 */

const RING = 'linear-gradient(150deg,#1E6F73 0%,#4F9D99 45%,#2F9E97 100%)'

/** Circle labels stay short: the deck is a strip of thumbnails, not a table of contents. */
const shortLabel = (title: string) => title.split(' ')[0].slice(0, 6)

export function StoryDeck() {
  const s = useApp()
  const deck = useMemo(() => storyDeckFor(dayNumber(s) - 1), [s.startedAt, s.days]) // eslint-disable-line react-hooks/exhaustive-deps
  const seen = new Set(s.stories[todayKey()] ?? [])
  const [openAt, setOpenAt] = useState<number | null>(null)
  const unseen = deck.filter((c) => !seen.has(c.id)).length

  return (
    <section className="mt-5" aria-label="Kunlik hikoyalar">
      <div className="flex items-baseline justify-between">
        <p className="t-micro text-ink3">KUNLIK · 60 SONIYA</p>
        <span className="t-caption font-semibold text-ink3">
          {unseen > 0 ? `${unseen} yangi` : 'hammasi ko‘rildi'}
        </span>
      </div>

      <div className="scrollbar-none -mx-6 mt-2.5 flex gap-3 overflow-x-auto px-6 pb-1">
        <button
          onClick={() => setOpenAt(0)}
          className="tap flex w-[62px] shrink-0 flex-col items-center gap-1.5"
          aria-label="Bugungi hikoyalarni ochish"
        >
          <span className="grid h-[58px] w-[58px] place-items-center rounded-full p-[2.5px]" style={{ background: RING }}>
            <span className="grid h-full w-full place-items-center rounded-full bg-canvas">
              <span className="text-[15px] font-extrabold tracking-[-0.03em] text-accent">가</span>
            </span>
          </span>
          <span className="w-full truncate text-center text-[10.5px] font-semibold text-ink">Bugun</span>
        </button>

        {deck.map((card, i) => {
          const isSeen = seen.has(card.id)
          return (
            <button
              key={card.id}
              onClick={() => setOpenAt(i)}
              data-testid={i === 0 ? 'story-ring' : `story-ring-${i}`}
              className="tap flex w-[62px] shrink-0 flex-col items-center gap-1.5"
              aria-label={`Hikoya: ${card.title_ko}${isSeen ? ' — ko‘rildi' : ''}`}
            >
              <span
                className="grid h-[58px] w-[58px] place-items-center rounded-full p-[2.5px]"
                style={{ background: isSeen ? 'rgb(var(--c-dot))' : RING }}
              >
                <span className="grid h-full w-full place-items-center rounded-full bg-card">
                  <span
                    className={cx(
                      'num text-[15px] font-extrabold tracking-[-0.03em]',
                      isSeen ? 'text-ink3' : 'text-accent',
                    )}
                  >
                    {i + 1}
                  </span>
                </span>
              </span>
              <span
                className={cx(
                  'w-full truncate text-center text-[10.5px]',
                  isSeen ? 'font-medium text-ink3' : 'font-semibold text-ink',
                )}
                lang="ko"
              >
                {shortLabel(card.title_ko)}
              </span>
            </button>
          )
        })}
      </div>

      <StoryViewer deck={deck} startAt={openAt} onClose={() => setOpenAt(null)} />
    </section>
  )
}

function StoryViewer({
  deck,
  startAt,
  onClose,
}: {
  deck: StoryCard[]
  startAt: number | null
  onClose: () => void
}) {
  const [index, setIndex] = useState(startAt ?? 0)
  const [picked, setPicked] = useState<number | null>(null)
  // One shuffle for the whole sitting: a card's answer does not move once the learner has seen it.
  const [attempt] = useState(newAttempt)

  useEffect(() => {
    if (startAt !== null) {
      setIndex(startAt)
      setPicked(null)
    }
  }, [startAt])

  const card = deck[index]
  const quizView = card?.quiz ? shuffleFor(card.quiz.options, card.quiz.answer, attempt, card.id) : null

  const go = useCallback(
    (delta: number) => {
      setPicked(null)
      setIndex((i) => {
        const next = i + delta
        if (next < 0) return 0
        if (next >= deck.length) {
          onClose()
          return i
        }
        return next
      })
    },
    [deck.length, onClose],
  )

  useEffect(() => {
    if (startAt === null || !card) return
    actions.markStory(card.id)
    const t = window.setTimeout(() => go(1), card.seconds * 1000)
    return () => window.clearTimeout(t)
  }, [card, startAt, go])

  useEffect(() => {
    if (startAt === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [startAt, go, onClose])

  return (
    <AnimatePresence>
      {startAt !== null && card && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas"
          data-testid="story-viewer"
        >
          <div className="relative flex h-full w-full max-w-[560px] flex-col bg-canvas">
            {/* progress */}
            <div className="flex gap-1 px-4 pt-3">
              {deck.map((c, i) => (
                <span key={c.id} className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-dot">
                  {i < index ? (
                    <span className="block h-full w-full bg-ink" />
                  ) : i === index ? (
                    <motion.span
                      key={`${c.id}-${index}`}
                      className="block h-full bg-ink"
                      initial={{ width: '0%' }}
                      animate={{ width: '100%' }}
                      transition={{ duration: c.seconds, ease: 'linear' }}
                    />
                  ) : null}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2.5 px-5 pt-3">
              <span
                className="grid h-7 w-7 place-items-center rounded-full text-[10px] font-extrabold text-white"
                style={{ background: RING }}
                aria-hidden
              >
                가
              </span>
              <span className="t-caption font-semibold text-ink2">Iqra</span>
              <span className="num t-caption text-ink3">
                {index + 1}/{deck.length}
              </span>
              <button
                onClick={onClose}
                data-testid="story-close"
                aria-label="Hikoyani yopish"
                className="tap ml-auto grid h-9 w-9 place-items-center rounded-full bg-inset text-ink2"
              >
                <X size={16} strokeWidth={2.2} />
              </button>
            </div>

            <div className="pointer-events-none relative flex-1 overflow-y-auto px-6 pb-28 pt-5">
              <p className="t-micro" style={{ color: '#1E6F73' }}>
                {card.kicker}
              </p>
              <h2 className="mt-2 text-[27px] font-extrabold leading-[33px] tracking-[-0.03em]" lang="ko">
                {card.title_ko}
              </h2>
              <p className="t-headline mt-1 text-ink2">{card.title_uz}</p>

              <p className="t-body pretty mt-4 text-ink2">{card.body_uz}</p>

              {card.example_ko ? (
                <div className="card mt-4 p-4">
                  <p className="t-micro text-ink3">MISOL</p>
                  <p className="mt-1.5 text-[16.5px] leading-[27px]" lang="ko">
                    {card.example_ko}
                  </p>
                  {card.example_uz ? <p className="t-secondary mt-1 text-ink2">{card.example_uz}</p> : null}
                </div>
              ) : null}

              {card.quiz ? (
                <div className="card mt-4 p-4">
                  <p className="t-micro text-ink3">TAP · TEKSHIRISH</p>
                  <p className="mt-1.5 text-[15.5px] leading-[26px]" lang="ko">
                    {card.quiz.q_ko}
                  </p>
                  <p className="t-caption mt-1 text-ink2">{card.quiz.q_uz}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {(quizView?.options ?? card.quiz.options).map((o, i) => {
                      const chosen = picked === i
                      const right = quizView ? i === quizView.answer : i === card.quiz!.answer
                      return (
                        <button
                          key={o}
                          onClick={() => setPicked(i)}
                          aria-pressed={chosen}
                          className={cx(
                            'tap pointer-events-auto rounded-[12px] border px-3 py-2.5 text-[13px] font-semibold',
                            picked === null
                              ? 'border-hairline bg-card text-ink'
                              : right
                                ? 'border-good bg-goodSoft text-good'
                                : chosen
                                  ? 'border-bad bg-badSoft text-bad'
                                  : 'border-hairline bg-card text-ink3',
                          )}
                          lang="ko"
                        >
                          {o}
                        </button>
                      )
                    })}
                  </div>
                  {picked !== null ? (
                    <p className="t-secondary mt-2.5 text-ink2">
                      <span className={cx('font-semibold', (quizView ? picked === quizView.answer : picked === card.quiz.answer) ? 'text-good' : 'text-bad')}>
                        {(quizView ? picked === quizView.answer : picked === card.quiz.answer) ? "To‘g‘ri. " : 'Yana bir urinib ko‘ring. '}
                      </span>
                      {card.quiz.why_uz}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* tap zones */}
            <button
              onClick={() => go(-1)}
              aria-label="Oldingi hikoya"
              className="absolute inset-y-24 left-0 w-[26%]"
            />
            <button
              onClick={() => go(1)}
              aria-label="Keyingi hikoya"
              className="absolute inset-y-24 right-0 w-[60%]"
            />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-canvas via-canvas/90 to-transparent pb-safe pt-8">
              <button
                onClick={() => go(1)}
                className="btn-quiet tap pointer-events-auto gap-1.5 px-4 py-2.5 text-[13px]"
              >
                {index === deck.length - 1 ? 'Yopish' : 'Keyingi'}
                <ChevronRight size={15} className="text-ink3" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
