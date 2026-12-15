import { useMemo, useState } from 'react'
import {
  BookOpen,
  ChevronRight,
  Layers,
  Mic,
  NotebookPen,
  PenLine,
  Play,
  Printer,
  Timer,
  type LucideIcon,
} from 'lucide-react'
import { Header, Ring, SectionLabel, Segmented, CheckDot, Dots, Sheet, cx } from '../components/ui'
import { KiipLogo } from '../components/KiipLogo'
import { todayKey, useApp, actions, dayNumber, streakDays, today } from '../lib/store'
import { TIERS, planOf, type StepRoute } from '../lib/plans'
import { forecast } from '../lib/score'
import { todayLine } from '../lib/format'
import { videoFor } from '../data/videos'
import { VideoEmbed } from '../components/VideoEmbed'
import { CloudButton } from '../components/SyncPill'

const ICONS: Record<string, LucideIcon> = {
  cards: Layers,
  layers: Layers,
  pen: PenLine,
  mic: Mic,
  book: BookOpen,
  play: Play,
  timer: Timer,
  notebook: NotebookPen,
}

export function Bugun({ open, goNatija }: { open: (r: StepRoute | 'print') => void; goNatija: () => void }) {
  const s = useApp()
  const plan = planOf(s.tier)
  const rec = today(s)
  const doneSet = new Set(rec.done)
  const doneCount = plan.steps.filter((st) => doneSet.has(st.id)).length
  const next = plan.steps.find((st) => !doneSet.has(st.id)) ?? plan.steps[plan.steps.length - 1]
  const allDone = doneCount === plan.steps.length
  const completion = Math.round((doneCount / plan.steps.length) * 100)
  // The header mark's ring is today's progress: half-full at the start of a day
  // and up to the logo's own 300° sweep when every step is done.
  const markProgress = 0.5 + (0.33 * completion) / 100
  const fc = forecast(s.responses)
  const streak = streakDays(s)

  const [unitOpen, setUnitOpen] = useState(false)
  const currentUnit = 'c2-9' as const
  const video = videoFor(currentUnit)

  const pattern = useMemo(() => {
    const out: boolean[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      out.push((s.days[todayKey(d)]?.done.length ?? 0) > 0)
    }
    return out
  }, [s.days])

  return (
    <div className="px-6 pb-44 pt-2">
      <Header
        title="Bugun"
        mark={<KiipLogo size={38} progress={markProgress} />}
        right={
          <button onClick={goNatija} className="chip-blue num tap" aria-label="Prognoz ball">
            {fc.n === 0 ? '— · prognoz' : `${fc.center} · ${fc.lo}–${fc.hi}`}
          </button>
        }
      />

      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="t-secondary min-w-0 truncate text-ink2">
          {todayLine()} · {dayNumber(s)}-kun
        </p>
        <CloudButton className="h-8 w-8 shrink-0 border border-hairline bg-card" />
      </div>

      <div className="mt-5">
        <Segmented
          items={TIERS.map((t) => ({ key: t.key, label: `${t.label} ${t.minutes}` }))}
          value={s.tier}
          onChange={actions.setTier}
          id="tier"
        />
      </div>

      <section className="hero mt-5 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="t-micro text-accent">KEYINGI QADAM · {allDone ? plan.steps.length : doneCount + 1}/{plan.steps.length}</p>
            <h2 className="mt-1.5 text-[26px] font-extrabold leading-[31px] tracking-[-0.03em]">
              {allDone ? 'Bugun tayyor' : next.title}
            </h2>
            <p className="t-body mt-1 text-ink2">
              {next.meta} · {next.minutes} daqiqa
            </p>
          </div>
          <Ring value={completion} size={62} stroke={6}>
            <div className="text-center">
              <div className="num text-[14px] font-bold leading-none">{completion}%</div>
              <div className="mt-[2px] text-[8px] font-semibold uppercase tracking-[0.08em] text-ink3">kun</div>
            </div>
          </Ring>
        </div>

        <button onClick={() => open(next.route)} className="btn-primary tap mt-4" disabled={allDone}>
          {allDone ? 'Tayyor' : 'Boshlash'}
        </button>
      </section>

      <div className="mt-6">
        <SectionLabel right={`${doneCount}/${plan.steps.length}`}>BUGUNGI YO‘L</SectionLabel>
        <div className="card mt-2.5 overflow-hidden">
          {plan.steps.map((st, i) => {
            const state: 'done' | 'current' | 'todo' = doneSet.has(st.id)
              ? 'done'
              : st.id === next.id
                ? 'current'
                : 'todo'
            const Icon = ICONS[st.icon] ?? Layers
            return (
              <div key={st.id} className={cx('flex items-center', i > 0 && 'border-t border-hairline')}>
                <button
                  aria-label={state === 'done' ? `${st.title} — bajarildi` : `${st.title} — bajarildi deb belgilash`}
                  onClick={() => actions.toggleStep(st.id, plan.minutes)}
                  className="tap grid h-[54px] w-[52px] shrink-0 place-items-center"
                >
                  <CheckDot state={state} />
                </button>
                <button
                  onClick={() => open(st.route)}
                  className="tap flex h-[54px] flex-1 items-center gap-2 pr-3 text-left"
                >
                  <span
                    className={cx(
                      'flex-1',
                      state === 'todo' ? 't-body font-medium text-ink2' : state === 'current' ? 't-headline font-bold' : 't-headline',
                    )}
                  >
                    {st.title}
                  </span>
                  <span
                    className={cx(
                      'num t-secondary',
                      state === 'done' ? 'text-good' : state === 'current' ? 'text-accent' : 'text-ink3',
                    )}
                  >
                    {st.meta}
                  </span>
                  <Icon
                    size={17}
                    strokeWidth={state === 'current' ? 2.1 : 1.8}
                    className={state === 'current' ? 'text-accent' : 'text-ink3'}
                  />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <Dots pattern={pattern} current={13} />
        <span className="t-caption text-ink3">{streak > 0 ? `${streak} kun ketma-ket` : 'birinchi kun'}</span>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button onClick={() => setUnitOpen(true)} className="card tap flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft">
            <BookOpen size={17} className="text-accent" strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-micro block text-ink3">SHU HAFTA · 초급2 9과</span>
            <span className="t-secondary mt-0.5 block truncate font-semibold text-ink">
              근처에 자주 가는 식당
            </span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-ink3" />
        </button>
        <button
          onClick={() => open('print')}
          aria-label="Kunlik PDF varaq"
          className="card tap grid h-[62px] w-[54px] shrink-0 place-items-center text-accent"
        >
          <Printer size={19} strokeWidth={1.9} />
        </button>
      </div>

      <Sheet open={unitOpen} onClose={() => setUnitOpen(false)}>
        <p className="t-micro text-ink3">초급2 9과 · RASMIY VIDEO</p>
        <h3 className="t-title mt-1" lang="ko">
          근처에 자주 가는 식당
        </h3>
        <p className="t-secondary mt-1 text-ink2">
          Koreya Adliya vazirligi kanali @kiip7543 · taxminan 6 daqiqa · o‘zbekcha izoh yo‘q
        </p>
        <div className="mt-4 overflow-hidden rounded-[16px] bg-black">
          {video ? <VideoEmbed yt={video.yt} title={video.title} /> : null}
        </div>
        <p className="t-secondary mt-3 flex items-center gap-2 text-ink2">
          <Play size={13} className="text-accent" /> Videodan keyin 2 mikro-topshiriq: mavzu + 1 ibora
        </p>
        <button
          className="btn-primary tap mt-5"
          onClick={() => {
            setUnitOpen(false)
            open('sozlar')
          }}
        >
          Shu bo‘lim so‘zlari
        </button>
      </Sheet>
    </div>
  )
}
