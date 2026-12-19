import { motion } from 'motion/react'
import { CalendarCheck, Layers, Timer, TrendingUp, Users } from 'lucide-react'
import { IconSwap, cx } from './ui'
import { SPRING_PILL, SPRING_PRESS } from '../lib/spring'

export type Tab = 'bugun' | 'mashq' | 'sinov' | 'jamoa' | 'natija'

const TABS: { key: Tab; label: string; Icon: typeof Layers }[] = [
  { key: 'bugun', label: 'Bugun', Icon: CalendarCheck },
  { key: 'mashq', label: 'Mashq', Icon: Layers },
  { key: 'sinov', label: 'Sinov', Icon: Timer },
  { key: 'natija', label: 'Natija', Icon: TrendingUp },
  { key: 'jamoa', label: 'Jamoa', Icon: Users },
]

/**
 * v16 · Apple Floating Frosted-Glass Pill Dock (NightOps v3):
 *
 *   dock   26px radius · 1px hairline · 6px inner padding → active pill 19px (26 − 1 − 6 = 19)
 *   glass  backdrop-blur-2xl + saturation, a luminous top hairline and a soft lift shadow
 *   motion v16.1 — the shared pill slides on a crisp layout spring (SPRING_PILL); each tab is a
 *          motion button with a spring press (whileTap) and the active icon springs up in place;
 *          icons crossfade through a short blur on switch
 *   safe   the dock floats above env(safe-area-inset-bottom) and never touches the home bar
 *
 * On a tablet or laptop the Sidebar takes over and this steps out.
 */
export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      aria-label="Asosiy bo‘limlar"
      data-testid="tabbar"
      className="fixed bottom-[calc(var(--safe-bottom)+10px)] left-1/2 z-30 w-[min(452px,calc(100%-24px))] -translate-x-1/2 md:hidden"
    >
      <div
        data-testid="dock"
        className="glassbar con-dock relative flex items-center gap-0.5 border p-1.5 shadow-pill backdrop-blur-2xl"
        style={{
          boxShadow:
            '0 18px 44px -16px rgba(18, 40, 36, 0.34), 0 2px 6px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.55)',
        }}
      >
        {/* frosted top sheen — keeps the dock reading as glass in both Day and Night */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-3 top-[1px] h-px rounded-full bg-white/60 opacity-70 dark:bg-white/15"
        />
        {TABS.map(({ key, label, Icon }) => {
          const on = key === tab
          return (
            <motion.button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              data-testid={`tab-${key}`}
              aria-current={on ? 'page' : undefined}
              whileTap={{ scale: 0.9 }}
              transition={SPRING_PRESS}
              className="relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-[19px] px-1 py-2"
            >
              {on && (
                <motion.span
                  layoutId="tab-pill"
                  data-testid="dock-active-pill"
                  className="con-dock-pill absolute inset-0 border border-accentEdge/70 bg-accentSoft shadow-[0_4px_14px_-6px_rgba(30,111,115,.55)]"
                  transition={SPRING_PILL}
                />
              )}
              <motion.span
                className="relative z-10 grid place-items-center"
                animate={{ scale: on ? 1.06 : 1, y: on ? -0.5 : 0 }}
                transition={SPRING_PILL}
              >
                <IconSwap
                  show={on}
                  size={20}
                  off={<Icon size={19} strokeWidth={1.9} className="text-ink3" />}
                  on={<Icon size={19} strokeWidth={2.3} className="text-accent" />}
                />
              </motion.span>
              <span
                className={cx(
                  'relative z-10 text-[10px] leading-none tracking-[-0.01em] transition-colors duration-200',
                  on ? 'font-semibold text-accent' : 'font-medium text-ink3',
                )}
              >
                {label}
              </span>
            </motion.button>
          )
        })}
      </div>
    </nav>
  )
}
