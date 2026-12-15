import { motion } from 'motion/react'
import { CalendarCheck, Layers, Timer, TrendingUp } from 'lucide-react'
import { cx } from './ui'

export type Tab = 'bugun' | 'mashq' | 'sinov' | 'natija'

const TABS: { key: Tab; label: string; Icon: typeof Layers }[] = [
  { key: 'bugun', label: 'Bugun', Icon: CalendarCheck },
  { key: 'mashq', label: 'Mashq', Icon: Layers },
  { key: 'sinov', label: 'Sinov', Icon: Timer },
  { key: 'natija', label: 'Natija', Icon: TrendingUp },
]

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      aria-label="Asosiy bo‘limlar"
      className="fixed bottom-[calc(var(--safe-bottom)+12px)] left-1/2 z-30 w-[min(420px,calc(100%-32px))] -translate-x-1/2"
    >
      <div className="glassbar flex items-center gap-0.5 rounded-full border border-white/70 p-1.5 shadow-pill">
        {TABS.map(({ key, label, Icon }) => {
          const on = key === tab
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              aria-current={on ? 'page' : undefined}
              className="relative flex flex-1 flex-col items-center gap-[3px] rounded-full px-1 py-[7px]"
            >
              {on && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-full bg-accentSoft"
                  transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                />
              )}
              <span className="relative z-10 grid place-items-center">
                <Icon
                  size={19}
                  strokeWidth={on ? 2.3 : 1.9}
                  className={cx('transition-colors', on ? 'text-accent' : 'text-ink3')}
                />
              </span>
              <span
                className={cx(
                  'relative z-10 text-[10.5px] leading-none tracking-[-0.01em]',
                  on ? 'font-semibold text-accent' : 'font-medium text-ink3',
                )}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
