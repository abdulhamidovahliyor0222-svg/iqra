import { useCallback, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { RefreshCw, Share2, Sparkles } from 'lucide-react'
import { ilhomAt, ilhomShareText } from '../data/ilhom'
import { cx } from './ui'

/**
 * «Bugungi ilhom» — one heritage card a day on the Bugun screen.
 *
 * The card turns with the calendar (`ilhomAt(0)`), and «yana» walks the list without waiting for
 * tomorrow. The watermark is the app's own Suzani emblem, breathing slowly; nothing here pops or
 * blinks. One tap sends the line out through the phone's share sheet, or copies it where the
 * browser has none (Jamoa's composer lives on its own screen, so this never pretends to post).
 */
export function BugungiIlhom({ className }: { className?: string }) {
  const reduce = useReducedMotion()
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
      aria-label="Bugungi ilhom"
      className={cx(
        'relative mt-3 overflow-hidden rounded-card border border-hairline bg-card',
        className,
      )}
    >
      {/* warm wash, so the card reads as a page rather than a panel — in Day and Night alike */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-warn/[0.07]" />

      {/* the emblem, breathing, half off the edge */}
      <motion.img
        src="/iqra-logo.png"
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute -bottom-10 -right-6 h-[118px] w-auto opacity-[0.14]"
        animate={reduce ? undefined : { scale: [1, 1.045, 1], opacity: [0.12, 0.19, 0.12] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative p-4">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-warn">
          <Sparkles size={11} className="shrink-0" />
          <span className="truncate">Bugungi ilhom · {card.kicker}</span>
        </p>
        <p className="mt-1.5 text-[15.5px] font-extrabold leading-[21px] tracking-[-0.015em] text-ink" lang={/[\uac00-\ud7a3]/.test(card.title) ? 'ko' : undefined}>
          {card.title}
        </p>
        <p className="mt-1 text-[12.5px] leading-[19px] text-ink2">{card.body}</p>
        <p className="mt-2 text-[11.5px] font-medium leading-[17px] text-warn">{card.tie}</p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[10.5px] text-ink3">{said || card.source}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOffset((o) => o + 1)}
              aria-label="Boshqa ilhom"
              className="tap grid h-8 w-8 place-items-center rounded-full bg-inset text-ink2"
            >
              <RefreshCw size={14} />
            </button>
            <button
              type="button"
              onClick={() => void share()}
              className="tap inline-flex min-h-8 items-center gap-1.5 rounded-full bg-warn/15 px-3 text-[12px] font-semibold text-warn"
            >
              <Share2 size={13} /> Ulashish
            </button>
          </span>
        </div>
      </div>
    </section>
  )
}
