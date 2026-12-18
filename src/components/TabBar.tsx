import { motion } from 'motion/react'
import { CalendarCheck, Layers, Timer, TrendingUp, Users } from 'lucide-react'
import { cx } from './ui'

export type Tab = 'bugun' | 'mashq' | 'sinov' | 'jamoa' | 'natija'

const TABS: { key: Tab; label: string; Icon: typeof Layers }[] = [
  { key: 'bugun', label: 'Bugun', Icon: CalendarCheck },
  { key: 'mashq', label: 'Mashq', Icon: Layers },
  { key: 'sinov', label: 'Sinov', Icon: Timer },
  { key: 'natija', label: 'Natija', Icon: TrendingUp },
  { key: 'jamoa', label: 'Jamoa', Icon: Users },
]

/** The floating iPhone bar. On a tablet or laptop the Sidebar takes over and this steps out. */
export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      aria-label="Asosiy bo‘limlar"
      data-testid="tabbar"
      className="fixed bottom-[calc(var(--safe-bottom)+12px)] left-1/2 z-30 w-[min(440px,calc(100%-24px))] -translate-x-1/2 md:hidden"
    >
      <div className="glassbar flex items-center gap-0.5 rounded-full border border-hairline p-1.5 shadow-pill">
        {TABS.map(({ key, label, Icon }) => {
          const on = key === tab
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              data-testid={`tab-${key}`}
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
                  'relative z-10 text-[10px] leading-none tracking-[-0.01em]',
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
