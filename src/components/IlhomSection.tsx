import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import type { Ilhom } from '../data/ilhom'
import { pick, useUiLang } from '../lib/i18n'

/**
 * «O‘zbekistondan Koreyaga · Ilhom» — the landing page's editorial pause, celebrating the whole
 * country: Xiva & Xorazm (al-Xorazmiy), Toshkent & Farg‘ona (modern education and craft) and
 * Buxoro & Samarqand (Ibn Sino, Ulug‘bek, Navoiy), carried across to Seoul, Busan, Incheon and
 * Daejeon.
 *
 * It sits inside the site's midnight-navy night: a deep gradient (`#060E24 → #09193D →
 * #050C1F`) between the same tones as the hero, stats band and footer, carrying Uzbek turquoise
 * (`#2DD4BF` / `#00E5C3`) and a quiet warm gold (`#EAB308`) on frosted glass cards
 * (`bg-white/[0.04] border-white/10`). Film grain, two breathing radial glows and a drifting
 * luminous emblem watermark keep the motion organic — long easing, spring physics, no neon,
 * nothing that snaps.
 *
 * The copy is checked (see `src/data/ilhom.ts`): dates and works are the standard ones, and the
 * single quotation is Navoiy's own couplet, shown with its meaning rather than a loose
 * translation.
 */

/* Theme-aware palette (Day: Warm Paper + Sage Teal / Night: Obsidian + Muted Turquoise) */
const GOLD = 'var(--il-gold)'
const GOLD_SOFT = 'var(--il-gold-soft)'
const TURQUOISE = 'var(--il-turq)'
const MINT = 'var(--il-mint)'
const INK = 'var(--il-ink)'
const BODY = 'var(--il-body)'

/** Film grain, drawn by the browser — no image request, no external asset. */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23g)' opacity='0.42'/%3E%3C/svg%3E\")"

/**
 * The three cards on the landing page, one for each part of Uzbekistan: Xorazm (al-Xorazmiy and
 * Ichan-Qal’a), Toshkent & Farg‘ona (the metro and the valley’s crafts), and Buxoro & Samarqand
 * (Ibn Sino, Ulug‘bek, Navoiy) — each tied to studying in Korea.
 */
const CARDS: Ilhom[] = [
  {
    kicker: 'XIVA & XORAZM · AL-XORAZMIY',
    title: '«Algoritm» so‘zi Xorazmdan boshlangan',
    body: 'Xorazmlik olim Muhammad ibn Muso al-Xorazmiy IX asrda algebra asoslarini yozdi — «algoritm» so‘zi uning ismidan kelib chiqqan. Xivadagi Ichan-Qal’a esa 1990-yildan UNESCO ro‘yxatida.',
    tie: 'Xiva devorlaridek mustahkam poydevor: bugun o‘rgangan bir so‘zingiz ertaga ko‘prik bo‘ladi.',
    source: 'Al-Xorazmiy, «Al-Jabr val-muqobala» · UNESCO, 1990',
  },
  {
    kicker: 'TOSHKENT & FARG‘ONA · BUGUN',
    title: 'Zamonaviy ta’lim va hunar',
    body: 'Toshkent metrosi 1977-yil 6-noyabrda ochilgan — Markaziy Osiyodagi birinchi metro. Farg‘ona vodiysida esa Marg‘ilonning xon-atlasi va Rishton kulolchiligi asrlar davomida qo‘lda yasaladi.',
    tie: 'Seul, Busan, Incheon va Daejeondagi o‘qishingiz — shu mehnat va hunar an’anasining davomi.',
    source: 'Toshkent metropoliteni (1977) · Marg‘ilon xon-atlasi · Rishton kulolchiligi',
  },
  {
    kicker: 'BUXORO & SAMARQAND · ASRLAR',
    title: 'Ibn Sino, Ulug‘bek va Navoiy',
    body: 'Buxoro yaqinida tug‘ilgan Ibn Sino «Tib qonunlari»ni yozdi, Samarqandda Mirzo Ulug‘bek yulduzlarni o‘lchadi, Alisher Navoiy esa turkiy tilni yuksak adabiyotga aylantirdi.',
    tie: 'Buxorodan Busangacha minglab kilometr — lekin bitta maqsad: o‘qish, izlanish va kelajak.',
    source: 'Ibn Sino (980–1037) · Ulug‘bek (1394–1449) · Navoiy (1441–1501)',
  },
]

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
  useUiLang()

  return (
    <section
      id="ilhom"
      data-testid="landing-ilhom"
      className="ilhom-band relative isolate mt-12 w-full max-w-full scroll-mt-24 overflow-hidden border-y"
    >
      {/* ── atmosphere: grain, two breathing glows, a drifting emblem ───────── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-overlay"
        style={{ backgroundImage: GRAIN, backgroundSize: '160px 160px' }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-28 h-[440px] w-[440px] rounded-full blur-[74px]"
        style={{ background: 'radial-gradient(circle, rgba(45,212,191,0.30) 0%, rgba(45,212,191,0) 68%)' }}
        animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-24 h-[480px] w-[480px] rounded-full blur-[84px]"
        style={{ background: 'radial-gradient(circle, rgba(234,179,8,0.22) 0%, rgba(234,179,8,0) 70%)' }}
        animate={reduce ? undefined : { scale: [1.08, 1, 1.08], opacity: [0.9, 0.68, 0.9] }}
        transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.img
        src="/iqra-logo-luminous.png"
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute -right-6 top-10 hidden w-[300px] opacity-[0.07] md:block lg:right-6 lg:w-[360px]"
        animate={reduce ? undefined : { y: [0, -14, 0], rotate: [0, 1.2, 0] }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* turquoise → gold edge light along the top, so the band reads as one page with the hero */}
      <div
        aria-hidden
        className="relative h-px w-full"
        style={{
          background:
            'linear-gradient(90deg, rgba(45,212,191,0) 0%, rgba(45,212,191,0.55) 28%, rgba(234,179,8,0.55) 72%, rgba(234,179,8,0) 100%)',
        }}
      />

      <div className="relative mx-auto w-full max-w-6xl px-5 py-12 sm:px-6 md:py-16">
        <Rise className="max-w-[620px]">
          <p className="inline-flex max-w-full flex-wrap items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] sm:tracking-[0.2em]" style={{ color: GOLD }}>
            <Sparkles size={12} className="shrink-0" /> O‘zbekistondan Koreyaga · Ilhom
          </p>
          <h2 className="mt-2 text-[27px] font-extrabold leading-[33px] tracking-[-0.03em] sm:text-[34px] sm:leading-[40px]" style={{ color: INK }}>
            Bir varaq meros, bir kunlik niyat
          </h2>
          <p className="mt-2.5 text-[14.5px] leading-[22px]" style={{ color: BODY }}>
            Iqra faqat mashqlardan iborat emas. Har kuni bir sahifa ilhom: Xivadan Andijongacha,
            Buxorodan Nukusgacha — butun O‘zbekiston merosidan Seul, Busan, Incheon va Daejeondagi
            kundalik hayotingizgacha.
          </p>
        </Rise>

        {/* ── three editorial cards, one spring behind the other — centre pops (carousel depth) ── */}
        <div className="mt-7 grid w-full max-w-full min-w-0 grid-cols-1 gap-3.5 md:grid-cols-3 md:items-center">
          {CARDS.map((card, i) => (
            <motion.article
              key={card.title}
              data-testid={`ilhom-card-${i}`}
              className={
                'relative flex h-full min-w-0 flex-col rounded-[20px] ilhom-card p-4 backdrop-blur-sm transition-[transform,opacity,box-shadow] duration-300 sm:p-5 ' +
                (i === 1
                  ? 'md:z-10 md:-translate-y-2 md:scale-[1.03] md:opacity-100 md:shadow-[0_28px_70px_-30px_rgba(45,212,191,0.5)] md:hover:scale-[1.05]'
                  : 'md:scale-[0.97] md:opacity-[0.92] md:hover:scale-[1.01] md:hover:opacity-100')
              }
              initial={reduce ? false : { opacity: 0, y: 26, scale: 0.985 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ type: 'spring', stiffness: 58, damping: 16, mass: 0.95, delay: i * 0.11 }}
            >
              <span
                aria-hidden
                className="absolute left-4 top-0 h-[2px] w-10 rounded-full sm:left-5"
                style={{
                  background: i === 1 ? `linear-gradient(90deg, ${TURQUOISE}, ${MINT})` : `linear-gradient(90deg, ${GOLD}, ${GOLD_SOFT})`,
                  boxShadow: i === 1 ? '0 0 12px rgba(45,212,191,0.55)' : '0 0 12px rgba(234,179,8,0.45)',
                }}
              />
              <p className="break-words text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
                {card.kicker}
              </p>
              <h3 className="mt-1.5 text-[17.5px] font-extrabold leading-[23px] tracking-[-0.02em]" style={{ color: INK }}>
                {card.title}
              </h3>
              <p className="mt-2 text-[13.5px] leading-[20px]" style={{ color: BODY }}>
                {card.body}
              </p>
              <p className="mt-auto pt-3 text-[12.5px] font-medium leading-[19px]" style={{ color: 'var(--il-tie)' }}>
                {card.tie}
              </p>
              <p className="mt-1.5 text-[10.5px]" style={{ color: 'var(--il-fade)' }}>
                {card.source}
              </p>
            </motion.article>
          ))}
        </div>

        {/* ── the one quotation, with its meaning ─────────────────────────── */}
        <Rise delay={0.08}>
          <figure className="ilhom-rule mt-9 border-t pt-7 text-center">
            <blockquote className="mx-auto max-w-[620px] text-[19px] font-semibold leading-[30px] tracking-[-0.01em] sm:text-[22px] sm:leading-[34px]" style={{ color: INK }}>
              {pick(
                '«Odami ersang demagil odami, / Onikim yo‘q xalq g‘amidin g‘ami.»',
                '«If you are human, do not call human / One who carries no care for the people’s sorrow.»',
              )}
            </blockquote>
            <figcaption className="mt-2.5 text-[12px] leading-[18px]" style={{ color: GOLD_SOFT }}>
              Alisher Navoiy · «Mahbub ul-Qulub», 1500 —{' '}
              <span style={{ color: BODY }}>
                {pick(
                  'odam bo‘lsang, xalq g‘amini o‘z g‘amidek bilgan kishini odam de.',
                  'if you are human, call human only one who feels the people’s sorrow as their own.',
                )}
              </span>
            </figcaption>
          </figure>
        </Rise>

        {/* ── one quiet call to action ─────────────────────────────────────── */}
        <Rise delay={0.12}>
          <div className="mt-7 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
            <button
              onClick={onStart}
              data-testid="ilhom-start"
              className="tap inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white shadow-[0_14px_34px_-14px_rgba(45,212,191,0.65)]"
              style={{ background: 'linear-gradient(135deg,#0F5E5A 0%,#0D9488 48%,#0369A1 100%)' }}
            >
              {pick('Bugungi ilhomni boshlash', 'Start today’s inspiration')} <ArrowRight size={15} />
            </button>
            <span className="text-[11.5px]" style={{ color: 'var(--il-fade)' }}>
              {pick('Har kuni yangi karta · «Bugun» sahifasida', 'A new card every day · on the Today page')}
            </span>
          </div>
        </Rise>
      </div>

      {/* the section's own closing rule, gold, like a book's page edge */}
      <div
        aria-hidden
        className="relative h-[2px] w-full"
        style={{
          background: `linear-gradient(90deg, rgba(234,179,8,0) 0%, rgba(234,179,8,0.55) 22%, ${GOLD} 50%, rgba(234,179,8,0.55) 78%, rgba(234,179,8,0) 100%)`,
        }}
      />
    </section>
  )
}
