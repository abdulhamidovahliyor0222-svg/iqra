import { AnimatePresence, motion } from 'motion/react'
import { AudioLines, Music4, Pause, Play, SkipBack, SkipForward, VolumeX, X } from 'lucide-react'
import { player, progressOf, usePlayer } from '../lib/player'
import { cx } from './ui'

/**
 * Spotify-shaped mini-player docked above the tab bar: artwork tile, the Korean
 * line being read, the Uzbek meaning, queue position, speed, prev/play/next, close.
 * Hidden while a full-screen overlay or the AI sheet is in front of the app.
 */
export function MiniPlayer({ hidden }: { hidden?: boolean }) {
  const p = usePlayer()
  const track = p.tracks[p.index]
  const show = p.visible && Boolean(track) && !hidden

  return (
    <AnimatePresence>
      {show && (
        <motion.div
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
          <div className="glassbar overflow-hidden rounded-[20px] border border-white/70 shadow-pill">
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
                style={{ background: 'linear-gradient(150deg,#0B63D6 0%,#3E8BFF 52%,#1FB2A6 100%)' }}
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
                    {track.kind === 'suhbat' ? 'SUHBAT' : "SO'Z"}
                  </span>
                  <span className="truncate">{p.noVoice ? `${track.sub} · ovoz yo‘q` : track.sub}</span>
                </span>
              </div>

              <button
                onClick={() => player.cycleRate()}
                aria-label={`Tezlik: ${p.rate}×`}
                aria-pressed={p.rate !== 1}
                className="num tap h-8 shrink-0 rounded-full bg-inset px-2 text-[10.5px] font-bold text-ink2"
              >
                {p.rate === 1 ? '1×' : `${p.rate}×`}
              </button>

              <button
                onClick={() => player.prev()}
                aria-label="Avvalgi"
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
              >
                <SkipBack size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => player.toggle()}
                aria-label={p.playing ? 'To‘xtatish' : 'Davom ettirish'}
                className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-white"
              >
                {p.playing ? <Pause size={15} fill="white" /> : <Play size={15} fill="white" className="ml-[1px]" />}
              </button>
              <button
                onClick={() => player.next()}
                aria-label="Keyingi"
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
              >
                <SkipForward size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={() => player.close()}
                aria-label="Pleerni yopish"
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
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="tap inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3 py-1.5 text-[12px] font-semibold text-ink"
    >
      <AudioLines size={14} className="text-accent" strokeWidth={2.2} />
      {label}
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
