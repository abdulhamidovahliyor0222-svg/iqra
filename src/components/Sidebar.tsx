import { CalendarCheck, Layers, Timer, TrendingUp, UserRound, Users, Wand2, Zap } from 'lucide-react'
import { cx } from './ui'
import { KiipLogo } from './KiipLogo'
import type { Tab } from './TabBar'
import type { Credits } from '../lib/v7'
import { pick } from '../lib/i18n'

/**
 * The tablet/laptop frame: a fixed left rail with the five tabs, the AI Ustoz action, the learner's
 * streak / XP / AI credits and the way into the control panel. Hidden below 768px, where the floating
 * TabBar keeps the exact iPhone layout.
 */
const ITEMS: { key: Tab; label: string; Icon: typeof Layers }[] = [
  { key: 'bugun', label: 'Bugun', Icon: CalendarCheck },
  { key: 'mashq', label: 'Mashq', Icon: Layers },
  { key: 'sinov', label: 'Sinov', Icon: Timer },
  { key: 'natija', label: 'Natija', Icon: TrendingUp },
  { key: 'jamoa', label: 'Jamoa', Icon: Users },
]

export function Sidebar({
  tab,
  onChange,
  onOpenAgent,
  onOpenSettings,
  streak,
  xp,
  credits,
  name,
  handle,
  stage,
}: {
  tab: Tab
  onChange: (t: Tab) => void
  onOpenAgent: () => void
  onOpenSettings: () => void
  streak: number
  xp: number
  credits: Credits | null
  name: string
  handle: string
  stage: number | null
}) {
  return (
    <aside className="hidden shrink-0 flex-col border-r border-hairline bg-card/40 px-3 py-4 md:flex md:w-[200px] lg:w-[252px]" data-testid="sidebar">
      <div className="flex items-center gap-2.5 px-2">
        <KiipLogo size={30} />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-extrabold leading-[19px] tracking-[-0.02em]">Iqra</p>
          <p className="t-caption truncate text-ink3">Koreys tili · KIIP &amp; TOPIK</p>
        </div>
      </div>

      <nav className="mt-6 space-y-1" aria-label="Asosiy bo‘limlar">
        {ITEMS.map(({ key, label, Icon }) => {
          const on = key === tab
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              aria-current={on ? 'page' : undefined}
              className={cx(
                'tap flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors',
                on ? 'bg-accentSoft text-accent' : 'text-ink2 hover:bg-inset',
              )}
            >
              <Icon size={18} strokeWidth={on ? 2.3 : 1.9} />
              <span className={cx('text-[14px]', on ? 'font-bold' : 'font-medium')}>{label}</span>
              {on && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />}
            </button>
          )
        })}
      </nav>

      <button
        onClick={onOpenAgent}
        className="tap mt-5 flex min-h-[44px] items-center gap-2.5 rounded-[12px] bg-ink px-3 py-2.5 text-left text-canvas"
        data-testid="sidebar-agent"
      >
        <Wand2 size={17} />
        <span className="text-[13.5px] font-semibold">AI Ustoz</span>
        <span className="ml-auto rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold">
          {credits?.unlimited ? '∞' : `${credits?.remaining ?? 0}`}
        </span>
      </button>

      <div className="mt-5 rounded-[14px] border border-hairline bg-card p-3">
        <p className="t-micro text-ink3">BU HAFTA</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          <div>
            <p className="num text-[16px] font-extrabold leading-none text-warn">{streak}</p>
            <p className="t-caption mt-0.5 text-ink3">kun</p>
          </div>
          <div>
            <p className="num text-[16px] font-extrabold leading-none text-accent">{xp}</p>
            <p className="t-caption mt-0.5 text-ink3">XP</p>
          </div>
          <div>
            <p className="num flex items-center justify-center gap-0.5 text-[16px] font-extrabold leading-none">
              <Zap size={11} className="text-accent" />
              {credits?.unlimited ? '∞' : (credits?.remaining ?? 0)}
            </p>
            <p className="t-caption mt-0.5 text-ink3">AI kredit</p>
          </div>
        </div>
      </div>

      <button
        onClick={onOpenSettings}
        className="tap mt-auto flex items-center gap-2.5 rounded-[12px] px-2 py-2 text-left hover:bg-inset"
        data-testid="sidebar-profile"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset text-[14px] font-bold text-ink2">
          {(name || 'K').trim().charAt(0).toUpperCase() || <UserRound size={16} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-ink">{name || 'Mehmon'}</span>
          <span className="block truncate text-[10.5px] text-ink3">
            {handle || pick('Hisob yo‘q', 'No account')} {stage !== null ? `· ${pick(`${stage}-bosqich`, `stage ${stage}`)}` : ''}
          </span>
        </span>
      </button>

      <p className="mt-2 px-2 text-[9px] leading-[13px] text-ink3">
        Iqra · Koreys tili, KIIP &amp; TOPIK
      </p>
    </aside>
  )
}
