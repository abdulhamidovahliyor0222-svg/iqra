import { Check, Flame, TrendingUp, X } from 'lucide-react'
import { useApp, todayKey, streakDays } from '../lib/store'
import { activeOn, weekDays, weekXp, axisTicks } from '../lib/activity'
import { pick } from '../lib/i18n'
import { cx } from './ui'

const WEEK_LABELS_UZ = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const WEEK_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function weekLabels(): string[] {
  return pick(WEEK_LABELS_UZ.join('|'), WEEK_LABELS_EN.join('|')).split('|')
}

/* ── Bugun · weekly Mon–Sun streak strip ─────────────────────────────────── */

/**
 * Compact Du–Ya (Mon–Sun) streak strip: finished days carry a filled check, today is the active
 * ring, missed past days stay quiet, and one short status pill says what to do next. Every state
 * is read from the learner's real activity — nothing is pre-filled.
 */
export function WeeklyStreak() {
  const s = useApp()
  const L = (uz: string, en: string) => pick(uz, en)
  const labels = weekLabels()
  const today = todayKey()
  const days = weekDays().map((d) => {
    const done = activeOn(s, d.key)
    const isToday = d.key === today
    const isFuture = d.key > today
    const state: 'done' | 'today' | 'missed' | 'future' = done ? 'done' : isToday ? 'today' : isFuture ? 'future' : 'missed'
    return { ...d, done, isToday, state, label: labels[d.index] ?? '' }
  })
  const streak = streakDays(s)
  const todayDone = activeOn(s, today)
  const status = todayDone
    ? streak > 1
      ? L('Bugun bajarildi — streak davom etmoqda', 'Today done — streak continues')
      : L('Bugun streak boshlandi', 'Your streak has started')
    : streak > 0
      ? L('Streakni davom ettiring', 'Keep your streak going')
      : L('Bugun streakni boshlang', 'Start your streak today')
  const stateText = (st: 'done' | 'today' | 'missed' | 'future', isToday: boolean) =>
    st === 'done'
      ? isToday
        ? L('bugun bajarildi', 'done today')
        : L('bajarildi', 'done')
      : st === 'today'
        ? L('bugun', 'today')
        : st === 'missed'
          ? L('o‘tkazib yuborildi', 'missed')
          : L('keyin', 'upcoming')

  return (
    <section
      className="mt-3 rounded-card border border-hairline bg-card px-3.5 py-3"
      data-testid="weekly-streak"
      aria-label={L('Haftalik streak', 'Weekly streak')}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <div className="min-w-0 w-full sm:max-w-[420px] sm:flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="t-micro text-ink3">{L('BU HAFTA STREAK', 'THIS WEEK’S STREAK')}</p>
            <span className="num t-caption font-semibold text-ink2">
              {streak} {L('kun', 'days')}
            </span>
          </div>
          <div className="mt-2 flex items-start justify-between gap-1">
            {days.map((d, i) => (
              <div
                key={d.key}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
                data-testid={`streak-day-${i}`}
                data-state={d.state}
                data-today={d.isToday ? 'true' : 'false'}
                aria-label={`${d.label} · ${stateText(d.state, d.isToday)}`}
              >
                <span
                  aria-hidden
                  className={cx(
                    'grid h-8 w-8 place-items-center rounded-full text-white',
                    d.state === 'done' && 'bg-accent',
                    d.state === 'done' && d.isToday && 'ring-2 ring-accent/35 ring-offset-2 ring-offset-card',
                    d.state === 'today' && 'border-2 border-accent bg-accentSoft text-accent',
                    d.state === 'missed' && 'border border-hairline bg-inset text-ink3',
                    d.state === 'future' && 'border border-hairline bg-card text-ink3',
                  )}
                >
                  {d.state === 'done' ? (
                    <Check size={14} strokeWidth={3.2} />
                  ) : d.state === 'today' ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  ) : d.state === 'missed' ? (
                    <X size={12} strokeWidth={2.4} />
                  ) : (
                    <span className="h-1 w-1 rounded-full bg-dot" />
                  )}
                </span>
                <span className={cx('num text-[11px] font-semibold leading-[13px]', d.isToday ? 'text-accent' : 'text-ink3')}>
                  {d.label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-accentSoft px-3.5 py-2.5 text-center">
          <Flame size={14} strokeWidth={2.2} className="shrink-0 text-accent" aria-hidden />
          <span className="t-caption font-semibold text-accent" data-testid="streak-status">
            {status}
          </span>
        </div>
      </div>
    </section>
  )
}

/* ── Natija · Haftalik natija / Weekly XP line chart ─────────────────────── */

/**
 * Seven-day (Mon–Sun) XP line chart drawn from the learner's real `xpDays`. The gridlines and axis
 * labels are HTML so they stay crisp at every viewport; the line and the soft fill are an SVG
 * stretched over the plot with non-scaling strokes. No invented numbers: a blank week is a flat
 * line at zero.
 */
export function WeeklyXpChart() {
  const s = useApp()
  const L = (uz: string, en: string) => pick(uz, en)
  const labels = weekLabels()
  const days = weekDays()
  const values = weekXp(s)
  const today = todayKey()
  const total = values.reduce((a, b) => a + b, 0)
  const maxVal = Math.max(0, ...values)
  const { top, ticks } = axisTicks(maxVal)
  const pctY = (v: number) => (top > 0 ? 100 - (Math.min(v, top) / top) * 100 : 100)
  const pctX = (i: number) => ((i + 0.5) * 100) / 7
  const points = values.map((v, i) => `${pctX(i).toFixed(2)},${pctY(v).toFixed(2)}`).join(' ')
  const area = `0,100 ${points} 100,100`
  const summary = L(
    `Haftalik natija: ${labels.map((l, i) => `${l} ${values[i]} XP`).join(', ')}. Jami ${total} XP.`,
    `Weekly XP: ${labels.map((l, i) => `${l} ${values[i]} XP`).join(', ')}. Total ${total} XP.`,
  )

  return (
    <section className="rounded-[18px] border border-hairline bg-card p-4" data-testid="weekly-xp-chart">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="t-headline flex items-center gap-2 leading-[22px]">
            <TrendingUp size={17} className="shrink-0 text-accent" aria-hidden />
            {L('Haftalik natija', 'Weekly XP')}
          </h2>
          <p className="t-caption mt-0.5 text-ink3">{L('Kunma-kun yig‘ilgan XP', 'XP accumulated day by day')}</p>
        </div>
        <span className="num chip-blue shrink-0" data-testid="weekly-xp-total">
          {total} XP
        </span>
      </div>

      <div className="mt-3" role="img" aria-label={summary}>
        <div className="flex gap-2">
          {/* y-axis labels — five gridlines, top to bottom */}
          <div className="flex h-[124px] w-7 shrink-0 flex-col justify-between text-right">
            {ticks.map((t, i) => (
              <span key={i} className="num t-caption leading-none text-ink3">
                {t}
              </span>
            ))}
          </div>
          <div className="relative h-[124px] min-w-0 flex-1">
            {/* subtle horizontal gridlines */}
            {ticks.map((_, i) => (
              <span
                key={i}
                aria-hidden
                className="absolute inset-x-0 h-px bg-hairline"
                style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
              />
            ))}
            <svg
              className="absolute inset-0 h-full w-full overflow-visible text-accent"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden
            >
              <polygon points={area} fill="currentColor" fillOpacity="0.1" />
              <polyline
                points={points}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {values.map((v, i) => {
              const key = days[i]?.key ?? ''
              const isToday = key === today
              const isFuture = key > today
              return (
                <span
                  key={key}
                  aria-hidden
                  className={cx(
                    'absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2',
                    isToday
                      ? 'border-accent bg-accent ring-4 ring-accent/15'
                      : v > 0
                        ? 'border-accent bg-card'
                        : isFuture
                          ? 'border-dot bg-card opacity-60'
                          : 'border-accent/70 bg-card',
                  )}
                  style={{ left: `${pctX(i)}%`, top: `${pctY(v)}%` }}
                  title={`${labels[i]} · ${v} XP`}
                />
              )
            })}
          </div>
        </div>
        <div className="mt-2 ml-9 grid grid-cols-7">
          {labels.map((l, i) => {
            const isToday = days[i]?.key === today
            return (
              <span
                key={l}
                className={cx(
                  'num text-center text-[10.5px] font-semibold leading-[13px]',
                  isToday ? 'text-accent' : 'text-ink3',
                )}
              >
                {l}
              </span>
            )
          })}
        </div>
      </div>
    </section>
  )
}
