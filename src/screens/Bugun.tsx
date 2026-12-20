import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  Clock,
  FilePenLine,
  Headphones,
  Keyboard,
  Layers,
  Mic,
  NotebookPen,
  PenLine,
  Play,
  Settings2,
  ShieldCheck,
  Swords,
  Target,
  Timer,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Header, SectionLabel, CheckDot, Dots, IconSwap, PulseConfirm, cx } from '../components/ui'
import { KiipLogo } from '../components/KiipLogo'
import { BugungiIlhom } from '../components/BugungiIlhom'
import { ContinueReadingCard } from '../components/reader/ContinueReadingCard'
import { KiipDdayBanner } from '../components/KiipDdayBanner'
import { WeeklyStreak } from '../components/Weekly'
import { streakDays, todayKey, useApp, actions, dayNumber, today, type StudyTrack } from '../lib/store'
import { StreakXp } from '../components/Lesson'
import { SPRING_PRESS } from '../lib/spring'
import { planOf, type StepRoute } from '../lib/plans'
import { combinedScore, realSkillStats } from '../lib/score'
import { todayLine } from '../lib/format'
import { pick, useUiLang } from '../lib/i18n'
import { HANGUL, HANGUL_TOTAL } from '../data/hangul'
import { MICRO_TRACKS } from '../data/microTracks'
import { primaryCtaOf } from '../lib/retention'
import { studioFor, studioLang, type StudioVideo } from '../data/videoStudio'
import { studioPlayer } from '../lib/studioPlayer'
import { WORDS } from '../data/vocab'
import { EXAM } from '../data/exam'
import { trackItems } from '../data/topik'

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

/**
 * Bugun — Golden Balance: calm at the top, rich below.
 *
 *   1. one hero CTA — «Bugungi 3 daqiqalik darsni boshlash»
 *   2. on desktop a balanced 2-column layout below the hero:
 *        left  · BUGUNGI YO‘L (clean vertical step path) + compact quick pills
 *        right · Bugungi Video Dars · Viktorina Jangi · Ovozli dars + 7-day XP bars ·
 *                Bugungi ilhom right underneath
 *
 * There is no track switcher and no daily-goal switcher here: both live once in Settings → Til va
 * o‘qish (and Onboarding). A single quiet pill in the header — «KIIP · 80 daq.» — opens Settings if
 * the learner ever wants to change them.
 */
export function Bugun({
  open,
  goNatija: _goNatija,
  onOpenSettings,
  onOpenJamoa,
}: {
  open: (r: StepRoute | 'print', ref?: string) => void
  goNatija?: () => void
  onOpenSettings?: () => void
  onOpenJamoa?: () => void
}) {
  void _goNatija
  useUiLang()
  const [pulses, setPulses] = useState<Record<string, number>>({})
  const s = useApp()
  const plan = planOf(s.tier, s.track)
  const rec = today(s)
  const doneSet = new Set(rec.done)
  const doneCount = plan.steps.filter((st) => doneSet.has(st.id)).length
  const next = plan.steps.find((st) => !doneSet.has(st.id)) ?? plan.steps[plan.steps.length - 1]
  const allDone = doneCount === plan.steps.length
  const completion = Math.round((doneCount / plan.steps.length) * 100)
  // The header mark's ring is today's progress: half-full at the start of a day
  // and up to the logo's own 300° sweep when every step is done.
  const markProgress = 0.5 + (0.33 * completion) / 100
  const streak = streakDays(s)

  const hangulDone = HANGUL.filter((l) => s.hangul[l.id]).length
  const cta = primaryCtaOf({
    hangulDone,
    hangulTotal: HANGUL_TOTAL,
    nextRoute: next.route,
    nextTitleUz: next.title,
    nextMeta: next.meta,
    allDone,
    stepFrom: next.from,
    stepTo: next.to,
    xpTarget: plan.xpTarget,
  })
  const microDone = MICRO_TRACKS.filter((m) => s.micro?.[m.key]).length

  /* ── strict single-track tailoring: only this track's shortcuts and routes ── */
  const track = s.track
  const trackShort = track === 'kiip' ? 'KIIP' : track === 'topik' ? 'TOPIK' : pick('Umumiy', 'General')
  const routeFor = (r: StepRoute): StepRoute => (r === 'video' && track !== 'kiip' ? 'materiallar' : r)
  const stepTitle = (title: string, route: StepRoute) =>
    route === 'video' && track !== 'kiip' ? pick('Video dars', 'Video lesson') : title
  const comb = combinedScore(s.exams, s.orals)
  const real = realSkillStats(s.responses, s.speaks)
  const realList = Object.values(real).filter((x) => x.pct !== null)
  const weakestSkill = [...realList].sort((a, b) => (a.pct ?? 0) - (b.pct ?? 0))[0] ?? null
  const weakRoute: Record<string, StepRoute> = {
    soz: 'sozlar',
    grammatika: 'grammatika',
    oqish: 'oqish',
    tinglash: 'sinov',
    gapirish: 'gapirish',
    yozish: 'writing',
  }
  const weakLabelMap: Record<string, [string, string]> = {
    soz: ["So'z", 'Words'],
    grammatika: ['Grammatika', 'Grammar'],
    oqish: ["O'qish", 'Reading'],
    tinglash: ['Tinglash', 'Listening'],
    gapirish: ['Gapirish', 'Speaking'],
    yozish: ['Yozish', 'Writing'],
  }
  const weakLabel = weakestSkill ? pick(weakLabelMap[weakestSkill.key][0], weakLabelMap[weakestSkill.key][1]) : ''
  const trackLine =
    track === 'kiip'
      ? pick('KIIP 0–5 bosqich · 100 ball (yozma 75 + og‘zaki 25)', 'KIIP stages 0–5 · 100 points (written 75 + oral 25)')
      : track === 'topik'
        ? pick('TOPIK I–II · tinglash, o‘qish, yozish', 'TOPIK I–II · listening, reading, writing')
        : pick('Umumiy koreys tili · Hangul va kundalik suhbat', 'General Korean · Hangul and everyday conversation')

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
          onOpenSettings ? (
            <button
              type="button"
              onClick={onOpenSettings}
              data-testid="track-badge"
              aria-label={pick('Yo‘nalish va maqsadni Sozlamalarda o‘zgartirish', 'Change track and goal in Settings')}
              className="chip-grey tap gap-1.5"
            >
              <Settings2 size={12} className="text-accent" />
              <span className="font-bold text-ink">{trackShort}</span>
              <span className="text-ink3">
                · {plan.minutes} {pick('daq.', 'min')}
              </span>
            </button>
          ) : undefined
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
        </span>
      </div>

      {/* ── Du–Ya weekly streak strip ────────────────────────────────────────── */}
      <WeeklyStreak />

      {/* ── ONE unmistakable primary CTA at the top ─────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 22 }}
        className="relative mt-4 overflow-hidden rounded-card text-white shadow-hero"
        style={{ background: 'linear-gradient(138deg,#14383A 0%,#1E6F73 55%,#2F9E97 100%)' }}
        data-testid="primary-cta"
      >
        <div className="relative flex items-center gap-3.5 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="t-micro text-[#A8E6DC]">
              {pick('BUGUN SHU YERDAN BOSHLANG', 'START HERE TODAY')} · {cta.minutes} {pick('daqiqa', 'min')} · {trackShort}
            </p>
            <h2 className="mt-1 text-[22px] font-extrabold leading-[28px] tracking-[-0.03em] text-white sm:text-[25px] sm:leading-[31px]">
              {pick(cta.title_uz, cta.title_en)}
            </h2>
            <p className="t-secondary mt-1 text-white/80">{pick(cta.sub_uz, cta.sub_en)}</p>
          </div>
          <motion.button
            onClick={() => (cta.key === 'done' ? open('audio') : open(routeFor(cta.route as StepRoute)))}
            aria-label={pick(cta.title_uz, cta.title_en)}
            data-testid="primary-cta-start"
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.88 }}
            transition={SPRING_PRESS}
            className="tap grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-[#14383A] shadow-[0_12px_28px_-10px_rgba(0,0,0,.5)]"
          >
            <Play size={22} className="ml-[2px]" fill="currentColor" />
          </motion.button>
        </div>
      </motion.section>

      {/* v16 · 2027 KIIP Round 1 D-Day banner — dismissible, opens the steps + «KIIP in Busan» guide */}
      <KiipDdayBanner variant="full" />

      {/* ── Golden Balance: 2 columns on desktop, stacked on mobile ─────────── */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-x-6">
        {/* LEFT · Today’s Path + compact quick pills */}
        <div className="min-w-0 lg:col-span-7">
          <section data-testid="today-path">
            <SectionLabel right={`${doneCount}/${plan.steps.length}`}>{pick('BUGUNGI YO‘L', 'TODAY’S PATH')}</SectionLabel>
            <p className="t-caption mt-0.5 text-ink3">{trackLine}</p>
            {/* v16.3 (#10927) — today's plan is tailored to the chosen daily goal and active track */}
            <div
              className="mt-2 flex flex-wrap items-center gap-1.5"
              data-testid="plan-summary"
              data-minutes={plan.minutes}
              data-xp={plan.xpTarget}
              data-track={track}
              data-tier={s.tier}
              data-steps={plan.steps.length}
            >
              <span className="chip-blue num" data-testid="plan-minutes">
                {plan.minutes} {pick('daq.', 'min')}
              </span>
              <span className="chip-grey num" data-testid="plan-xp">
                {plan.xpTarget} XP {pick('maqsad', 'target')}
              </span>
              <span className="chip-grey num" data-testid="plan-pace">
                {plan.steps.length} {pick('qadam', 'steps')} · 0–{plan.minutes} {pick('daq.', 'min')}
              </span>
            </div>
            <div className="relative mt-3" data-testid="unit-path">
              <div className="absolute bottom-6 left-[27px] top-6 w-[3px] rounded-full bg-hairline" aria-hidden />
              {plan.steps.map((st, i) => {
                const state: 'done' | 'current' | 'todo' = doneSet.has(st.id)
                  ? 'done'
                  : st.id === next.id
                    ? 'current'
                    : 'todo'
                const Icon = ICONS[st.icon] ?? Layers
                const title = stepTitle(st.title, st.route)
                return (
                  <div key={st.id} className={cx('relative flex items-center gap-3', i > 0 && 'mt-2.5')} data-testid={`step-${st.id}`}>
                    <motion.button
                      onClick={() => open(routeFor(st.route))}
                      aria-label={`${title} — ${state === 'done' ? 'bajarildi' : 'boshlash'}`}
                      whileTap={{ scale: 0.88 }}
                      transition={SPRING_PRESS}
                      className={cx(
                        'tap relative grid h-[56px] w-[56px] shrink-0 place-items-center rounded-full border-2',
                        state === 'done' && 'border-good bg-good text-white',
                        state === 'current' && 'border-accent bg-accent text-white shadow-[0_8px_20px_-8px_rgba(30,111,115,.85)]',
                        state === 'todo' && 'border-hairline bg-card text-ink3',
                      )}
                    >
                      {state === 'current' && (
                        <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-full border-2 border-accent/40" />
                      )}
                      <PulseConfirm pulseKey={pulses[st.id] ?? 0} tone={state === 'done' ? 'good' : 'accent'} />
                      <IconSwap
                        show={state === 'done'}
                        size={24}
                        on={<Check size={24} strokeWidth={3.2} />}
                        off={<Icon size={23} strokeWidth={state === 'current' ? 2.2 : 1.9} />}
                      />
                    </motion.button>
                    <button
                      onClick={() => open(routeFor(st.route))}
                      className={cx(
                        'tap flex min-h-[56px] min-w-0 flex-1 items-center gap-2 rounded-[16px] border px-3.5 py-2.5 text-left',
                        state === 'current' ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className={cx('block truncate', state === 'todo' ? 't-body font-medium text-ink2' : 't-headline')}>{title}</span>
                        <span className={cx('num t-caption flex flex-wrap items-center gap-x-1', state === 'current' ? 'text-accent' : 'text-ink3')}>
                          {state === 'current' ? <span>HOZIR ·</span> : null}
                          <span data-testid={`step-time-${st.id}`}>
                            {st.from}–{st.to} {pick('daq.', 'min')}
                          </span>
                          <span>· {st.meta}</span>
                          <span data-testid={`step-xp-${st.id}`}>· +{st.xp} XP</span>
                        </span>
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={state === 'done' ? `${title} — bekor qilish` : `${title} — bajarildi deb belgilash`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setPulses((p) => ({ ...p, [st.id]: (p[st.id] ?? 0) + 1 }))
                          actions.toggleStep(st.id, plan.minutes)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            e.stopPropagation()
                            setPulses((p) => ({ ...p, [st.id]: (p[st.id] ?? 0) + 1 }))
                            actions.toggleStep(st.id, plan.minutes)
                          }
                        }}
                        className="relative tap grid h-8 w-8 shrink-0 place-items-center"
                      >
                        <CheckDot state={state} />
                      </span>
                    </button>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <Dots pattern={pattern} current={13} />
              <span className="t-caption text-ink3">{streak > 0 ? `${streak} kun ketma-ket` : 'birinchi kun'}</span>
            </div>
          </section>

          <QuickStrip
            track={track}
            microDone={microDone}
            comb={comb}
            weakLabel={weakLabel}
            weakRoute={weakestSkill ? (weakRoute[weakestSkill.key] ?? 'grammatika') : 'grammatika'}
            open={open}
          />
        </div>

        {/* RIGHT · continue reading (when started), today’s video, quiz battle, audio + 7-day bars, Ilhom */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
          <ContinueReadingCard open={open} />
          <TodayVideoCard track={track} />
          <QuizBattleCard track={track} onOpenJamoa={onOpenJamoa} />
          <AudioWeekCard track={track} open={open} />
          <div data-testid="bugun-ilhom-wrap">
            <BugungiIlhom />
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── compact quick-action pills (track shortcut, no switchers) ───────────── */

function QuickStrip({
  track,
  microDone,
  comb,
  weakLabel,
  weakRoute,
  open,
}: {
  track: StudyTrack
  microDone: number
  comb: ReturnType<typeof combinedScore>
  weakLabel: string
  weakRoute: StepRoute
  open: (r: StepRoute | 'print', ref?: string) => void
}) {
  const items: { key: string; label: string; Icon: LucideIcon; route: StepRoute; badge?: string }[] =
    track === 'topik'
      ? [
          { key: 'writing', label: pick('Yozma tekshiruv', 'Writing correction'), Icon: FilePenLine, route: 'writing' },
          { key: 'weak', label: weakLabel ? `${pick('Zaif tur', 'Weak type')} · ${weakLabel}` : pick('Zaif tur mashqi', 'Weak-type drill'), Icon: Target, route: weakRoute },
          { key: 'mock', label: pick('TOPIK sinov', 'TOPIK mock'), Icon: Timer, route: 'sinov' },
        ]
      : track === 'kiip'
        ? [
            {
              key: 'kiip100',
              label: pick('KIIP 100 ball', 'KIIP 100 points'),
              Icon: Timer,
              route: 'sinov',
              badge: comb.total !== null ? `${comb.total}/100` : '75+25',
            },
            { key: 'oral', label: pick('Og‘zaki 25', 'Oral 25'), Icon: Mic, route: 'gapirish' },
          ]
        : [
            { key: 'typing', label: pick('60s sprint', '60s sprint'), Icon: Keyboard, route: 'typing' },
            {
              key: 'micro',
              label: pick('Hayot Koreyada', 'Life in Korea'),
              Icon: CalendarCheck,
              route: 'micro',
              badge: `${microDone}/${MICRO_TRACKS.length}`,
            },
          ]
  return (
    <section className="mt-5" data-testid={`quick-strip-${track}`}>
      <SectionLabel>{pick('TEZKOR', 'QUICK')}</SectionLabel>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map(({ key, label, Icon, route, badge }) => (
          <button
            key={key}
            type="button"
            onClick={() => open(route)}
            data-testid={`quick-${key}`}
            className="card tap inline-flex min-h-[42px] items-center gap-2 rounded-full px-3.5 py-2 text-left text-[12.5px] font-semibold text-ink"
          >
            <Icon size={15} className="shrink-0 text-accent" strokeWidth={2} />
            <span className="truncate">{label}</span>
            {badge ? <span className="chip-grey num shrink-0 px-2 py-0 text-[10px]">{badge}</span> : null}
            <ChevronRight size={14} className="shrink-0 text-ink3" />
          </button>
        ))}
      </div>
    </section>
  )
}

/* ── Bugungi Video Dars — the track’s featured video ──────────────────────── */

function TodayVideoCard({ track }: { track: StudyTrack }) {
  // Strict language matching: the English interface features an English-taught lesson, the Uzbek one
  // a lesson taught in Uzbek. Never an Uzbek Ibrat video in the English interface (or the reverse).
  const lang = useUiLang()
  const v = useMemo<StudioVideo | null>(() => {
    if (track === 'kiip') return studioFor('kiip', { lang })[0] ?? null
    if (track === 'topik') return studioFor('topik', { lang })[0] ?? null
    return lang === 'en'
      ? (studioFor('general', { lang })[0] ?? studioFor('starter', { lang })[0] ?? null)
      : (studioFor('starter', { lang })[0] ?? studioFor('general', { lang })[0] ?? null)
  }, [track, lang])
  if (!v) return null
  const sourceChip = track === 'kiip' ? 'KIIP' : track === 'topik' ? 'TOPIK' : lang === 'en' ? 'TTMIK · GO! Billy' : 'Ibrat'
  return (
    <section
      className="card overflow-hidden"
      data-testid="today-video-card"
      data-video-id={v.id}
      data-lang={studioLang(v)}
    >
      <div className="relative h-[152px] w-full overflow-hidden bg-inset">
        <img
          src={`https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg`}
          alt={`Iqra Video Studio: ${pick(v.title_uz, v.title_en)}`}
          width={480}
          height={360}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
          {v.level}% · {sourceChip}
        </span>
        <span className="absolute bottom-2.5 right-2.5 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#14383A] shadow">
          <Play size={16} className="ml-[2px]" fill="currentColor" />
        </span>
      </div>
      <div className="p-3.5">
        <p className="t-micro text-ink3">{pick('BUGUNGI VIDEO DARS', 'TODAY’S VIDEO LESSON')}</p>
        <p className="t-headline mt-1 line-clamp-2">{pick(v.title_uz, v.title_en)}</p>
        <p className="t-caption mt-0.5 truncate text-ink3">
          {v.author} · {v.minutes} {pick('daqiqa', 'min')}
        </p>
        <button
          type="button"
          onClick={() => studioPlayer.open(v)}
          data-testid="today-video-watch"
          className="btn-quiet tap mt-3 h-10 w-full justify-center rounded-[8px] text-[13px]"
        >
          <Play size={14} className="text-accent" />
          {pick('Ko‘rish →', 'Watch →')}
        </button>
      </div>
    </section>
  )
}

/* ── Do‘stlar bilan Viktorina Jangi — 5 questions, 60 s, +30 XP ───────────── */

type BattleQ = {
  prompt: string
  options: string[]
  answer: number
  skill: 'soz' | 'grammatika' | 'oqish' | 'gapirish' | 'madaniyat'
  section?: string
  b: number
}

const shuffleArr = <T,>(list: T[]): T[] => {
  const c = [...list]
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[c[i], c[j]] = [c[j], c[i]]
  }
  return c
}

function battleQuestions(track: StudyTrack): BattleQ[] {
  if (track === 'general') {
    const picks = shuffleArr(WORDS).slice(0, 5)
    return picks.map((w) => {
      const distractors = shuffleArr(WORDS.filter((x) => x.id !== w.id)).slice(0, 3).map((x) => x.uz)
      const options = shuffleArr([w.uz, ...distractors])
      return {
        prompt: pick(`«${w.ko}» qaysi ma'noni anglatadi?`, `What does «${w.ko}» mean?`),
        options,
        answer: options.indexOf(w.uz),
        skill: 'soz' as const,
        b: -0.2,
      }
    })
  }
  const pool =
    track === 'topik' ? [...trackItems('topik1'), ...trackItems('topik2')] : EXAM.filter((it) => it.section !== '쓰기')
  const items = shuffleArr(pool.filter((it) => it.options && it.options.length >= 2)).slice(0, 5)
  return items.map((it) => {
    const opts = (it.options ?? []).slice(0, 4)
    const skill: BattleQ['skill'] =
      it.section === '어휘'
        ? 'soz'
        : it.section === '문법'
          ? 'grammatika'
          : it.section === '한국문화' || it.section === '한국사회' || it.section === '법·제도'
            ? 'madaniyat'
            : 'oqish'
    return { prompt: it.stem_ko, options: opts, answer: Math.max(0, it.answer ?? 0), skill, section: it.section, b: it.b }
  })
}

function QuizBattleCard({ track, onOpenJamoa }: { track: StudyTrack; onOpenJamoa?: () => void }) {
  const [open, setOpen] = useState(false)
  const L = (uz: string, en: string) => pick(uz, en)
  return (
    <section className="card p-3.5" data-testid="quiz-battle-card">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] bg-ink text-canvas">
          <Swords size={20} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-micro text-ink3">{L('DO‘STLAR BILAN VIKTORINA JANGI', 'QUIZ BATTLE WITH FRIENDS')}</p>
          <p className="t-headline mt-0.5">
            {L('5 savol · 60 soniya · ', '5 questions · 60 seconds · ')}
            <span className="whitespace-nowrap">+30 XP</span>
          </p>
          <p className="t-caption mt-1 text-ink2">
            {track === 'topik'
              ? L('TOPIK I–II savollari — tezkor jonli jang.', 'TOPIK I–II questions in an instant live battle.')
              : track === 'kiip'
                ? L('KIIP savollari — tezkor jonli jang.', 'KIIP questions in an instant live battle.')
                : L('Kundalik so‘zlar — tezkor jonli jang.', 'Everyday words in an instant live battle.')}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-testid="battle-start"
          className="btn-primary tap h-10 min-h-0 flex-1 whitespace-nowrap rounded-[8px] px-3 text-[13px]"
        >
          <Swords size={15} className="shrink-0" /> {L('Boshlash', 'Start')}
        </button>
        {onOpenJamoa && (
          <button
            type="button"
            onClick={onOpenJamoa}
            data-testid="battle-challenge-friend"
            className="btn-quiet tap h-10 min-h-0 flex-1 whitespace-nowrap rounded-[8px] px-3 text-[12.5px]"
          >
            <Trophy size={15} className="shrink-0 text-accent" /> {L('Chaqirish', 'Challenge')}
          </button>
        )}
      </div>
      {open && <QuizBattleOverlay track={track} onClose={() => setOpen(false)} onOpenJamoa={onOpenJamoa} />}
    </section>
  )
}

function QuizBattleOverlay({
  track,
  onClose,
  onOpenJamoa,
}: {
  track: StudyTrack
  onClose: () => void
  onOpenJamoa?: () => void
}) {
  const L = (uz: string, en: string) => pick(uz, en)
  const [questions] = useState<BattleQ[]>(() => battleQuestions(track))
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const [left, setLeft] = useState(60)
  const [done, setDone] = useState(false)
  const finishedRef = useRef(false)
  const q = questions[idx]

  const finish = () => {
    if (finishedRef.current) return
    finishedRef.current = true
    setDone(true)
    actions.award({ xp: 30 })
  }

  useEffect(() => {
    if (done) return
    const t = window.setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          finish()
          return 0
        }
        return l - 1
      })
    }, 1000)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  // Escape closes the battle at any point (keyboard parity with the backdrop / X button).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const choose = (i: number) => {
    if (picked !== null || done || !q) return
    setPicked(i)
    const ok = i === q.answer
    if (ok) setCorrect((c) => c + 1)
    actions.record({ b: q.b, correct: ok, source: 'drill', skill: q.skill, ...(q.section ? { section: q.section } : {}) })
  }

  const next = () => {
    if (picked === null) return
    if (idx + 1 >= questions.length) finish()
    else {
      setIdx(idx + 1)
      setPicked(null)
    }
  }

  if (questions.length === 0) return null

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      data-testid="battle-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-[460px] rounded-[22px] border border-hairline bg-canvas p-4 shadow-hero"
      >
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-ink text-canvas">
            {done ? <Trophy size={18} /> : <Swords size={18} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-ink3">{L('VIKTORINA JANGI', 'QUIZ BATTLE')}</p>
            <p className="t-secondary font-semibold text-ink">
              {done ? L('Jang tugadi', 'Battle finished') : `${idx + 1}/${questions.length} · ${pick(TRACK_SHORT[track].uz, TRACK_SHORT[track].en)}`}
            </p>
          </div>
          {!done && (
            <span className="chip-blue num shrink-0 gap-1">
              <Clock size={11} /> 0:{String(left).padStart(2, '0')}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            data-testid="battle-close-x"
            aria-label={L('Yopish', 'Close')}
            className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink3 hover:bg-inset"
          >
            <X size={17} />
          </button>
        </div>

        {done ? (
          <div className="mt-4 text-center" data-testid="battle-done">
            <p className="num text-[44px] font-extrabold leading-none tracking-[-0.04em] text-accent">
              {correct}/{questions.length}
            </p>
            <p className="t-secondary mt-2 text-ink2">
              {L(`To‘g‘ri javoblar: ${correct}/${questions.length}`, `Correct answers: ${correct}/${questions.length}`)}
            </p>
            <p className="chip-good num mt-2 inline-flex">+30 XP</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={onClose} data-testid="battle-close" className="btn-primary tap h-11 min-h-0 flex-1">
                {L('Yopish', 'Close')}
              </button>
              {onOpenJamoa && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenJamoa()
                  }}
                  className="btn-quiet tap h-11 min-h-0 flex-1"
                >
                  <Trophy size={15} className="text-accent" /> {L('Jamoaga', 'To Jamoa')}
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-3">
              <div className="bar">
                <i style={{ width: `${Math.round((idx / questions.length) * 100)}%` }} />
              </div>
            </div>
            <p className="t-headline mt-3 leading-[26px]" data-testid="battle-prompt">
              {q.prompt}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2" lang="ko">
              {q.options.map((opt, i) => {
                const answered = picked !== null
                const isRight = i === q.answer
                const isChosen = picked === i
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={answered}
                    onClick={() => choose(i)}
                    data-testid={`battle-option-${i}`}
                    className={cx(
                      'tap flex min-h-[46px] w-full items-center gap-2 rounded-[13px] border px-3.5 py-2 text-left text-[14px] font-semibold',
                      !answered && 'border-hairline bg-card text-ink',
                      answered && isRight && 'border-good/50 bg-goodSoft text-good',
                      answered && isChosen && !isRight && 'border-bad/50 bg-badSoft text-bad',
                      answered && !isRight && !isChosen && 'border-hairline bg-card text-ink3',
                    )}
                  >
                    <span className="min-w-0 flex-1">{opt}</span>
                    {answered && isRight && <Check size={15} strokeWidth={3} />}
                  </button>
                )
              })}
            </div>
            {picked !== null && (
              <button type="button" onClick={next} data-testid="battle-next" className="btn-primary tap mt-3 h-11 text-[14px]">
                {idx + 1 >= questions.length ? L('Natijani ko‘rish', 'See the result') : L('Keyingi savol', 'Next question')}
              </button>
            )}
          </>
        )}
      </motion.div>
    </div>
  )
}

const TRACK_SHORT: Record<StudyTrack, { uz: string; en: string }> = {
  general: { uz: 'Umumiy', en: 'General' },
  topik: { uz: 'TOPIK', en: 'TOPIK' },
  kiip: { uz: 'KIIP', en: 'KIIP' },
}

/* ── Ovozli dars + 7-day XP / streak mini bar infographic ─────────────────── */

function AudioWeekCard({ track, open }: { track: StudyTrack; open: (r: StepRoute | 'print', ref?: string) => void }) {
  const s = useApp()
  const L = (uz: string, en: string) => pick(uz, en)
  const week = useMemo(() => {
    const out: { key: string; xp: number; day: number; today: boolean }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = todayKey(d)
      out.push({ key, xp: s.xpDays[key] ?? 0, day: d.getDate(), today: i === 0 })
    }
    return out
  }, [s.xpDays])
  const max = Math.max(1, ...week.map((w) => w.xp))
  const totalWeek = week.reduce((a, w) => a + w.xp, 0)
  const audioMeta =
    track === 'topik'
      ? L('TOPIK tinglash mashqlari', 'TOPIK listening drills')
      : track === 'kiip'
        ? L('KIIP kundalik dialoglari', 'KIIP daily dialogues')
        : L('0% Hangul va Koreyadagi hayot', '0% Hangul and life in Korea')

  return (
    <section className="card overflow-hidden" data-testid="audio-week-card">
      <button
        type="button"
        onClick={() => open('audio')}
        data-testid="quick-audio"
        className="tap flex w-full items-center gap-3 p-3.5 text-left"
      >
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-[8px] text-white"
          style={{ background: 'linear-gradient(150deg,#1E6F73 0%,#2F9E97 65%,#4F9D99 100%)' }}
        >
          <Headphones size={18} strokeWidth={2.1} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="t-secondary block font-bold text-ink">{L('Ovozli dars', 'Audio lesson')}</span>
          <span className="t-caption block truncate text-ink3">{audioMeta}</span>
        </span>
        <span className="chip-blue shrink-0 px-2 py-0.5 text-[10px]">{L('Tinglash', 'Listen')}</span>
        <ChevronRight size={15} className="shrink-0 text-ink3" />
      </button>

      <div className="border-t border-hairline px-3.5 py-3" data-testid="week-infographic">
        <div className="flex items-baseline justify-between">
          <p className="t-micro text-ink3">{L('HAFTALIK XP', 'WEEKLY XP')}</p>
          <span className="num t-caption font-semibold text-ink2">
            {totalWeek} XP · {streakDays(s)} {L('kun', 'days')}
          </span>
        </div>
        <div className="mt-2.5 flex items-end justify-between gap-1.5">
          {week.map((w) => {
            const h = w.xp > 0 ? Math.max(8, Math.round((w.xp / max) * 46)) : 4
            return (
              <div key={w.key} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-[48px] w-full items-end justify-center">
                  <span
                    className={cx(
                      'w-full max-w-[22px] rounded-[5px] transition-colors',
                      w.xp > 0 ? (w.today ? 'bg-accent' : 'bg-accent/55') : 'bg-dot',
                    )}
                    style={{ height: `${h}px` }}
                    title={`${w.xp} XP`}
                  />
                </div>
                <span className={cx('num text-[9.5px] font-semibold', w.today ? 'text-accent' : 'text-ink3')}>{w.day}</span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
