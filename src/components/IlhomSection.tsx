import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { ILHOM, type Ilhom } from '../data/ilhom'

/**
 * «Samarqanddan Koreyaga · Ilhom» — the landing page's editorial pause.
 *
 * It is the one warm, paper-coloured section on the page: Samarkand turquoise and a quiet gold,
 * a grain that never sits still, and two glows that breathe instead of blinking. The motion is
 * deliberately organic — long easing, spring physics, no neon, nothing that snaps.
 *
 * The copy is checked (see `src/data/ilhom.ts`): dates and works are the standard ones, and the
 * single quotation is Navoiy's own couplet, shown with its meaning rather than a loose
 * translation.
 */

const PAPER = '#FBF6EC'
const INK = '#241F17'
const BODY = '#4B4439'
const SAND = '#9A7B2E'
const SAND_SOFT = '#E7DCC4'
const HAIRLINE = '#E6DAC2'

/** Film grain, drawn by the browser — no image request, no external asset. */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23g)' opacity='0.42'/%3E%3C/svg%3E\")"

/** The three cards on the landing page: astronomy, language, and the road between the two countries. */
const CARDS: Ilhom[] = [ILHOM[0], ILHOM[7], ILHOM[6]]

function Rise({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ type: 'spring', stiffness: 62, damping: 17, mass: 0.9, delay }}
    >
      {children}
    </motion.div>
  )
}

export function IlhomSection({ onStart }: { onStart: () => void }) {
  const reduce = useReducedMotion()

  return (
    <section
      id="ilhom"
      data-testid="landing-ilhom"
      className="relative isolate mt-12 scroll-mt-20 overflow-hidden border-y"
      style={{ background: PAPER, color: INK, borderColor: HAIRLINE }}
    >
      {/* ── atmosphere: grain, two breathing glows, a drifting emblem ───────── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] mix-blend-multiply"
        style={{ backgroundImage: GRAIN, backgroundSize: '160px 160px' }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-28 h-[420px] w-[420px] rounded-full blur-[70px]"
        style={{ background: 'radial-gradient(circle, rgba(31,167,155,0.34) 0%, rgba(31,167,155,0) 68%)' }}
        animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-24 h-[460px] w-[460px] rounded-full blur-[80px]"
        style={{ background: 'radial-gradient(circle, rgba(201,162,39,0.30) 0%, rgba(201,162,39,0) 70%)' }}
        animate={reduce ? undefined : { scale: [1.08, 1, 1.08], opacity: [0.9, 0.68, 0.9] }}
        transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.img
        src="/iqra-logo.png"
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute -right-6 top-10 hidden w-[300px] opacity-[0.055] md:block lg:right-6 lg:w-[360px]"
        animate={reduce ? undefined : { y: [0, -14, 0], rotate: [0, 1.2, 0] }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative mx-auto w-full max-w-6xl px-5 py-12 sm:px-6 md:py-16">
        <Rise className="max-w-[620px]">
          <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.2em]" style={{ color: SAND }}>
            <Sparkles size={12} /> Samarqanddan Koreyaga · Ilhom
          </p>
          <h2 className="mt-2 text-[27px] font-extrabold leading-[33px] tracking-[-0.03em] sm:text-[34px] sm:leading-[40px]">
            Bir varaq meros, bir kunlik niyat
          </h2>
          <p className="mt-2.5 text-[14.5px] leading-[22px]" style={{ color: BODY }}>
            Iqra faqat mashqlardan iborat emas. Har kuni bir sahifa ilhom: Samarqand, Buxoro va
            Navoiy merosidan — Busan va Seuldagi kundalik hayotingizgacha.
          </p>
        </Rise>

        {/* ── three editorial cards, one spring behind the other ───────────── */}
        <div className="mt-7 grid gap-3.5 md:grid-cols-3">
          {CARDS.map((card, i) => (
            <motion.article
              key={card.title}
              data-testid={`ilhom-card-${i}`}
              className="relative flex h-full flex-col rounded-[20px] border p-4 sm:p-5"
              style={{ borderColor: HAIRLINE, background: 'rgba(255,255,255,0.62)' }}
              initial={reduce ? false : { opacity: 0, y: 26, scale: 0.985 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ type: 'spring', stiffness: 58, damping: 16, mass: 0.95, delay: i * 0.11 }}
            >
              <span
                aria-hidden
                className="absolute left-4 top-0 h-[2px] w-10 rounded-full sm:left-5"
                style={{ background: i === 1 ? '#1FA79B' : '#C9A227' }}
              />
              <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: SAND }}>
                {card.kicker}
              </p>
              <h3 className="mt-1.5 text-[17.5px] font-extrabold leading-[23px] tracking-[-0.02em]">{card.title}</h3>
              <p className="mt-2 text-[13.5px] leading-[20px]" style={{ color: BODY }}>
                {card.body}
              </p>
              <p className="mt-auto pt-3 text-[12.5px] font-medium leading-[19px]" style={{ color: '#6C5A2E' }}>
                {card.tie}
              </p>
              <p className="mt-1.5 text-[10.5px]" style={{ color: '#9A8F79' }}>
                {card.source}
              </p>
            </motion.article>
          ))}
        </div>

        {/* ── the one quotation, with its meaning ─────────────────────────── */}
        <Rise delay={0.08}>
          <figure className="mt-9 border-t pt-7 text-center" style={{ borderColor: HAIRLINE }}>
            <blockquote className="mx-auto max-w-[620px] text-[19px] font-semibold leading-[30px] tracking-[-0.01em] sm:text-[22px] sm:leading-[34px]">
              «Odami ersang demagil odami,
              <br />
              Onikim yo‘q xalq g‘amidin g‘ami.»
            </blockquote>
            <figcaption className="mt-2.5 text-[12px] leading-[18px]" style={{ color: '#6C5A2E' }}>
              Alisher Navoiy · «Mahbub ul-Qulub», 1500 — <span style={{ color: BODY }}>odam bo‘lsang, xalq g‘amini o‘z g‘amidek bilgan kishini odam de.</span>
            </figcaption>
          </figure>
        </Rise>

        {/* ── one quiet call to action ─────────────────────────────────────── */}
        <Rise delay={0.12}>
          <div className="mt-7 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
            <button
              onClick={onStart}
              data-testid="ilhom-start"
              className="tap inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white shadow-[0_10px_24px_-14px_rgba(31,43,60,0.8)]"
              style={{ background: 'linear-gradient(140deg,#1C6E63 0%,#1FA79B 55%,#2E8FA8 100%)' }}
            >
              Bugungi ilhomni boshlash <ArrowRight size={15} />
            </button>
            <span className="text-[11.5px]" style={{ color: '#8A8069' }}>
              Har kuni yangi karta · «Bugun» sahifasida
            </span>
          </div>
        </Rise>
      </div>

      {/* the section's own closing rule, gold, like a book's page edge */}
      <div
        aria-hidden
        className="relative h-[2px] w-full"
        style={{ background: `linear-gradient(90deg, rgba(201,162,39,0) 0%, ${SAND_SOFT} 22%, #C9A227 50%, ${SAND_SOFT} 78%, rgba(201,162,39,0) 100%)` }}
      />
    </section>
  )
}
