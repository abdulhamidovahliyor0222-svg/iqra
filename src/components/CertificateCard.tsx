import { QRCodeSVG } from 'qrcode.react'
import { BadgeCheck, Printer } from 'lucide-react'
import type { Certificate } from '../lib/v7'
import { cx } from './ui'

/**
 * A printable certificate card. The QR carries the exact public verification URL
 * (`…/?cert=<id>`), so a phone camera opens the same facts this card shows.
 */
export function CertificateCard({
  certificate,
  onPrint,
  className,
}: {
  certificate: Certificate
  onPrint?: () => void
  className?: string
}) {
  const date = new Date(certificate.issuedAt)
  const issued = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const pct = Math.round((certificate.score / Math.max(1, certificate.maxScore)) * 1000) / 10

  return (
    <div
      className={cx('cert-card relative overflow-hidden rounded-[18px] border border-[#D9C48A] bg-white p-5 text-[#1A1A1A] shadow-sm', className)}
      data-testid="certificate-card"
      data-cert-id={certificate.id}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.05]" aria-hidden>
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border-[10px] border-[#B08D3F]" />
        <div className="absolute -bottom-12 -left-8 h-44 w-44 rounded-full border-[10px] border-[#B08D3F]" />
      </div>

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <img
            src="/iqra-logo.png"
            alt=""
            aria-hidden
            className="mt-0.5 h-11 w-11 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#8A6D2B]">IQRA RASMIY SERTIFIKATI</p>
            <h2 className="mt-1 text-[20px] font-extrabold leading-[24px] tracking-[-0.02em]">Tasdiqlangan sertifikat</h2>
            <p className="text-[10.5px] text-[#6B6B6B]">Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi</p>
          </div>
        </div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F3EBD8] text-[#8A6D2B]">
          <BadgeCheck size={20} />
        </span>
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#8A6D2B]">OLUVCHI</p>
          <p className="mt-0.5 truncate text-[22px] font-extrabold leading-[26px]" lang="ko">
            {certificate.recipientName}
          </p>
          {certificate.recipientHandle && (
            <p className="text-[12px] font-semibold text-[#6B6B6B]">{certificate.recipientHandle}</p>
          )}

          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
            <div>
              <p className="text-[8.5px] uppercase tracking-[0.12em] text-[#8A6D2B]">IMTIHON</p>
              <p className="font-semibold" lang="ko">{certificate.examType}</p>
            </div>
            <div>
              <p className="text-[8.5px] uppercase tracking-[0.12em] text-[#8A6D2B]">NATIJA</p>
              <p className="num font-semibold">
                {certificate.score} / {certificate.maxScore} · {pct}%
              </p>
            </div>
            <div>
              <p className="text-[8.5px] uppercase tracking-[0.12em] text-[#8A6D2B]">DARAJA</p>
              <p className="font-semibold" lang="ko">{certificate.levelLabel || '—'}</p>
            </div>
            <div>
              <p className="text-[8.5px] uppercase tracking-[0.12em] text-[#8A6D2B]">SANA</p>
              <p className="num font-semibold">{issued}</p>
            </div>
          </div>
        </div>

        <div className="shrink-0 text-center">
          <div className="rounded-[10px] border border-[#E5D9BB] bg-white p-1.5">
            <QRCodeSVG value={certificate.verifyUrl} size={92} level="M" bgColor="#FFFFFF" fgColor="#1A1A1A" />
          </div>
          <p className="mt-1 text-[7.5px] leading-[10px] text-[#6B6B6B]">Tekshirish uchun<br />skaner qiling</p>
        </div>
      </div>

      <div className="relative mt-4 border-t border-[#EFE6CE] pt-2">
        <p className="text-[9px] font-medium" lang="ko">{certificate.title}</p>
        <p className="mt-0.5 break-all text-[8px] text-[#8A6D2B]">{certificate.verifyUrl}</p>
        <p className="mt-0.5 text-[8px] text-[#6B6B6B]">
          Iqra platformasida tasdiqlangan o‘quv sertifikati · Rasmiy imtihon: socinet.go.kr · topik.go.kr
        </p>
      </div>

      {onPrint && (
        <button
          type="button"
          onClick={onPrint}
          className="no-print tap mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] px-3 py-1.5 text-[11px] font-semibold text-white"
          data-testid="cert-print"
        >
          <Printer size={12} /> Chop etish / PDF
        </button>
      )}
    </div>
  )
}
