import { useEffect, useState } from 'react'
import { ArrowRight, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { CertificateCard } from '../components/CertificateCard'
import { verifyCertificate, type Certificate } from '../lib/v7'
import { printCertificate } from '../lib/print'
import { KiipLogo } from '../components/KiipLogo'

/**
 * The page a scanned QR code opens: no account, no sign-in. It reads GET /api/certificates/:id and
 * shows exactly what the worker holds — or says plainly that there is no such certificate.
 */
export function CertificateVerify({ id, onEnter }: { id: string; onEnter: () => void }) {
  const [cert, setCert] = useState<Certificate | null>(null)
  const [issuer, setIssuer] = useState('')
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    verifyCertificate(id)
      .then((res) => {
        if (!alive) return
        setCert(res.certificate)
        setIssuer(res.issuer)
        setState('ok')
      })
      .catch((e) => {
        if (!alive) return
        const code = (e as { code?: string }).code
        setState(code === 'certificate_not_found' ? 'missing' : 'error')
        setMessage(e instanceof Error ? e.message : 'Tekshirib bo‘lmadi.')
      })
    return () => {
      alive = false
    }
  }, [id])

  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto bg-canvas px-5 py-8" data-testid="cert-verify-page">
      <div className="mx-auto w-full max-w-[520px]">
        <div className="flex items-center gap-2.5">
          <KiipLogo size={30} />
          <div>
            <p className="text-[15px] font-extrabold leading-[18px]">Iqra</p>
            <p className="t-caption text-ink3">Koreys tili · KIIP &amp; TOPIK · Sertifikat tekshiruvi</p>
          </div>
        </div>

        {state === 'loading' && (
          <div className="mt-10 flex items-center justify-center gap-2 text-ink3">
            <Loader2 size={17} className="animate-spin" />
            <span className="t-secondary">Tekshirilmoqda…</span>
          </div>
        )}

        {state === 'ok' && cert && (
          <>
            <div className="mt-6 flex items-center gap-2 rounded-[14px] bg-goodSoft px-3.5 py-3">
              <ShieldCheck size={18} className="shrink-0 text-good" />
              <div className="min-w-0">
                <p className="t-secondary font-bold text-good">Tasdiqlangan sertifikat ✓</p>
                <p className="t-caption text-good/90">Bu sertifikat ilova bazasida mavjud.</p>
              </div>
            </div>

            <div className="mt-4">
              <CertificateCard certificate={cert} onPrint={printCertificate} />
            </div>

            <div className="card mt-4 p-3.5">
              <p className="t-micro text-ink3">TEKSHIRUV MA’LUMOTI</p>
              <dl className="mt-2 space-y-1.5">
                {[
                  ['Sertifikat ID', cert.id],
                  ['Oluvchi', `${cert.recipientName} ${cert.recipientHandle}`.trim()],
                  ['Imtihon', cert.examType],
                  ['Natija', `${cert.score} / ${cert.maxScore}`],
                  ['Daraja', cert.levelLabel || '—'],
                  ['Beruvchi', issuer || 'Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi'],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-3">
                    <dt className="t-caption w-24 shrink-0 text-ink3">{k}</dt>
                    <dd className="t-caption min-w-0 break-all font-medium text-ink" lang="ko">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <p className="t-caption mt-4 text-ink3">
              Bu — Iqra platformasida tasdiqlangan o‘quv sertifikati. Rasmiy KIIP yoki TOPIK hujjati emas;
              rasmiy natijalar socinet.go.kr va topik.go.kr da beriladi.
            </p>
          </>
        )}

        {state === 'missing' && (
          <div className="card mt-8 p-5 text-center" data-testid="cert-missing">
            <ShieldAlert size={26} className="mx-auto text-bad" />
            <p className="t-headline mt-2">Bunday sertifikat topilmadi</p>
            <p className="t-secondary mt-1 text-ink2">
              Havola xato bo‘lishi yoki sertifikat o‘chirilgan bo‘lishi mumkin. QR kodni qaytadan skanerlab ko‘ring.
            </p>
          </div>
        )}

        {state === 'error' && (
          <div className="card mt-8 p-5 text-center">
            <ShieldAlert size={26} className="mx-auto text-warn" />
            <p className="t-headline mt-2">Tekshirib bo‘lmadi</p>
            <p className="t-secondary mt-1 text-ink2">{message || 'Internetni tekshirib, qaytadan urinib ko‘ring.'}</p>
          </div>
        )}

        <button onClick={onEnter} className="btn-primary tap mt-6 h-12 text-[15px]">
          Ilovaga kirish <ArrowRight size={17} />
        </button>
      </div>
    </div>
  )
}
