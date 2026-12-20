import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Download, Volume2, VolumeX } from 'lucide-react'
import { cx } from './ui'
import { useUiLang, pick } from '../lib/i18n'

/**
 * «Iqra — Rasmiy taqdimot filmi»: the real Remotion launch film on the landing page (56 s).
 *
 *   Al-Khwarizmi & Ibn Sina → Samarkand → Seoul → Iqra: 0% to 100%.
 *
 * A genuine <video> element (autoPlay muted loop playsInline controls) that picks its file from
 * two axes: the active UZ / EN language and the viewport — 16:9 on laptop/tablet (>= 768px), 9:16
 * on a smartphone (< 768px). The visitor can unmute and download the MP4 right from the player.
 */

const SRC = (portrait: boolean, lang: string) =>
  `/videos/iqra-launch-${portrait ? '9x16' : '16x9'}-${lang === 'en' ? 'en' : 'uz'}.mp4?v=5`

export function KineticFilm() {
  const lang = useUiLang()
  const reduce = useReducedMotion()
  const tr = (uz: string, en: string) => pick(uz, en)
  const [portrait, setPortrait] = useState(false)
  const [muted, setMuted] = useState(true)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const src = SRC(portrait, lang)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const apply = () => setPortrait(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  // Keep the element's muted state in step with the button; autoplay is only allowed muted.
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.muted = muted
    if (reduce) {
      v.pause()
      return
    }
    const p = v.play()
    if (p && typeof p.catch === 'function') p.catch(() => undefined)
  }, [muted, src, reduce])

  // Never keep playing in the background: pause when scrolled out of view, when the page is hidden
  // or blurred, on pagehide and on unmount.
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (!e.isIntersecting) v.pause()
      },
      { threshold: 0.25 },
    )
    io.observe(v)
    const onVisibility = () => {
      if (document.hidden) v.pause()
    }
    const onBlur = () => v.pause()
    const onPageHide = () => v.pause()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pagehide', onPageHide)
      v.pause()
    }
  }, [src])

  return (
    <section
      id="showcase"
      className="mx-auto w-full max-w-6xl scroll-mt-24 overflow-x-clip px-5 pt-12 sm:px-6 md:pt-16"
      data-testid="launch-film-section"
    >
      <div className="text-center">
        <p className="t-micro text-accent">{tr('KINEMATIK FILM', 'KINETIC FILM')}</p>
        <h2 className="mt-1 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">
          {tr('Iqra — Rasmiy taqdimot filmi', 'Iqra — Official Launch Film')}
        </h2>
        <p className="t-secondary mx-auto mt-2 max-w-[560px] text-ink2">
          {tr(
            'Al-Xorazmiy va Ibn Sino → Samarqanddan Koreyaga → Iqra: 0% dan 100% gacha.',
            'Al-Khwarizmi & Ibn Sina → From Samarkand to Korea → Iqra: 0% to 100%.',
          )}
        </p>
      </div>

      <div className="mt-5 flex justify-center">
        <div
          className={cx(
            'relative w-full overflow-hidden rounded-[24px] bg-[#0B2426] shadow-lift ring-1 ring-black/10',
            portrait ? 'mx-auto aspect-[9/16] max-w-[320px]' : 'aspect-video max-w-[980px]',
          )}
          data-testid="launch-film"
          data-orientation={portrait ? '9:16' : '16:9'}
          data-lang={lang}
          data-src={src}
        >
          <video
            ref={videoRef}
            key={src}
            className="absolute inset-0 h-full w-full object-cover"
            src={src}
            poster="/iqra-korean-learning-kiip-topik-og-preview.png"
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
            data-testid="launch-film-video"
            aria-label={tr('Iqra tanishtiruv filmi', 'Iqra launch film')}
          />

          {/* mute / unmute + download */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              data-testid="launch-film-mute"
              aria-pressed={!muted}
              aria-label={muted ? tr('Ovozni yoqish', 'Unmute') : tr('Ovozni o‘chirish', 'Mute')}
              className="pointer-events-auto tap grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/60"
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <a
              href={src}
              download={`iqra-launch-${portrait ? '9x16' : '16x9'}-${lang === 'en' ? 'en' : 'uz'}.mp4?v=5`}
              data-testid="launch-film-download"
              aria-label={tr('MP4 yuklab olish', 'Download MP4')}
              className="pointer-events-auto tap inline-flex h-9 items-center gap-1.5 rounded-full bg-black/45 px-3 text-[11.5px] font-semibold text-white backdrop-blur transition hover:bg-black/60"
            >
              <Download size={13} />
              <span className="hidden sm:inline">MP4</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
