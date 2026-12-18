import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { BadgeCheck, Printer, ShieldCheck } from 'lucide-react'
import type { Certificate } from '../lib/v7'
import { cx } from './ui'

/**
 * The Iqra Rasmiy Sertifikati — a tall, ceremonial award card with an Uzbek *girih* mosaic frame:
 *
 *   · a woven band of gold eight-point stars on deep teal around all four edges, with a four-corner
 *     girih rosette plate over each junction;
 *   · a parchment-and-turquoise recipient panel with a prominent score medallion and level badge;
 *   · a large QR code (132 px) inside an ornate gold → turquoise frame with corner brackets;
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
function GirihCorner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 48"
      className={cx('pointer-events-none absolute h-[28px] w-[28px] drop-shadow-[0_1px_1px_rgba(120,90,20,0.25)] sm:h-[34px] sm:w-[34px]', className)}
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
function VerificationSeal({ size = 54, reduce }: { size?: number; reduce: boolean }) {
  return (
    <div className="relative mx-auto grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden data-testid="cert-seal">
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
        className="relative grid place-items-center rounded-full text-[#F7E3A1]"
        style={{
          width: size * 0.56,
          height: size * 0.56,
          background: 'radial-gradient(circle at 40% 30%, #145C57, #0B4744 70%)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.28), inset 0 1px 1px rgba(255,255,255,0.25)',
        }}
      >
        <BadgeCheck size={Math.round(size * 0.34)} strokeWidth={2.4} />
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

  return (
    <motion.div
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
      <GirihCorner className="left-0 top-0" />
      <GirihCorner className="right-0 top-0" />
      <GirihCorner className="bottom-0 left-0" />
      <GirihCorner className="bottom-0 right-0" />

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

      <div className="relative min-w-0 px-4 pb-5 pt-5 sm:px-9 sm:pb-8 sm:pt-8">
        {/* ── header ─────────────────────────────────────────────────────────── */}
        <div className="flex items-start gap-2.5 sm:gap-3">
          <img
            src="/iqra-logo.png"
            alt=""
            aria-hidden
            className="mt-0.5 h-11 w-11 shrink-0 object-contain sm:h-14 sm:w-14"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[8.5px] font-extrabold uppercase tracking-[0.2em] text-[#8A6D2B] sm:text-[9.5px]">
              Iqra rasmiy sertifikati
            </p>
            <h2 className="mt-1 text-[21px] font-extrabold leading-[25px] tracking-[-0.02em] sm:text-[26px] sm:leading-[31px]">
              Tasdiqlangan sertifikat
            </h2>
            <p className="mt-1 text-[10.5px] leading-[15px] text-[#6B6B6B] sm:text-[11.5px]">
              Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi
            </p>
          </div>
        </div>

        {/* ── recipient panel ────────────────────────────────────────────────── */}
        <div className="relative mt-3 w-full min-w-0 overflow-hidden rounded-[20px] border border-[#D9C48A] bg-gradient-to-br from-[#FFFCF3] via-white to-[#F1FBF7] p-3 sm:mt-5 sm:p-5">
          <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full border-[10px] border-[#0FA79C]/10" />
          <div aria-hidden className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full border-[10px] border-[#C9A227]/10" />

          <div className="relative flex flex-wrap items-start justify-between gap-2">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#8A6D2B] sm:text-[9.5px]">Oluvchi</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F7F3] px-2 py-0.5 text-[9px] font-bold text-[#0B6B63]">
              <ShieldCheck size={11} /> Tasdiqlangan
            </span>
          </div>
          <p className="relative mt-1 break-words text-[25px] font-extrabold leading-[30px] tracking-[-0.02em] sm:text-[30px] sm:leading-[36px]" lang="ko">
            {certificate.recipientName}
          </p>
          {certificate.recipientHandle && (
            <p className="relative text-[12.5px] font-semibold text-[#0F766E]">{certificate.recipientHandle}</p>
          )}

          <div className="relative mt-4 flex flex-wrap items-center gap-3">
            {/* prominent score medallion + percentage + level badge */}
            <div className="flex max-w-full min-w-0 items-center gap-3 rounded-[16px] border border-[#C9A227]/55 bg-white/90 px-3 py-2.5 shadow-[0_10px_22px_-14px_rgba(138,109,43,0.7)]">
              <div
                className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-full text-white"
                style={{
                  background: 'conic-gradient(from 210deg, #0B4744 0deg, #0FA79C 140deg, #0B4744 360deg)',
                  boxShadow: 'inset 0 0 0 2.5px rgba(232,197,107,0.9), 0 6px 14px -8px rgba(11,71,68,0.6)',
                }}
              >
                <span className="text-center leading-none">
                  <span className="num block text-[18px] font-extrabold leading-[20px]">{certificate.score}</span>
                  <span className="num block text-[8.5px] font-bold leading-[11px] text-[#F7E3A1]">
                    / {certificate.maxScore}
                  </span>
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#8A6D2B]">Natija</p>
                <p className="num text-[20px] font-extrabold leading-[23px]">{pct}%</p>
                {certificate.levelLabel && (
                  <span className="mt-0.5 inline-flex max-w-full items-center rounded-full bg-[#0B4744] px-2 py-0.5 text-[10px] font-bold leading-[14px] text-[#F7E3A1]" lang="ko">
                    <span className="truncate">{certificate.levelLabel}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid min-w-0 basis-full grid-cols-2 gap-x-3 gap-y-2 text-[11px] sm:flex-1 sm:basis-0">
              <div className="min-w-0">
                <p className="text-[8.5px] uppercase tracking-[0.12em] text-[#8A6D2B]">Imtihon</p>
                <p className="break-words font-semibold" lang="ko">{certificate.examType}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[8.5px] uppercase tracking-[0.12em] text-[#8A6D2B]">Sana</p>
                <p className="num font-semibold">{issued}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── large QR in an ornate frame + verification copy ────────────────── */}
        <div className="relative mt-4 flex flex-col items-center gap-3 sm:mt-5 sm:flex-row sm:items-center sm:gap-4">
          <div
            className="relative shrink-0 rounded-[20px] p-[3px] shadow-[0_14px_30px_-18px_rgba(11,71,68,0.65)]"
            style={{ background: `conic-gradient(from 135deg, ${TEAL}, ${TEAL_BRIGHT}, ${GOLD_LIGHT}, ${GOLD}, ${TEAL})` }}
          >
            <div className="relative rounded-[17px] bg-white p-2.5">
              <span aria-hidden className="pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-tl-[7px] border-l-2 border-t-2 border-[#C9A227]" />
              <span aria-hidden className="pointer-events-none absolute right-1 top-1 h-4 w-4 rounded-tr-[7px] border-r-2 border-t-2 border-[#C9A227]" />
              <span aria-hidden className="pointer-events-none absolute bottom-1 left-1 h-4 w-4 rounded-bl-[7px] border-b-2 border-l-2 border-[#0FA79C]" />
              <span aria-hidden className="pointer-events-none absolute bottom-1 right-1 h-4 w-4 rounded-br-[7px] border-b-2 border-r-2 border-[#0FA79C]" />
              <QRCodeSVG
                value={certificate.verifyUrl}
                size={132}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0B1B3D"
              />
            </div>
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#0F766E]">Jonli tekshiruv</p>
            <p className="mt-1 text-[12px] leading-[18px] text-[#4B5563] sm:text-[12.5px] sm:leading-[19px]">
              Telefon kamerangiz bilan QR kodni skanerlang — sertifikat Iqra bazasida darhol tasdiqlanadi.
            </p>
            <p className="mt-2 break-all text-[9px] leading-[14px] text-[#8A6D2B] sm:text-[9.5px]">{certificate.verifyUrl}</p>
          </div>
        </div>

        {/* ── footer: exam paper line + animated gold verification seal ──────── */}
        <div className="relative mt-4 flex items-end justify-between gap-3 border-t border-[#E8D9B0] pt-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold leading-[15px] sm:text-[10.5px]" lang="ko">{certificate.title}</p>
            <p className="mt-0.5 text-[8px] leading-[12px] text-[#6B6B6B] sm:text-[8.5px] sm:leading-[13px]">
              Iqra platformasida tasdiqlangan o‘quv sertifikati · Rasmiy imtihon: socinet.go.kr · topik.go.kr
            </p>
          </div>
          <div className="shrink-0 text-center">
            <VerificationSeal size={52} reduce={reduce} />
            <p className="mt-1 text-[7px] font-bold uppercase tracking-[0.14em] text-[#8A6D2B] sm:text-[7.5px]">
              Rasmiy tasdiq
            </p>
          </div>
        </div>

        {onPrint && (
          <button
            type="button"
            onClick={onPrint}
            className="no-print tap relative mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0B4744] px-3.5 py-2 text-[11.5px] font-semibold text-white"
            data-testid="cert-print"
          >
            <Printer size={12} /> Chop etish / PDF
          </button>
        )}
      </div>
    </motion.div>
  )
}
