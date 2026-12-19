import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { cx } from './ui'
import { pick } from '../lib/i18n'
import { screenOffAudio, useScreenOffAudio } from '../lib/screenOffAudio'
import type { StudioVideo } from '../data/videoStudio'

/**
 * «Fon rejimida tinglash» — a legal, spoken lesson briefing that plays in a native HTML5 `<audio>`
 * element (Iqra's own `/api/tts` MP3s built from this video's title, key points and flashcards).
 * It never downloads or proxies YouTube audio, and keeps playing on a locked iPhone through
 * `navigator.audioSession` + the Media Session lock-screen controls.
 */
export function ScreenOffAudio({ video, lang }: { video: StudioVideo; lang: 'uz' | 'en' }) {
  const s = useScreenOffAudio()
  const active = Boolean(s.briefing && s.briefing.videoId === video.id)
  const total = active && s.briefing ? s.briefing.segments.length : 0
  const seg = active && s.briefing ? s.briefing.segments[Math.min(s.index, total - 1)] : null
  const pct =
    active && s.briefing && total > 0
      ? Math.round(((s.index + (s.finished ? 1 : Math.min(1, Math.max(0, s.progress)))) / total) * 100)
      : 0

  const begin = () => {
    if (active) {
      screenOffAudio.toggle()
      return
    }
    screenOffAudio.start(video, lang)
  }

  return (
    <div className="mt-3" data-testid="video-screenoff">
      <button
        type="button"
        onClick={begin}
        data-testid="video-screenoff-btn"
        data-playing={active && s.playing ? 'true' : 'false'}
        aria-pressed={active && s.playing}
        className={cx(
          'btn-quiet tap flex h-11 w-full justify-center rounded-2xl text-[13.5px]',
          active && s.playing && 'border-accent/40 bg-accentSoft text-accent',
        )}
      >
        <span aria-hidden>🎧</span>
        {pick('Fon rejimida tinglash', 'Listen with Screen Off')}
      </button>

      {active && s.briefing && (
        <div
          className="mt-2 rounded-2xl border border-hairline bg-card p-3"
          data-testid="video-screenoff-player"
          data-playing={s.playing ? 'true' : 'false'}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => screenOffAudio.prev()}
              data-testid="video-screenoff-prev"
              aria-label={pick('Oldingi qator', 'Previous line')}
              className="tap grid h-9 w-9 place-items-center rounded-full text-ink2 active:bg-inset"
            >
              <SkipBack size={15} />
            </button>
            <button
              type="button"
              onClick={() => screenOffAudio.toggle()}
              data-testid="video-screenoff-toggle"
              aria-label={s.playing ? pick('To‘xtatish', 'Pause') : pick('Davom ettirish', 'Play')}
              className="tap grid h-10 w-10 place-items-center rounded-full bg-ink text-canvas"
            >
              {s.playing ? <Pause size={16} /> : <Play size={16} className="ml-[1px]" />}
            </button>
            <button
              type="button"
              onClick={() => screenOffAudio.next()}
              data-testid="video-screenoff-next"
              aria-label={pick('Keyingi qator', 'Next line')}
              className="tap grid h-9 w-9 place-items-center rounded-full text-ink2 active:bg-inset"
            >
              <SkipForward size={15} />
            </button>
            <span className="num ml-0.5 text-[11px] font-bold text-ink3">
              {Math.min(s.index + 1, total)}/{total}
            </span>
            <button
              type="button"
              onClick={() => screenOffAudio.stop()}
              data-testid="video-screenoff-close"
              aria-label={pick('Yopish', 'Close')}
              className="tap ml-auto grid h-9 w-9 place-items-center rounded-full text-ink3 active:bg-inset"
            >
              <X size={16} />
            </button>
          </div>

          <p
            className="t-secondary mt-2 min-h-[36px] leading-[20px] text-ink"
            data-testid="video-screenoff-line"
            lang={seg?.lang === 'ko' ? 'ko' : undefined}
          >
            {s.error ? (
              <span className="text-bad">{s.error}</span>
            ) : s.loading ? (
              pick('Audio tayyorlanmoqda…', 'Preparing the audio…')
            ) : (
              seg?.text
            )}
          </p>

          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-hairline">
            <i className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          <p className="t-caption mt-2 text-ink3">
            {pick(
              'Iqra o‘z dars xulosasini o‘qiydi — YouTube ovozi yozib olinmaydi. Ekran qulflansa ham davom etadi.',
              'Iqra voices its own lesson briefing — YouTube audio is never downloaded or proxied. Keeps playing with the screen locked.',
            )}
          </p>
        </div>
      )}
    </div>
  )
}
