import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  Headphones,
  Layers,
  Mic,
  NotebookPen,
  PenLine,
  Play,
  Printer,
  ShieldCheck,
  Target,
  Timer,
  type LucideIcon,
} from 'lucide-react'
import { Header, Ring, SectionLabel, Segmented, CheckDot, Dots, Sheet, cx } from '../components/ui'
import { HintPill } from '../components/Hint'
import { KiipLogo } from '../components/KiipLogo'
import { BugungiIlhom } from '../components/BugungiIlhom'
import { StoryDeck } from '../components/StoryDeck'
import { todayKey, useApp, actions, dayNumber, streakDays, today, questsOf, xpToday } from '../lib/store'
import { StreakXp } from '../components/Lesson'
import { TIERS, planOf, type StepRoute } from '../lib/plans'
import { forecast } from '../lib/score'
import { todayLine } from '../lib/format'
import { videoFor } from '../data/videos'
import { VideoEmbed } from '../components/VideoEmbed'
import { CloudButton } from '../components/SyncPill'
import { buildDailyPlaylist } from '../lib/playlist'
import { player } from '../lib/player'
import { pick } from '../lib/i18n'
import { TRACK_META, levelOf, trackPct } from '../data/tracks'
import { HANGUL, HANGUL_TOTAL } from '../data/hangul'
import { MICRO_TRACKS } from '../data/microTracks'
import { primaryCtaOf } from '../lib/retention'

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

export function Bugun({ open, goNatija }: { open: (r: StepRoute | 'print', ref?: string) => void; goNatija: () => void }) {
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
  const quests = questsOf(s)
  const questsDone = quests.filter((q) => q.done).length

  const [unitOpen, setUnitOpen] = useState(false)
  const currentUnit = 'c2-9' as const
  const video = videoFor(currentUnit)
  const hangulDone = HANGUL.filter((l) => s.hangul[l.id]).length
  const cta = primaryCtaOf({
    hangulDone,
    hangulTotal: HANGUL_TOTAL,
    nextRoute: next.route,
    nextTitleUz: next.title,
    nextMeta: next.meta,
    allDone,
  })
  const microDone = MICRO_TRACKS.filter((m) => s.micro?.[m.key]).length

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
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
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
          {todayLine()} · {pick(`${dayNumber(s)}-kun`, `Day ${dayNumber(s)}`)}
        </p>
        <span className="flex shrink-0 items-center gap-1.5">
          <StreakXp streak={streak} xp={s.xp} />
          <span
            className="chip num shrink-0 gap-1 bg-inset text-ink2"
            title={pick('Streak muzlatkich — 1 kunni qoplaydi', 'Streak Freeze — covers a missed day')}
            aria-label={pick(`Streak muzlatkich: ${s.freezes}`, `Streak Freeze: ${s.freezes}`)}
            data-testid="streak-freeze"
          >
            <ShieldCheck size={11} className="text-accent" />
            {s.freezes}
          </span>
          <HintPill compact />
          <CloudButton className="h-8 w-8 shrink-0 border border-hairline bg-card" />
        </span>
      </div>

      {/* ── Hick's Law: ONE unmistakable primary CTA at the top ─────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 22 }}
        className="relative mt-4 overflow-hidden rounded-card text-white shadow-hero"
        style={{ background: 'linear-gradient(138deg,#14383A 0%,#1E6F73 55%,#2F9E97 100%)' }}
        data-testid="primary-cta"
      >
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center gap-3.5 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="t-micro text-[#A8E6DC]">{pick('BUGUN SHU YERDAN BOSHLANG', 'START HERE TODAY')} · {cta.minutes} {pick('daqiqa', 'min')}</p>
            <h2 className="mt-1 text-[22px] font-extrabold leading-[28px] tracking-[-0.03em] text-white sm:text-[25px] sm:leading-[31px]">
              {pick(cta.title_uz, cta.title_en)}
            </h2>
            <p className="t-secondary mt-1 text-white/80">{pick(cta.sub_uz, cta.sub_en)}</p>
          </div>
          <button
            onClick={() => (cta.key === 'done' ? open('audio') : open(cta.route as StepRoute))}
            aria-label={pick(cta.title_uz, cta.title_en)}
            data-testid="primary-cta-start"
            className="tap grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-[#14383A] shadow-[0_12px_28px_-10px_rgba(0,0,0,.5)]"
          >
            <Play size={22} className="ml-[2px]" fill="currentColor" />
          </button>
        </div>
      </motion.section>

      {/* ── secondary tools, neatly below the one primary action ─────────────── */}
      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="t-micro text-ink3">{pick('BOSHQA VOSITALAR', 'OTHER TOOLS')}</p>
          {s.reminderTime && (
            <span className="chip-grey num gap-1 px-2 py-0.5 text-[10px]" data-testid="reminder-chip">
              ⏰ {pick('Eslatma', 'Reminder')} · {s.reminderTime}
            </span>
          )}
        </div>
        <div className="mt-2">
          <Segmented
            items={TIERS.map((t) => ({ key: t.key, label: `${t.label} ${t.minutes}` }))}
            value={s.tier}
            onChange={actions.setTier}
            id="tier"
          />
        </div>

        {/* ── the track the whole app is focused on, and the 0% door ─────────── */}
        <div className="mt-2">
          <Segmented
            items={[
              { key: 'general', label: pick('Umumiy', 'General') },
              { key: 'topik', label: 'TOPIK' },
              { key: 'kiip', label: 'KIIP' },
            ]}
            value={s.track}
            onChange={actions.setTrack}
            id="track"
            size="sm"
          />
        </div>
      </div>

      <TrackBar open={open} />

      {/* Ovozli dars entry — lockscreen audio + AI Ustoz companion */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          onClick={() => open('audio')}
          data-testid="open-audio-studio"
          className="card tap flex w-full max-w-full min-w-0 items-center gap-3 p-3 text-left"
        >
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] text-white"
            style={{ background: 'linear-gradient(150deg,#1E6F73 0%,#2F9E97 65%,#4F9D99 100%)' }}
          >
            <Headphones size={18} strokeWidth={2.1} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-secondary block font-bold text-ink">{pick('Ovozli dars', 'Audio lesson')}</span>
            <span className="t-caption block truncate text-ink3">
              {pick('Qulflangan ekranda ham yangraydi · AI Ustoz hamrohi', 'Plays with the screen locked · AI Ustoz companion')}
            </span>
          </span>
          <span className="chip-blue shrink-0 px-2 py-0.5 text-[10px]">{pick('Tinglash', 'Listen')}</span>
        </button>
        <button
          onClick={() => open('micro')}
          data-testid="open-micro-tracks"
          className="card tap flex w-full max-w-full min-w-0 items-center gap-3 p-3 text-left"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-[18px]">
            🇰🇷
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-secondary block font-bold text-ink">{pick('Hayot Koreyada', 'Life in Korea')}</span>
            <span className="t-caption block truncate text-ink3">
              {pick('4 mikro-yo‘nalish · 3 daqiqa', '4 micro-tracks · 3 minutes')} · {microDone}/{MICRO_TRACKS.length}
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-ink3" />
        </button>
      </div>

      <StoryDeck />

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
        <div className="min-w-0">

      {s.resume ? (
        <section
          className="mt-5 overflow-hidden rounded-card text-white shadow-hero"
          style={{ background: 'linear-gradient(142deg,#14383A 0%,#123B6E 52%,#1E6F73 100%)' }}
          data-testid="resume-hero"
        >
          <div className="p-5">
            <p className="t-micro text-[#9CC6FF]">DAVOM ETTIRISH · {s.resume.meta}</p>
            <h2 className="mt-1.5 text-[24px] font-extrabold leading-[30px] tracking-[-0.03em]" lang="ko">
              {s.resume.title_ko}
            </h2>
            <p className="t-secondary mt-1 text-white/70">{s.resume.title_uz}</p>

            {/* the hero is its own dark surface in both themes, so its parts stay light on purpose */}
            <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white/90" style={{ width: `${completion}%` }} />
            </div>
            <div className="num mt-1 flex items-baseline justify-between text-[10px] font-semibold text-white/60">
              <span>
                {doneCount}/{plan.steps.length} qadam · bugun
              </span>
              <span>{completion}%</span>
            </div>

            <button
              onClick={() => open(s.resume!.route as StepRoute, s.resume!.ref)}
              className="tap mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-btn bg-white/95 text-[15px] font-semibold text-[#14383A]"
            >
              Davom ettirish
            </button>
            <button
              onClick={() => open(next.route)}
              className="tap mt-2.5 flex w-full items-center justify-between text-left text-[12px] font-medium text-white/70"
            >
              <span className="truncate">Bugungi qadam · {allDone ? 'hammasi bajarildi' : next.title}</span>
              <ChevronRight size={15} className="shrink-0" />
            </button>
          </div>
        </section>
      ) : (
        <section className="hero mt-5 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="t-micro text-accent">
                KEYINGI QADAM · {allDone ? plan.steps.length : doneCount + 1}/{plan.steps.length}
              </p>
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
      )}

      <button
        onClick={() => player.open(buildDailyPlaylist(s))}
        aria-label="Kunlik audio pleylistni boshlash"
        className="card tap mt-3 flex w-full items-center gap-3 p-3 text-left"
      >
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] text-white"
          style={{ background: 'linear-gradient(150deg,#1E6F73 0%,#4F9D99 52%,#2F9E97 100%)' }}
        >
          <Headphones size={17} strokeWidth={2.1} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="t-secondary block font-semibold text-ink">Kunlik audio</span>
          <span className="t-caption mt-0.5 block truncate text-ink3">
            20 so‘z + bugungi suhbat · qo‘lni bo‘shatib tinglash
          </span>
        </span>
        <span className="chip-blue shrink-0">Tinglash</span>
      </button>

      <BugungiIlhom />

      {/* ── three daily quests, each with its own XP ─────────────────────── */}
      <section className="mt-6" data-testid="daily-quests">
        <SectionLabel right={`${questsDone}/3 · +${xpToday(s)} XP bugun`}>KUNLIK VAZIFALAR</SectionLabel>
        <div className="card mt-2.5 overflow-hidden">
          {quests.map((q, i) => {
            const pct = Math.min(100, Math.round((q.value / q.target) * 100))
            const Icon = q.id === 'cards' ? Layers : q.id === 'correct' ? Target : CalendarCheck
            return (
              <div key={q.id} className={cx('flex items-center gap-3 px-3.5 py-3', i > 0 && 'border-t border-hairline')}>
                <span
                  className={cx(
                    'grid h-9 w-9 shrink-0 place-items-center rounded-full',
                    q.done ? 'bg-good text-white' : 'bg-inset text-ink3',
                  )}
                >
                  {q.done ? <Check size={17} strokeWidth={3.2} /> : <Icon size={16} strokeWidth={2} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cx('t-secondary truncate font-semibold', q.done ? 'text-ink2' : 'text-ink')}>
                      {q.title}
                    </span>
                    <span className={cx('num t-caption shrink-0 font-semibold', q.done ? 'text-good' : 'text-ink3')}>
                      {q.value}/{q.target}
                    </span>
                  </span>
                  <span className="bar mt-1.5 block">
                    <motion.i
                      initial={false}
                      animate={{ width: `${pct}%` }}
                      transition={{ type: 'spring', stiffness: 150, damping: 24 }}
                      className={cx('absolute inset-y-0 left-0 rounded-full', q.done ? 'bg-good' : 'bg-accent')}
                    />
                  </span>
                </span>
                <span
                  className={cx(
                    'num chip shrink-0',
                    q.paid ? 'bg-goodSoft text-good' : 'bg-accentSoft text-accent',
                  )}
                >
                  {q.paid ? <Check size={11} strokeWidth={3} /> : null}+{q.xp} XP
                </span>
              </div>
            )
          })}
        </div>
        <p className="t-caption mt-2 text-ink3">
          Vazifa bajarilganda +1 maslahat · kunlik maqsad 100% bo‘lsa yana +1 maslahat.
        </p>
      </section>

        </div>

        <div className="min-w-0">
      {/* ── the stepping-stone path: done, here, next ─────────────────────── */}
      <div className="mt-7">
        <SectionLabel right={`${doneCount}/${plan.steps.length}`}>BUGUNGI YO‘L</SectionLabel>
        <div className="relative mt-3" data-testid="unit-path">
          <div className="absolute bottom-6 left-[27px] top-6 w-[3px] rounded-full bg-hairline" aria-hidden />
          {plan.steps.map((st, i) => {
            const state: 'done' | 'current' | 'todo' = doneSet.has(st.id)
              ? 'done'
              : st.id === next.id
                ? 'current'
                : 'todo'
            const Icon = ICONS[st.icon] ?? Layers
            return (
              <div key={st.id} className={cx('relative flex items-center gap-3', i > 0 && 'mt-2.5')} data-testid={`step-${st.id}`}>
                <button
                  onClick={() => open(st.route)}
                  aria-label={`${st.title} — ${state === 'done' ? 'bajarildi' : 'boshlash'}`}
                  className={cx(
                    'tap relative grid h-[56px] w-[56px] shrink-0 place-items-center rounded-full border-2',
                    state === 'done' && 'border-good bg-good text-white',
                    state === 'current' && 'border-accent bg-accent text-white shadow-[0_8px_20px_-8px_rgba(30,111,115,.85)]',
                    state === 'todo' && 'border-hairline bg-card text-ink3',
                  )}
                >
                  {state === 'current' && (
                    <motion.span
                      className="absolute -inset-1 rounded-full border-2 border-accent/40"
                      animate={{ scale: [1, 1.08, 1], opacity: [0.7, 0.2, 0.7] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}
                  {state === 'done' ? (
                    <Check size={24} strokeWidth={3.2} />
                  ) : (
                    <Icon size={23} strokeWidth={state === 'current' ? 2.2 : 1.9} />
                  )}
                </button>
                <button
                  onClick={() => open(st.route)}
                  className={cx(
                    'tap flex min-h-[56px] min-w-0 flex-1 items-center gap-2 rounded-[16px] border px-3.5 py-2.5 text-left',
                    state === 'current' ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={cx(
                        'block truncate',
                        state === 'todo' ? 't-body font-medium text-ink2' : 't-headline',
                      )}
                    >
                      {st.title}
                    </span>
                    <span className={cx('num t-caption block', state === 'current' ? 'text-accent' : 'text-ink3')}>
                      {state === 'current' ? 'HOZIR · ' : ''}
                      {st.meta}
                    </span>
                  </span>
                  <button
                    aria-label={state === 'done' ? `${st.title} — bekor qilish` : `${st.title} — bajarildi deb belgilash`}
                    onClick={(e) => {
                      e.stopPropagation()
                      actions.toggleStep(st.id, plan.minutes)
                    }}
                    className="tap grid h-8 w-8 shrink-0 place-items-center"
                  >
                    <CheckDot state={state} />
                  </button>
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

        </div>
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

/**
 * The chosen track, its 0–100% position, and the two doors that belong to it: the 0% Hangul lessons
 * (until they are finished) and this track's video lessons. Switching the track here, in Settings, or
 * on the material screen moves the whole app.
 */
function TrackBar({ open }: { open: (r: StepRoute, ref?: string) => void }) {
  const s = useApp()
  const meta = TRACK_META[s.track]
  const doneCount = HANGUL.filter((l) => s.hangul[l.id]).length
  const pct = trackPct(s.track, s.stage, doneCount, HANGUL_TOTAL, Boolean(s.headStart))
  const level = levelOf(s.track, pct)
  const zero = doneCount < HANGUL_TOTAL
  return (
    <section className="card mt-3 overflow-hidden" data-testid="track-bar">
      <div className="flex items-center gap-3 p-3.5">
        <Ring value={pct} size={54} stroke={5}>
          <span className="num text-[11px] font-extrabold">{pct}%</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="t-micro text-ink3">{pick('YO‘NALISH', 'TRACK')}</p>
          <p className="t-headline truncate">
            {pick(meta.uz, meta.en)} <span className="t-caption text-ink3" lang="ko">· {meta.ko}</span>
          </p>
          <p className="t-caption mt-0.5 truncate text-ink3">{pick(level.uz, level.en)}</p>
        </div>
        <button
          onClick={() => open('materiallar')}
          className="chip-grey tap shrink-0"
          aria-label={pick('Video darslar', 'Video lessons')}
        >
          <Play size={12} />
        </button>
      </div>
      <div className="grid grid-cols-2 border-t border-hairline">
        <button
          onClick={() => open('boshlash')}
          data-testid="zero-start"
          className="tap flex items-center gap-2 border-r border-hairline px-3.5 py-3 text-left"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accentSoft text-[10px] font-extrabold text-accent">
            0%
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-secondary block truncate font-semibold text-ink">
              {zero ? pick('Hangul asoslari', 'Hangul foundations') : pick('Hangul takrori', 'Hangul review')}
            </span>
            <span className="t-caption block truncate text-ink3">
              {doneCount}/{HANGUL_TOTAL} {pick('dars', 'lessons')}
            </span>
          </span>
        </button>
        <button onClick={() => open('sinov')} className="tap flex items-center gap-2 px-3.5 py-3 text-left">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-canvas">
            <Timer size={14} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-secondary block truncate font-semibold text-ink">
              {pick(meta.exam_uz, meta.exam_en)}
            </span>
            <span className="t-caption block truncate text-ink3">{pick('Sinovga o‘tish', 'Go to the exam')}</span>
          </span>
        </button>
      </div>
    </section>
  )
}
