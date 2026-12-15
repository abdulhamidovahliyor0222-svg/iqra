import { useCallback, useEffect, useState } from 'react'
import { Check, Loader2, Plus, Sparkles, X } from 'lucide-react'
import { Segmented, Sheet, cx } from './ui'
import { VideoEmbed } from './VideoEmbed'
import { QuizBlock } from './QuizBlock'
import { actions } from '../lib/store'
import { videoGuide, cloudAvailable, type VideoGuide } from '../lib/api'
import type { Video } from '../data/types'

/**
 * The video modal shared by Materiallar and So'zlar: the official player, the
 * AI companion (Uzbek translation + study notes) and the post-video test that
 * writes its mistakes into Xatolar.
 */

const guideCache = new Map<string, VideoGuide>()

type Tab = 'video' | 'notes' | 'quiz'

export function VideoSheet({
  video,
  onClose,
  level = '초급2 → 중급1',
}: {
  video: Video | null
  onClose: () => void
  level?: string
}) {
  const [tab, setTab] = useState<Tab>('video')
  const [guide, setGuide] = useState<VideoGuide | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState(0)

  useEffect(() => {
    setTab('video')
    setError('')
    setGuide(video ? guideCache.get(video.unit) ?? null : null)
  }, [video])

  const load = useCallback(
    async (force = false) => {
      if (!video) return
      const cached = !force ? guideCache.get(video.unit) : null
      if (cached) {
        setGuide(cached)
        return
      }
      setLoading(true)
      setError('')
      try {
        const res = await videoGuide({
          videoId: video.unit,
          title: video.title,
          unit: video.unit,
          level,
        })
        guideCache.set(video.unit, res.guide)
        setGuide(res.guide)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'AI hozir javob bermadi.')
      } finally {
        setLoading(false)
      }
    },
    [video, level],
  )

  useEffect(() => {
    if (!video) return
    if (tab !== 'video' && !guide && !loading && !error) void load()
  }, [tab, video, guide, loading, error, load])

  const addAll = () => {
    if (!guide) return
    let n = 0
    for (const card of guide.flashcards) {
      if (actions.addCustomWord({ ko: card.ko, ro: card.ro, uz: card.uz, example_ko: card.example_ko, example_uz: card.example_uz, unit: video?.unit })) n += 1
    }
    setAdded(n)
    window.setTimeout(() => setAdded(0), 2200)
  }

  return (
    <Sheet open={Boolean(video)} onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="t-micro text-ink3">{video?.label} · @kiip7543</p>
          <h3 className="t-title mt-1 truncate" lang="ko">
            {video?.title}
          </h3>
        </div>
        <button
          onClick={onClose}
          aria-label="Yopish"
          className="tap -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset text-ink2"
        >
          <X size={17} strokeWidth={2.2} />
        </button>
      </div>

      <div className="mt-4">
        <Segmented
          items={[
            { key: 'video', label: 'Video' },
            { key: 'notes', label: 'AI konspekt' },
            { key: 'quiz', label: 'Video test' },
          ]}
          value={tab}
          onChange={(t) => setTab(t as Tab)}
          id={`video-tab-${video?.unit ?? 'x'}`}
          size="sm"
        />
      </div>

      <div className="-mx-1 mt-4 max-h-[64dvh] overflow-y-auto overscroll-contain px-1 pb-1">
        {tab === 'video' && (
          <div>
            <div className="overflow-hidden rounded-[16px] bg-black">
              {video ? <VideoEmbed yt={video.yt} title={video.title} /> : null}
            </div>
            <p className="t-secondary mt-3 text-ink2">
              Koreya Adliya vazirligining rasmiy darsi. AI konspekt va test shu bo‘lim mavzusi asosida
              tayyorlanadi.
            </p>
          </div>
        )}

        {tab !== 'video' && (
          <>
            {loading && <Loading label={tab === 'quiz' ? 'Savollar tayyorlanmoqda' : 'Konspekt tayyorlanmoqda'} />}

            {!loading && error && (
              <div className="rounded-[14px] bg-inset p-4">
                <p className="t-secondary font-semibold text-ink">
                  {cloudAvailable ? 'AI javob bermadi' : 'Bulut ulanmagan'}
                </p>
                <p className="t-caption mt-1 text-ink2">{error}</p>
                <button onClick={() => void load(true)} className="btn-quiet tap mt-3 w-full">
                  Qayta urinish
                </button>
              </div>
            )}

            {!loading && !error && guide && tab === 'notes' && (
              <div className="space-y-4">
                <div>
                  <p className="t-micro text-ink3">MAVZU · O‘ZBEKCHA</p>
                  <p className="t-headline mt-1">{guide.title_uz}</p>
                  <p className="t-secondary mt-2 text-ink2">{guide.summary_uz}</p>
                </div>

                {guide.sections.map((sec) => (
                  <div key={sec.heading_uz} className="card p-4">
                    <p className="t-micro text-accent">{sec.heading_uz.toUpperCase()}</p>
                    <p className="t-secondary mt-1.5 text-ink2">{sec.body_uz}</p>
                  </div>
                ))}

                {guide.expressions.length > 0 && (
                  <div>
                    <p className="t-micro text-ink3">IBORALAR</p>
                    <div className="mt-2 overflow-hidden rounded-[14px] border border-hairline">
                      {guide.expressions.map((e, i) => (
                        <div key={`${e.ko}-${i}`} className={cx('px-3 py-2.5', i > 0 && 'border-t border-hairline')}>
                          <p className="t-secondary font-semibold text-ink" lang="ko">
                            {e.ko}
                          </p>
                          <p className="t-caption mt-0.5 text-ink2">{e.uz}</p>
                          <p className="t-caption mt-0.5 text-ink3">{e.note_uz}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button onClick={addAll} className="btn-primary tap" disabled={guide.flashcards.length === 0}>
                  <span className="inline-flex items-center gap-2">
                    {added > 0 ? <Check size={17} /> : <Plus size={17} />}
                    {added > 0 ? `${added} karta qo‘shildi` : `So‘zlarga qo‘shish · ${guide.flashcards.length}`}
                  </span>
                </button>

                <p className="t-caption text-ink3">
                  AI tuzgan konspekt — rasmiy video matni emas, bo‘lim mavzusi asosida. Xato uchrasa,
                  ishonchli manba — darslik.
                </p>
              </div>
            )}

            {!loading && !error && guide && tab === 'quiz' && guide.quiz.length === 0 && (
              <div className="rounded-[14px] bg-inset p-4">
                <p className="t-secondary font-semibold text-ink">Bu video uchun test hozircha yo‘q</p>
                <p className="t-caption mt-1 text-ink2">AI savol tuza olmadi — konspektni o‘qing yoki keyinroq qayta urinib ko‘ring.</p>
              </div>
            )}

            {!loading && !error && guide && tab === 'quiz' && guide.quiz.length > 0 && (
              <div className="space-y-3">
                <QuizBlock questions={guide.quiz} idPrefix={`video-${video?.unit ?? 'x'}`} compact />
                <p className="t-caption flex items-start gap-1.5 text-ink3">
                  <Sparkles size={12} className="mt-0.5 shrink-0" />
                  Savollar AI tomonidan bo‘lim mavzusi asosida tuzilgan.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}

function Loading({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[14px] bg-inset px-4 py-8">
      <Loader2 size={22} className="animate-spin text-accent" />
      <p className="t-secondary text-ink2">{label}…</p>
      <p className="t-caption text-center text-ink3">Workers AI birinchi marta ~20 sekund ishlaydi, keyin darhol ochiladi.</p>
    </div>
  )
}
