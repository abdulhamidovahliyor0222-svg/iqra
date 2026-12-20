import { useId, useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { BadgeCheck, Printer, ShieldCheck } from 'lucide-react'
import type { Certificate } from '../lib/v7'
import { cx } from './ui'

/**
 * The Iqra Rasmiy Sertifikati — a ceremonial award card with an Uzbek *girih* mosaic frame that
 * stays compact enough to fit one 390×844 phone screen:
 *
 *   · a woven band of gold eight-point stars on deep teal around all four edges, with a four-corner
 *     girih rosette plate over each junction;
 *   · a parchment-and-turquoise recipient panel with a score medallion and level badge;
 *   · a QR code (76 px on compact cards, 116 px on wide cards) beside its live-check copy in a
 *     gold → turquoise frame with corner brackets;
 *   · motion/react: a spring entrance, a gentle diagonal light-sheen sweep, and an animated gold
 *     verification seal in the footer. All of it respects `prefers-reduced-motion`.
 *
 * The QR carries the exact public verification URL (`…/?cert=<id>`), so a phone camera opens the
 * same facts this card shows. The same component is used on the Landing feature card, the public
 * `?cert=` verification page, the QR preview sheet and the Natija certificates.
 */

const TEAL = '#0B4744'
const TEAL_BRIGHT = '#0FA79C'
const GOLD = '#C9A227'
const GOLD_LIGHT = '#E8C56B'

/** One edge of the girih mosaic frame: a 14 px band of eight-point stars tiled by an SVG pattern. */
function GirihBand({
  side,
  patternId,
  size = 14,
}: {
  side: 'top' | 'bottom' | 'left' | 'right'
  patternId: string
  size?: number
}) {
  const horizontal = side === 'top' || side === 'bottom'
  const style: React.CSSProperties = horizontal
    ? { left: 0, right: 0, height: size, [side]: 0 }
    : { top: 0, bottom: 0, width: size, [side]: 0 }
  const box = size * 0.42
  const rot = size * 0.21
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute"
      style={style}
      width={horizontal ? '100%' : size}
      height={horizontal ? size : '100%'}
    >
      <defs>
        <pattern id={patternId} width={size} height={size} patternUnits="userSpaceOnUse">
          <rect width={size} height={size} fill={TEAL} />
          <g transform={`translate(${size / 2} ${size / 2})`}>
            <rect x={-rot} y={-rot} width={box} height={box} fill={GOLD_LIGHT} />
            <rect x={-rot} y={-rot} width={box} height={box} fill={GOLD_LIGHT} transform="rotate(45)" />
            <circle r={size * 0.095} fill={TEAL_BRIGHT} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  )
}

/** A girih rosette plate that sits over each corner of the mosaic frame. */
function GirihCorner({ className, rich }: { className?: string; rich: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 48"
      className={cx(
        'pointer-events-none absolute drop-shadow-[0_1px_1px_rgba(120,90,20,0.25)]',
        rich ? 'h-[34px] w-[34px]' : 'h-[18px] w-[18px]',
        className,
      )}
    >
      <rect x="1" y="1" width="46" height="46" rx="11" fill="#FFFDF7" stroke={GOLD} strokeWidth="1.4" />
      <g transform="translate(24 24)">
        <rect x="-13" y="-13" width="26" height="26" rx="1.5" fill="#F6EEDB" stroke={TEAL} strokeWidth="1.4" />
        <rect x="-13" y="-13" width="26" height="26" rx="1.5" fill="#F6EEDB" stroke={TEAL} strokeWidth="1.4" transform="rotate(45)" />
        <rect x="-7.2" y="-7.2" width="14.4" height="14.4" fill={GOLD_LIGHT} stroke={GOLD} strokeWidth="0.9" />
        <rect x="-7.2" y="-7.2" width="14.4" height="14.4" fill={GOLD_LIGHT} stroke={GOLD} strokeWidth="0.9" transform="rotate(45)" />
        <circle r="3.4" fill={TEAL_BRIGHT} stroke="#FFFDF7" strokeWidth="0.8" />
      </g>
    </svg>
  )
}

/** The animated gold verification seal: a slowly turning guilloche ring and a breathing halo. */
function VerificationSeal({ reduce, rich }: { reduce: boolean; rich: boolean }) {
  return (
    <div
      className={cx(
        'relative mx-auto grid shrink-0 place-items-center',
        rich ? 'h-[52px] w-[52px]' : 'h-[38px] w-[38px]',
      )}
      aria-hidden
      data-testid="cert-seal"
    >
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(from 0deg, ${GOLD} 0deg, #F7E3A1 90deg, ${GOLD} 180deg, #F7E3A1 270deg, ${GOLD} 360deg)`,
        }}
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
      />
      <span
        className="absolute inset-[3px] rounded-full"
        style={{
          background: 'radial-gradient(circle at 35% 28%, #FFF9E3 0%, #EBCB76 55%, #B8912F 100%)',
          boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.8), inset 0 -2px 5px rgba(110,75,10,0.35)',
        }}
      />
      <motion.span
        className="absolute inset-[3px] rounded-full border border-dashed border-[#0B4744]/40"
        animate={reduce ? undefined : { rotate: -360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
      />
      <span
        className="relative grid h-[56%] w-[56%] place-items-center rounded-full text-[#F7E3A1]"
        style={{
          background: 'radial-gradient(circle at 40% 30%, #145C57, #0B4744 70%)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.28), inset 0 1px 1px rgba(255,255,255,0.25)',
        }}
      >
        <BadgeCheck strokeWidth={2.4} className={rich ? 'h-[18px] w-[18px]' : 'h-[12px] w-[12px]'} />
      </span>
      {!reduce && (
        <motion.span
          className="absolute rounded-full border border-[#E8C56B]"
          style={{ inset: -4 }}
          animate={{ scale: [1, 1.22, 1], opacity: [0.6, 0, 0.6] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
    </div>
  )
}

export function CertificateCard({
  certificate,
  onPrint,
  className,
}: {
  certificate: Certificate
  onPrint?: () => void
  className?: string
}) {
  const reduce = useReducedMotion() ?? false
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const date = new Date(certificate.issuedAt)
  const issued = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const pct = Math.round((certificate.score / Math.max(1, certificate.maxScore)) * 1000) / 10

  // The card lives in narrow (304px landing column) and wide (480px+ verify/Natija) slots alike.
  // Switch to the rich layout by the card's own width rather than the viewport, so a tablet's
  // two-column landing (312px card) keeps the compact, unmistakable certificate proportions.
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [rich, setRich] = useState(false)
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const measure = () => setRich(el.clientWidth >= 460)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <motion.div
      ref={cardRef}
      className={cx(
        'cert-card relative w-full min-w-0 max-w-full overflow-hidden rounded-[26px] bg-[#FFFDF7] text-[#1A1A1A] shadow-[0_26px_60px_-26px_rgba(11,71,68,0.5),0_3px_10px_-4px_rgba(138,109,43,0.35)] ring-1 ring-[#C9A227]/50',
        className,
      )}
      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' } as React.CSSProperties}
      data-testid="certificate-card"
      data-cert-id={certificate.id}
      initial={reduce ? false : { opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 70, damping: 16, mass: 0.9 }}
    >
      {/* parchment wash: warm light above, a turquoise breath on the right, gold on the left */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 0%, rgba(255,255,255,0.92) 0%, rgba(255,253,247,0) 58%), radial-gradient(72% 62% at 100% 100%, rgba(15,167,156,0.14) 0%, rgba(15,167,156,0) 62%), radial-gradient(72% 62% at 0% 100%, rgba(201,162,39,0.14) 0%, rgba(201,162,39,0) 62%)',
        }}
      />
      {/* a very faint Suzani rosette watermark behind the recipient panel */}
      <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 top-16 h-56 w-56 opacity-[0.055]">
        <g transform="translate(100 100)" fill="none" stroke={TEAL} strokeWidth="3">
          <rect x="-62" y="-62" width="124" height="124" />
          <rect x="-62" y="-62" width="124" height="124" transform="rotate(45)" />
          <circle r="34" />
          <circle r="14" />
        </g>
      </svg>

      {/* ── girih mosaic frame: four patterned bands + four corner rosettes ───── */}
      <GirihBand side="top" patternId={`${uid}-t`} />
      <GirihBand side="bottom" patternId={`${uid}-b`} />
      <GirihBand side="left" patternId={`${uid}-l`} />
      <GirihBand side="right" patternId={`${uid}-r`} />
      <GirihCorner className="left-0 top-0" rich={rich} />
      <GirihCorner className="right-0 top-0" rich={rich} />
      <GirihCorner className="bottom-0 left-0" rich={rich} />
      <GirihCorner className="bottom-0 right-0" rich={rich} />

      {/* ── diagonal light-sheen sweep (motion, off under reduced motion) ─────── */}
      {!reduce && (
        <motion.span
          aria-hidden
          data-testid="cert-sheen"
          className="no-print pointer-events-none absolute inset-y-0 left-0 w-[42%]"
          style={{
            background:
              'linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.12) 22%, rgba(255,255,255,0.62) 50%, rgba(255,255,255,0.12) 78%, rgba(255,255,255,0) 100%)',
          }}
          initial={{ x: '-180%', skewX: -14 }}
          animate={{ x: '430%', skewX: -14 }}
          transition={{ duration: 3.4, ease: 'easeInOut', repeat: Infinity, repeatDelay: 2.8 }}
        />
      )}

      <div className={cx('relative min-w-0', rich ? 'px-9 py-7' : 'px-4 py-4')}>
        {/* ── header ─────────────────────────────────────────────────────────── */}
        <div className={cx('flex', rich ? 'items-start gap-3' : 'items-center gap-2')}>
          <img
            src="/iqra-logo.png"
            alt={rich ? 'Iqra — Suzani Knot logotipi' : 'Iqra logotipi'}
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className={cx('shrink-0 object-contain', rich ? 'mt-0.5 h-14 w-14' : 'h-10 w-10')}
          />
          <div className="min-w-0 flex-1">
            <p className={cx('font-extrabold uppercase text-[#8A6D2B]', rich ? 'text-[9.5px] tracking-[0.2em]' : 'text-[7.5px] tracking-[0.18em]')}>
              Iqra rasmiy sertifikati
            </p>
            <h2 className={cx('font-extrabold tracking-[-0.02em]', rich ? 'mt-1 text-[26px] leading-[31px]' : 'mt-0.5 text-[18px] leading-[22px]')}>
              Tasdiqlangan sertifikat
            </h2>
            <p className={cx('text-[#6B6B6B]', rich ? 'mt-1 text-[11.5px] leading-[15px]' : 'mt-0.5 text-[9.5px] leading-[12px]')}>
              Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi
            </p>
          </div>
        </div>

        {/* ── recipient panel ────────────────────────────────────────────────── */}
        <div className={cx('relative w-full min-w-0 overflow-hidden border border-[#D9C48A] bg-gradient-to-br from-[#FFFCF3] via-white to-[#F1FBF7]', rich ? 'mt-5 rounded-[20px] p-5' : 'mt-2.5 rounded-[16px] p-2.5')}>
          <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full border-[10px] border-[#0FA79C]/10" />
          <div aria-hidden className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full border-[10px] border-[#C9A227]/10" />

          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <p className={cx('font-bold uppercase text-[#8A6D2B]', rich ? 'text-[9.5px] tracking-[0.18em]' : 'text-[8px] tracking-[0.16em]')}>Oluvchi</p>
            <span className={cx('inline-flex items-center rounded-full bg-[#E9F7F3] py-0.5 font-bold text-[#0B6B63]', rich ? 'gap-1 px-2 text-[9px] leading-normal' : 'gap-0.5 px-1.5 text-[8px] leading-[11px]')}>
              <ShieldCheck size={11} className={rich ? 'h-[11px] w-[11px]' : 'h-[10px] w-[10px]'} /> Tasdiqlangan
            </span>
          </div>
          <p className={cx('relative break-words font-extrabold tracking-[-0.02em]', rich ? 'mt-1 text-[30px] leading-[36px]' : 'mt-0.5 text-[21px] leading-[24px]')} lang="ko">
            {certificate.recipientName}
          </p>
          {certificate.recipientHandle && (
            <p className={cx('relative font-semibold text-[#0F766E]', rich ? 'text-[12.5px] leading-normal' : 'text-[11px] leading-[14px]')}>{certificate.recipientHandle}</p>
          )}

          <div className={cx('relative items-center', rich ? 'mt-4 flex flex-wrap gap-3' : 'mt-2.5 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-2')}>
            {/* score medallion + percentage + level badge (compact on narrow cards, ceremonial on wide ones) */}
            <div className={cx('flex max-w-full min-w-0 items-center border border-[#C9A227]/55 bg-white/90 shadow-[0_10px_22px_-14px_rgba(138,109,43,0.7)]', rich ? 'gap-3 rounded-[16px] px-3 py-2.5' : 'gap-2 rounded-[13px] px-2 py-1.5')}>
              <div
                className={cx('grid shrink-0 place-items-center rounded-full text-white', rich ? 'h-[60px] w-[60px]' : 'h-[40px] w-[40px]')}
                style={{
                  background: 'conic-gradient(from 210deg, #0B4744 0deg, #0FA79C 140deg, #0B4744 360deg)',
                  boxShadow: 'inset 0 0 0 2.5px rgba(232,197,107,0.9), 0 6px 14px -8px rgba(11,71,68,0.6)',
                }}
              >
                <span className="text-center leading-none">
                  <span className={cx('num block font-extrabold', rich ? 'text-[18px] leading-[20px]' : 'text-[14px] leading-[15px]')}>{certificate.score}</span>
                  <span className={cx('num block font-bold text-[#F7E3A1]', rich ? 'text-[8.5px] leading-[11px]' : 'text-[7px] leading-[9px]')}>
                    / {certificate.maxScore}
                  </span>
                </span>
              </div>
              <div className="min-w-0">
                <p className={cx('font-bold uppercase text-[#8A6D2B]', rich ? 'text-[8.5px] tracking-[0.14em]' : 'text-[7.5px] tracking-[0.12em]')}>Natija</p>
                <p className={cx('num font-extrabold', rich ? 'text-[20px] leading-[23px]' : 'text-[16px] leading-[18px]')}>{pct}%</p>
                {certificate.levelLabel && (
                  <span className={cx('mt-0.5 inline-flex max-w-full items-center rounded-full bg-[#0B4744] py-0.5 font-bold text-[#F7E3A1]', rich ? 'px-2 text-[10px] leading-[14px]' : 'px-1.5 text-[8px] leading-[10px]')} lang="ko">
                    <span className="truncate">{certificate.levelLabel}</span>
                  </span>
                )}
              </div>
            </div>

            <div className={cx('min-w-0 grid text-[11px]', rich ? 'flex-1 basis-0 grid-cols-2 gap-x-3 gap-y-2' : 'grid-cols-1 gap-y-1.5')}>
              <div className="min-w-0">
                <p className={cx('uppercase text-[#8A6D2B]', rich ? 'text-[8.5px] leading-normal tracking-[0.12em]' : 'text-[7.5px] leading-[9px] tracking-[0.1em]')}>Imtihon</p>
                <p className={cx('break-words text-[11px] font-semibold', rich ? 'leading-normal' : 'leading-[14px]')} lang="ko">{certificate.examType}</p>
              </div>
              <div className="min-w-0">
                <p className={cx('uppercase text-[#8A6D2B]', rich ? 'text-[8.5px] leading-normal tracking-[0.12em]' : 'text-[7.5px] leading-[9px] tracking-[0.1em]')}>Sana</p>
                <p className={cx('num whitespace-nowrap text-[11px] font-semibold', rich ? 'leading-normal' : 'leading-[14px]')}>{issued}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── QR in an ornate frame + verification copy (side-by-side on all widths) ── */}
        <div className={cx('relative flex items-center', rich ? 'mt-5 gap-4' : 'mt-2.5 gap-2.5')}>
          <div
            className={cx('relative shrink-0 shadow-[0_14px_30px_-18px_rgba(11,71,68,0.65)]', rich ? 'rounded-[20px] p-[3px]' : 'rounded-[14px] p-[2px]')}
            style={{ background: `conic-gradient(from 135deg, ${TEAL}, ${TEAL_BRIGHT}, ${GOLD_LIGHT}, ${GOLD}, ${TEAL})` }}
          >
            <div className={cx('relative bg-white', rich ? 'rounded-[17px] p-2.5' : 'rounded-[12px] p-1.5')}>
              <span aria-hidden className={cx('pointer-events-none absolute left-1 top-1 border-l-2 border-t-2 border-[#C9A227]', rich ? 'h-4 w-4 rounded-tl-[7px]' : 'h-3 w-3 rounded-tl-[5px]')} />
              <span aria-hidden className={cx('pointer-events-none absolute right-1 top-1 border-r-2 border-t-2 border-[#C9A227]', rich ? 'h-4 w-4 rounded-tr-[7px]' : 'h-3 w-3 rounded-tr-[5px]')} />
              <span aria-hidden className={cx('pointer-events-none absolute bottom-1 left-1 border-b-2 border-l-2 border-[#0FA79C]', rich ? 'h-4 w-4 rounded-bl-[7px]' : 'h-3 w-3 rounded-bl-[5px]')} />
              <span aria-hidden className={cx('pointer-events-none absolute bottom-1 right-1 border-b-2 border-r-2 border-[#0FA79C]', rich ? 'h-4 w-4 rounded-br-[7px]' : 'h-3 w-3 rounded-br-[5px]')} />
              <QRCodeSVG
                value={certificate.verifyUrl}
                size={116}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0B1B3D"
                className={rich ? 'block h-[116px] w-[116px]' : 'block h-[76px] w-[76px]'}
              />
            </div>
          </div>

          <div className="min-w-0 flex-1 text-left">
            <p className={cx('font-bold uppercase text-[#0F766E]', rich ? 'text-[9.5px] leading-normal tracking-[0.18em]' : 'text-[8.5px] leading-[11px] tracking-[0.16em]')}>Jonli tekshiruv</p>
            <p className={cx('mt-1 text-[#4B5563]', rich ? 'text-[12.5px] leading-[19px]' : 'text-[10px] leading-[13px]')}>
              Telefon kamerangiz bilan QR kodni skanerlang — sertifikat Iqra bazasida darhol tasdiqlanadi.
            </p>
            <p className={cx('break-all text-[#8A6D2B]', rich ? 'mt-2 text-[9.5px] leading-[14px]' : 'mt-1.5 text-[8px] leading-[11px]')}>{certificate.verifyUrl}</p>
          </div>
        </div>

        {/* ── footer: exam paper line + animated gold verification seal ──────── */}
        <div className={cx('relative flex justify-between border-t border-[#E8D9B0]', rich ? 'mt-4 items-end gap-3 pt-3' : 'mt-2.5 items-center gap-2.5 pt-2')}>
          <div className="min-w-0 flex-1">
            <p className={cx('font-semibold', rich ? 'text-[10.5px] leading-[15px]' : 'text-[9.5px] leading-[12px]')} lang="ko">{certificate.title}</p>
            <p className={cx('mt-0.5 text-[#4F4B45]', rich ? 'text-[8.5px] leading-[13px]' : 'text-[7.5px] leading-[10px]')}>
              Iqra platformasida tasdiqlangan o‘quv sertifikati · Rasmiy imtihon: socinet.go.kr · topik.go.kr
            </p>
          </div>
          <div className="shrink-0 text-center">
            <VerificationSeal reduce={reduce} rich={rich} />
            <p className={cx('font-bold uppercase text-[#8A6D2B]', rich ? 'mt-1 text-[7.5px] leading-normal tracking-[0.14em]' : 'mt-0.5 text-[6.5px] leading-[8px] tracking-[0.12em]')}>
              Rasmiy tasdiq
            </p>
          </div>
        </div>

        {onPrint && (
          <button
            type="button"
            onClick={onPrint}
            className={cx('no-print tap relative inline-flex items-center gap-1.5 rounded-full bg-[#0B4744] font-semibold text-white', rich ? 'mt-4 px-3.5 py-2 text-[11.5px]' : 'mt-2.5 px-3 py-1.5 text-[11px]')}
            data-testid="cert-print"
          >
            <Printer size={12} /> Chop etish / PDF
          </button>
        )}
      </div>
    </motion.div>
  )
}
