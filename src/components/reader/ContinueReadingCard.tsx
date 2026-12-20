import { motion } from 'motion/react'
import { BookOpenText, ChevronRight } from 'lucide-react'
import { useUiLang } from '../../lib/i18n'
import { SPRING_PRESS } from '../../lib/spring'
import { useApp } from '../../lib/store'
import { pickLang } from '../../lib/readerLang'
import type { StepRoute } from '../../lib/plans'

/**
 * Bugun · Continue Reading — shown only when the learner has actually started a book.
 * New users see nothing (no empty card, no persuasion block).
 */
export function ContinueReadingCard({ open }: { open: (r: StepRoute | 'print', ref?: string) => void }) {
  const lang = useUiLang()
  const s = useApp()
  const last = s.reader?.last ?? null
  if (!last) return null
  const pick = (uz: string, en: string) => (lang === 'en' ? en : uz)
  const title = pickLang(lang, last.title_ko, last.title_uz, last.title_en) || last.title_ko
  const pct = Math.max(0, Math.min(1, Number(last.percent) || 0))
  const total = Math.max(1, Number(last.sectionCount) || 1)
  const current = Math.min(total, Math.max(1, (Number(last.sectionIndex) || 0) + 1))
  const hue = 165 + (Math.abs(last.ref.length * 37) % 80)

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 22 }}
      className="card overflow-hidden"
      data-testid="continue-reading-card"
      data-book={last.ref}
    >
      <div className="flex items-center gap-3 p-3.5">
        <button
          type="button"
          onClick={() => open('kitob', `${last.ref}:${last.sectionIndex}`)}
          className="tap flex min-w-0 flex-1 items-center gap-3 text-left"
          aria-label={`${pick('Davom ettirish', 'Continue reading')}: ${title}`}
        >
          <span
            aria-hidden
            className="grid h-[68px] w-[48px] shrink-0 place-items-center rounded-[10px] shadow-card"
            style={{ background: `linear-gradient(155deg, hsl(${hue} 34% 34%) 0%, hsl(${hue} 38% 22%) 100%)` }}
          >
            <BookOpenText size={17} className="text-white/90" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-micro block text-accent">{pick('DAVOM ETTIRISH', 'CONTINUE READING')}</span>
            <span className="mt-0.5 block truncate text-[15.5px] font-bold leading-[21px] text-ink" lang="ko">
              {last.title_ko}
            </span>
            {title && title !== last.title_ko && (
              <span className="t-caption block truncate text-ink2">{title}</span>
            )}
            <span className="t-caption num mt-1 block text-ink3">
              p. {current} / {total} · {Math.round(pct * 100)}%
            </span>
            <span className="mt-1.5 block h-[4px] w-full overflow-hidden rounded-full bg-track">
              <i className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(4, Math.round(pct * 100))}%` }} />
            </span>
          </span>
        </button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          transition={SPRING_PRESS}
          onClick={() => open('kitob', `${last.ref}:${last.sectionIndex}`)}
          aria-label={pick('Davom ettirish', 'Continue reading')}
          data-testid="continue-reading-go"
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-white shadow-pill"
        >
          <ChevronRight size={19} />
        </motion.button>
      </div>
    </motion.section>
  )
}
