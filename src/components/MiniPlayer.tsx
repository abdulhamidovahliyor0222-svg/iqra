import { AnimatePresence, motion } from 'motion/react'
import { AudioLines, Headphones, Maximize2, Music4, Pause, Play, SkipBack, SkipForward, VolumeX, X } from 'lucide-react'
import { player, progressOf, usePlayer } from '../lib/player'
import { audioStudio, audioStudioProgress, useAudioStudio } from '../lib/audioStudio'
import { useUiLang, pick } from '../lib/i18n'
import { cx } from './ui'

/**
 * Spotify-shaped mini-player docked above the tab bar.
 *
 * It shows two players, in priority order:
 *   1. Ovozli dars / Audio Studio — when a lesson is playing but its full screen is closed,
 *      the dock keeps prev / play / next / expand / close for the same HTMLAudioElement, so
 *      switching tabs never stops the lockscreen audio;
 *   2. the daily TTS queue (words + dialogue) — artwork tile, the Korean line being read, the
 *      Uzbek meaning, queue position, speed, prev/play/next, close.
 * Hidden while a full-screen overlay or the AI sheet is in front of the app.
 */
export function MiniPlayer({ hidden }: { hidden?: boolean }) {
  const p = usePlayer()
  useUiLang()
  const studio = useAudioStudio()
  const audioDock = Boolean(studio.lesson) && !studio.visible && !hidden
  const track = p.tracks[p.index]
  const show = !audioDock && p.visible && Boolean(track) && !hidden
  const lesson = studio.lesson
  const seg = lesson ? lesson.segments[Math.min(studio.index, lesson.segments.length - 1)] : null

  return (
    <AnimatePresence>
      {audioDock && lesson && (
        <motion.div
          key="audio-dock"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          className="fixed inset-x-0 bottom-[calc(var(--safe-bottom)+74px)] z-30 mx-auto w-[min(440px,calc(100%-28px))]"
          data-testid="audio-mini-player"
          data-playing={studio.playing ? 'true' : 'false'}
        >
          <div className="glassbar overflow-hidden rounded-[20px] border border-hairline shadow-pill">
            <div className="h-[2px] w-full bg-hairline" aria-hidden>
              <motion.div
                className="h-full bg-accent"
                initial={false}
                animate={{ width: `${audioStudioProgress(studio)}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 30 }}
              />
            </div>
            <div className="flex items-center gap-2 px-2.5 py-2">
              <span
                className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-accent text-white"
                aria-hidden
              >
                <Headphones size={16} strokeWidth={2.2} />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="t-secondary truncate font-semibold text-ink">
                    {pick(lesson.title_uz, lesson.title_en)}
                  </span>
                  <span className="num ml-auto shrink-0 text-[10px] font-semibold text-ink3">
                    {studio.index + 1}/{lesson.segments.length}
                  </span>
                </div>
                <span className="mt-[1px] flex items-center gap-1 truncate text-[10.5px] leading-[14px] text-ink3">
                  <span className="chip chip-blue px-1.5 py-0 text-[9px]">{pick('OVOZLI', 'AUDIO')}</span>
                  <span className="truncate" lang="ko">
                    {seg?.ko}
                  </span>
                </span>
              </div>

              <button
                onClick={() => audioStudio.cycleRate()}
                aria-label={`${pick('Tezlik', 'Speed')}: ${studio.rate}×`}
                className="num tap hidden h-8 shrink-0 rounded-full bg-inset px-2 text-[10.5px] font-bold text-ink2 sm:inline-flex"
              >
                {studio.rate === 1 ? '1×' : `${studio.rate}×`}
              </button>
              <button
                onClick={() => audioStudio.prev()}
                aria-label={pick('Avvalgi qator', 'Previous line')}
                className="tap hidden h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset sm:grid"
              >
                <SkipBack size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => audioStudio.toggle()}
                aria-label={studio.playing ? pick('To‘xtatish', 'Pause') : pick('Davom ettirish', 'Resume')}
                data-testid="audio-mini-play"
                className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-canvas"
              >
                {studio.playing ? <Pause size={15} /> : <Play size={15} className="ml-[1px]" />}
              </button>
              <button
                onClick={() => audioStudio.next()}
                aria-label={pick('Keyingi qator', 'Next line')}
                className="tap hidden h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset sm:grid"
              >
                <SkipForward size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => audioStudio.expand()}
                aria-label={pick('Ovozli darsni ochish', 'Open Audio Studio')}
                data-testid="audio-mini-expand"
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
              >
                <Maximize2 size={14} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => audioStudio.close()}
                aria-label={pick('Pleerni yopish', 'Close player')}
                data-testid="audio-mini-close"
                className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset"
              >
                <X size={14} strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {show && (
        <motion.div
          key="tts-dock"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          className="fixed inset-x-0 bottom-[calc(var(--safe-bottom)+74px)] z-30 mx-auto w-[min(420px,calc(100%-28px))]"
          data-testid="mini-player"
          data-track={p.index + 1}
          data-total={p.tracks.length}
          data-playing={p.playing ? 'true' : 'false'}
        >
          <div className="glassbar overflow-hidden rounded-[20px] border border-hairline shadow-pill">
            <div className="h-[2px] w-full bg-hairline" aria-hidden>
              <motion.div
                className="h-full bg-accent"
                initial={false}
                animate={{ width: `${progressOf(p)}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 30 }}
              />
            </div>
            <div className="flex items-center gap-2 px-2.5 py-2">
              <span
                className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] text-white"
                style={{ background: 'linear-gradient(150deg,#1E6F73 0%,#4F9D99 52%,#2F9E97 100%)' }}
                aria-hidden
              >
                <Music4 size={16} strokeWidth={2.2} />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="t-secondary truncate font-semibold text-ink" lang="ko">
                    {track.title}
                  </span>
                  <span className="num ml-auto shrink-0 text-[10px] font-semibold text-ink3">
                    {p.index + 1}/{p.tracks.length}
                  </span>
                </div>
                <span className="mt-[1px] flex items-center gap-1 truncate text-[10.5px] leading-[14px] text-ink3">
                  <span className={cx('chip px-1.5 py-0 text-[9px]', track.kind === 'suhbat' ? 'chip-good' : 'chip-blue')}>
                    {track.kind === 'suhbat' ? pick('SUHBAT', 'DIALOGUE') : pick("SO'Z", 'WORD')}
                  </span>
                  <span className="truncate">{p.noVoice ? `${track.sub} · ${pick('ovoz yo‘q', 'no voice')}` : track.sub}</span>
                </span>
              </div>

              <button
                onClick={() => player.cycleRate()}
                aria-label={`${pick('Tezlik', 'Speed')}: ${p.rate}×`}
                aria-pressed={p.rate !== 1}
                className="num tap hidden h-8 shrink-0 rounded-full bg-inset px-2 text-[10.5px] font-bold text-ink2 sm:inline-flex"
              >
                {p.rate === 1 ? '1×' : `${p.rate}×`}
              </button>

              <button
                onClick={() => player.prev()}
                aria-label={pick('Avvalgi', 'Previous')}
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
              >
                <SkipBack size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => player.toggle()}
                aria-label={p.playing ? pick('To‘xtatish', 'Pause') : pick('Davom ettirish', 'Resume')}
                className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-canvas"
              >
                {p.playing ? <Pause size={15} /> : <Play size={15} className="ml-[1px]" />}
              </button>
              <button
                onClick={() => player.next()}
                aria-label={pick('Keyingi', 'Next')}
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
              >
                <SkipForward size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => player.close()}
                aria-label={pick('Pleerni yopish', 'Close player')}
                className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset"
              >
                <X size={14} strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** The pill that starts the daily queue; used on Bugun and So'zlar. */
export function ListenButton({ label = 'Tinglash', onClick }: { label?: string; onClick: () => void }) {
  const lang = useUiLang()
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="tap inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3 py-1.5 text-[12px] font-semibold text-ink"
    >
      <AudioLines size={14} className="text-accent" strokeWidth={2.2} />
      {lang === 'en' ? pick('Tinglash', 'Listen') : label}
    </button>
  )
}

/** Shown where the player cannot speak: an honest one-liner, not a silent button. */
export function NoVoiceNote() {
  const p = usePlayer()
  if (!p.noVoice) return null
  return (
    <p className="t-caption flex items-center gap-1 text-ink3">
      <VolumeX size={11} /> Bu qurilmada koreys ovozi yo‘q — pleer matn bilan davom etadi.
    </p>
  )
}
