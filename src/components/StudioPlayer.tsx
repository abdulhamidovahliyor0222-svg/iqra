import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Maximize2, Pause, Play, X } from 'lucide-react'
import { cx } from './ui'
import { studioPlayer, useStudioPlayer } from '../lib/studioPlayer'
import { pick } from '../lib/i18n'

/**
 * The one Video Studio player.
 *
 * It is mounted once, above every screen, and it is never unmounted while a lesson is open — moving
 * between Bugun, Mashq, Sinov, Natija and Jamoa only changes its class names. That is what keeps the
 * YouTube iframe (and its audio) alive instead of reloading with the tab, the way a music app keeps
 * playing while you browse.
 *
 * Two shapes: the card pinned over the Video Studio (its own screen is open) and the small bar at the
 * bottom of any other tab. The iframe itself stays mounted through both: in the bar it shrinks to a
 * pixel and the bar's own row carries the title and the buttons. Play/pause is sent to the iframe with
 * the YouTube JS API message protocol, and the lock screen / headphone buttons go through
 * `navigator.mediaSession`.
 */
export function StudioPlayer() {
  const p = useStudioPlayer()
  const frame = useRef<HTMLIFrameElement | null>(null)
  const video = p.video

  useEffect(() => {
    studioPlayer.bindMediaSession()
  }, [])

  useEffect(() => {
    const el = frame.current
    if (!el?.contentWindow || !video) return
    // Told once per change; a missed message only pauses, it never breaks the embed.
    el.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func: p.playing ? 'playVideo' : 'pauseVideo', args: [] }),
      '*',
    )
  }, [p.playing, video?.yt])

  if (!video) return null

  return (
    <>
      {/* the same iframe in both shapes — only its container's class names change */}
      <div
        data-testid={p.mini ? 'studio-player-docked' : 'studio-player-card'}
        className={cx(
          'fixed z-[55] overflow-hidden rounded-[16px] bg-black shadow-lift transition-all duration-300',
          p.mini
            ? 'pointer-events-none left-0 top-0 h-px w-px opacity-0'
            : 'left-1/2 w-[calc(100%-32px)] max-w-[528px] -translate-x-1/2',
        )}
        style={p.mini ? undefined : { top: 'calc(max(8px, env(safe-area-inset-top)) + 52px)' }}
      >
        <div className={p.mini ? 'h-px w-px' : 'relative aspect-video w-full'}>
          <iframe
            ref={frame}
            src={`https://www.youtube-nocookie.com/embed/${video.yt}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&autoplay=1`}
            title={video.title_en || video.title_uz}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className={p.mini ? 'h-px w-px opacity-0' : 'absolute inset-0 h-full w-full'}
            aria-hidden={p.mini}
            tabIndex={p.mini ? -1 : undefined}
          />
        </div>
      </div>

      {/* the docked bar on every other tab (no second iframe) */}
      <AnimatePresence>
        {p.mini && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)+126px)] z-[46] flex justify-center px-3 md:bottom-6">
            <motion.div
              key="studio-mini"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              data-testid="studio-mini-player"
              className="pointer-events-auto w-full max-w-[440px]"
            >
              <div className="glassbar flex items-center gap-2.5 rounded-[16px] border border-hairline p-1.5 shadow-lift">
              <button
                type="button"
                onClick={() => studioPlayer.expand()}
                data-testid="studio-mini-expand"
                aria-label={pick('Videoni ochish', 'Open the video')}
                className="tap relative h-10 w-[62px] shrink-0 overflow-hidden rounded-[11px] bg-black"
              >
                <img
                  src={`https://i.ytimg.com/vi/${video.yt}/mqdefault.jpg`}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <span className="absolute inset-0 grid place-items-center bg-black/25">
                  <span className="text-[9px] font-extrabold tracking-[0.14em] text-white/90">IQRA</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => studioPlayer.expand()}
                className="tap min-w-0 flex-1 text-left"
                aria-label={pick('Videoni ochish', 'Open the video')}
              >
                <span className="t-secondary block truncate font-semibold text-ink">{pick(video.title_uz, video.title_en)}</span>
                <span className="t-caption block truncate text-ink3">Iqra Video Studio · {video.level}%</span>
              </button>

              <button
                type="button"
                onClick={() => studioPlayer.toggle()}
                data-testid="studio-mini-play"
                aria-label={p.playing ? pick('To‘xtatish', 'Pause') : pick('Davom ettirish', 'Play')}
                className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-canvas"
              >
                {p.playing ? <Pause size={15} strokeWidth={2.4} /> : <Play size={15} strokeWidth={2.4} />}
              </button>
              <button
                type="button"
                onClick={() => studioPlayer.expand()}
                aria-label={pick('Katta ko‘rinish', 'Expand')}
                className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset text-ink2"
              >
                <Maximize2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => studioPlayer.close()}
                data-testid="studio-mini-close"
                aria-label={pick('Yopish', 'Close')}
                className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink3"
              >
                  <X size={15} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
