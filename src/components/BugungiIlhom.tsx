import { useCallback, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { RefreshCw, Share2, Zap } from 'lucide-react'
import { ilhomAt, ilhomShareText } from '../data/ilhom'
import { useTheme } from '../lib/theme'
import { cx } from './ui'

/**
 * «Bugungi ilhom» — one heritage card a day on the Bugun screen.
 *
 * The card turns with the calendar (`ilhomAt(0)`), and «yana» walks the list without waiting for
 * tomorrow. The watermark is the app's own Suzani emblem, breathing slowly; nothing here pops or
 * blinks. One tap sends the line out through the phone's share sheet, or copies it where the
 * browser has none (Jamoa's composer lives on its own screen, so this never pretends to post).
 *
 * It wears the site's midnight-navy identity in both themes: Day is a slate-50/white card with a
 * whisper of turquoise and gold, Night is the `#0E1B36` navy glass with a `border-white/10` edge —
 * the same family as the landing's Ilhom band instead of a clashing cream.
 */
export function BugungiIlhom({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  const { theme } = useTheme()
  const dark = theme === 'dark'
  const [offset, setOffset] = useState(0)
  const [said, setSaid] = useState('')
  const card = useMemo(() => ilhomAt(offset), [offset])

  const share = useCallback(async () => {
    const text = ilhomShareText(card)
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Bugungi ilhom · Iqra', text })
        setSaid('Ulashildi')
      } else {
        await navigator.clipboard.writeText(text)
        setSaid('Nusxalandi')
      }
    } catch {
      /* the sheet was dismissed, or the browser refuses both — say nothing rather than lie */
      setSaid('')
      return
    }
    window.setTimeout(() => setSaid(''), 2200)
  }, [card])

  return (
    <section
      data-testid="bugungi-ilhom"
      data-ilhom-tone={dark ? 'dark' : 'light'}
      aria-label="Bugungi ilhom"
      className={cx(
        'relative mt-3 overflow-hidden rounded-card border',
        dark ? 'border-white/10' : 'border-[#DCE7EA]',
        className,
      )}
      style={{
        background: dark
          ? 'radial-gradient(120% 100% at 0% 0%, rgba(45,212,191,0.16) 0%, rgba(45,212,191,0) 55%), radial-gradient(95% 90% at 100% 100%, rgba(234,179,8,0.12) 0%, rgba(234,179,8,0) 60%), #0E1B36'
          : 'radial-gradient(120% 100% at 0% 0%, rgba(45,212,191,0.10) 0%, rgba(45,212,191,0) 55%), radial-gradient(95% 90% at 100% 100%, rgba(234,179,8,0.09) 0%, rgba(234,179,8,0) 60%), linear-gradient(160deg, #FFFFFF 0%, #F8FAFC 58%, #F0F8F7 100%)',
      }}
    >
      {/* the emblem, breathing, half off the edge */}
      <motion.img
        src={dark ? '/iqra-logo-luminous.png' : '/iqra-logo.png'}
        alt=""
        aria-hidden
        draggable={false}
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute -bottom-10 -right-6 h-[118px] w-auto"
        animate={
          reduce
            ? { opacity: dark ? 0.12 : 0.10 }
            : { scale: [1, 1.045, 1], opacity: dark ? [0.10, 0.17, 0.10] : [0.08, 0.14, 0.08] }
        }
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative p-4">
        <p
          className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{ color: dark ? '#EAB308' : '#A16207' }}
        >
          <Zap size={11} className="shrink-0" />
          <span className="truncate">Bugungi ilhom · {card.kicker}</span>
        </p>
        <p
          className={cx(
            'mt-1.5 text-[15.5px] font-extrabold leading-[21px] tracking-[-0.015em]',
            dark ? 'text-[#F4F8FF]' : 'text-ink',
          )}
          lang={/[\uac00-\ud7a3]/.test(card.title) ? 'ko' : undefined}
        >
          {card.title}
        </p>
        <p className={cx('mt-1 text-[12.5px] leading-[19px]', dark ? 'text-[rgba(226,235,250,0.74)]' : 'text-ink2')}>
          {card.body}
        </p>
        <p
          className="mt-2 text-[11.5px] font-medium leading-[17px]"
          style={{ color: dark ? '#7FF0E2' : '#0F766E' }}
        >
          {card.tie}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className={cx('min-w-0 truncate text-[10.5px]', dark ? 'text-white/50' : 'text-ink3')}>
            {said || card.source}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOffset((o) => o + 1)}
              aria-label="Boshqa ilhom"
              className={cx(
                'tap grid h-8 w-8 place-items-center rounded-full',
                dark ? 'bg-white/10 text-white/75' : 'bg-slate-100 text-slate-600',
              )}
            >
              <RefreshCw size={14} />
            </button>
            <button
              type="button"
              onClick={() => void share()}
              className={cx(
                'tap inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold',
                dark ? 'bg-[#2DD4BF]/20 text-[#7FF0E2]' : 'bg-[#0D9488]/10 text-[#0F766E]',
              )}
            >
              <Share2 size={13} /> Ulashish
            </button>
          </span>
        </div>
      </div>
    </section>
  )
}
