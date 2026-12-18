import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Award, Check, Loader2, Lock, ChevronRight, Settings2 } from 'lucide-react'
import { Header, cx } from '../components/ui'
import { useApp } from '../lib/store'
import { combinedScore, forecast, skillPct, SKILLS } from '../lib/score'
import { shortDate } from '../lib/format'
import { CloudButton } from '../components/SyncPill'
import { ResultCard } from '../components/ResultCard'
import { CertificateCard } from '../components/CertificateCard'
import { printCertificate } from '../lib/print'
import { deleteCertificate, issueCertificate, listCertificates, type Certificate } from '../lib/v7'
import { useCloud } from '../lib/api'
import type { StepRoute } from '../lib/plans'

export function Natija({ open, onOpenSettings }: { open: (r: StepRoute) => void; onOpenSettings?: () => void }) {
  const s = useApp()
  const cloud = useCloud()
  const [certs, setCerts] = useState<Certificate[]>([])
  const [certBusy, setCertBusy] = useState(false)
  const [certMsg, setCertMsg] = useState('')
  const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)

  useEffect(() => {
    if (!signedIn) return
    void listCertificates().then(setCerts)
  }, [signedIn])

  const fc = forecast(s.responses)
  const last = s.exams[s.exams.length - 1]
  const c = combinedScore(s.exams, s.orals)
  const skills = SKILLS.map((sk) => ({
    ...sk,
    ...skillPct(sk.key, fc.theta, s.responses, s.speaks),
  }))
  const weakest = [...skills].sort((a, b) => a.value - b.value)[0]
  // A stable narrowed value for the certificate button (closures lose the JSX narrowing).
  const finalTotal = c.written && c.oral ? c.total : null

  const levels = [
    { n: 1, name: 'Boshlang‘ich', threshold: null as number | null },
    { n: 2, name: '초급 1', threshold: null },
    { n: 3, name: '초급 2', threshold: null },
    { n: 4, name: '중급 1', threshold: 61 },
    { n: 5, name: '한국사회이해', threshold: 81 },
  ]

  const routeFor: Record<string, StepRoute> = {
    soz: 'sozlar',
    grammatika: 'grammatika',
    oqish: 'oqish',
    gapirish: 'gapirish',
  }

  return (
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
      <Header
        title="Natija"
        sub={
          last
            ? `${s.exams.length}-sinov · ${shortDate(last.at)} · ${last.correct}/${last.total} to‘g‘ri`
            : `prognoz · ${fc.n} javob asosida`
        }
        right={
          <span className="flex items-center gap-1.5">
            <CloudButton />
            {onOpenSettings && (
              <button
                onClick={onOpenSettings}
                aria-label="Sozlamalar"
                data-testid="natija-settings"
                className="tap grid h-8 w-8 place-items-center rounded-full bg-inset text-ink2"
              >
                <Settings2 size={15} />
              </button>
            )}
          </span>
        }
      />

      {/* score + band */}
      <section className="mt-6">
        <p className="t-micro text-ink3">PROGNOZ · KUTILAYOTGAN BALL</p>
        <div className="mt-1 flex items-end justify-between">
          <div className="flex items-end gap-2">
            <span className="num text-[60px] font-extrabold leading-[60px] tracking-[-0.045em]">{fc.center}</span>
            <span className="t-secondary mb-2 text-ink3">/100</span>
          </div>
          <span className="chip-blue num mb-2">
            oraliq {fc.lo}–{fc.hi}
          </span>
        </div>

        <div className="relative mt-5 h-[46px]">
          <div className="absolute inset-x-0 top-[10px] h-[10px] rounded-full bg-track" />
          <motion.div
            className="absolute top-[10px] h-[10px] rounded-full bg-accent/30"
            initial={false}
            animate={{ left: `${fc.lo}%`, width: `${Math.max(3, fc.hi - fc.lo)}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
          />
          {[61, 81].map((t) => (
            <div key={t} className="absolute top-[2px]" style={{ left: `${t}%` }}>
              <div className="h-[16px] w-px bg-dot" />
              <span className="num absolute left-1/2 top-[30px] -translate-x-1/2 text-[10px] font-semibold text-ink3">
                {t}+
              </span>
            </div>
          ))}
          <motion.div
            className="absolute top-[3px] h-[24px] w-[24px] -translate-x-1/2 rounded-full border-[3px] border-ink bg-card"
            initial={false}
            animate={{ left: `${Math.min(96, Math.max(4, fc.center))}%` }}
            transition={{ type: 'spring', stiffness: 170, damping: 22 }}
          />
        </div>

        <div className="mt-6 flex items-center justify-between">
          <span className="num t-caption text-ink3">0</span>
          <span className="num t-caption text-ink3">100</span>
        </div>

        <p className="t-secondary mt-3 text-ink2">
          {fc.thin
            ? `${fc.n} javob asosida — oraliq keng, mashq qilgan sari torayadi.`
            : 'Oraliq — 80% ishonch darajasi.'}
        </p>
      </section>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
        <div className="min-w-0">
      {/* the 100-point paper: 75 written + 25 oral */}
      <section className="mt-7">
        <div className="flex items-baseline justify-between">
          <p className="t-micro text-ink3">SINOV · 100 BALL</p>
          <button onClick={() => open('sinov')} className="btn-ghost tap px-0">
            Sinovga →
          </button>
        </div>
        <div className="card mt-2.5 p-4">
          <div className="flex items-end justify-between">
            <div>
              <p className={cx('num text-[34px] font-extrabold leading-none tracking-[-0.03em]', c.total === null && 'text-ink3')}>
                {c.total !== null ? c.total : '—'}
              </p>
              <p className="t-caption mt-1 text-ink3">/ 100 · yozma + og‘zaki</p>
            </div>
            <span className={cx('num chip', c.total !== null ? 'chip-blue' : 'chip-grey')}>
              {c.total !== null ? `${Math.round(c.total)}%` : 'to‘liq emas'}
            </span>
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Yozma · 75</span>
              <span className={cx('num t-body font-semibold', c.written ? '' : 'text-ink3')}>
                {c.written ? `${c.written.score} / 75` : '— / 75'}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="t-secondary text-ink2">Og‘zaki · 25</span>
              <span className={cx('num t-body font-semibold', c.oral ? '' : 'text-ink3')}>
                {c.oral ? `${c.oral.total} / 25` : '— / 25'}
              </span>
            </div>
          </div>
          <div className="bar mt-3">
            <i style={{ width: `${c.total ?? 0}%` }} />
          </div>
          <p className="t-caption mt-3 text-ink3">
            {c.total !== null && c.written && c.oral
              ? `Oxirgi: yozma ${shortDate(c.written.at)} · og‘zaki ${shortDate(c.oral.at)} — ikki qism birga 100 ball.`
              : c.written
                ? 'Og‘zaki suhbat (25 ball) hali topshirilmagan — Sinov → Og‘zaki 25.'
                : 'Yozma (75) va og‘zaki (25) qismni topshiring.'}
          </p>
        </div>
      </section>

        </div>

        <div className="min-w-0">
      {/* shareable result card */}
      <section className="mt-7">
        <div className="flex items-baseline justify-between">
          <p className="t-micro text-ink3">NATIJA KARTASI</p>
          <span className="t-caption text-ink3">PNG · 1080×1350</span>
        </div>
        {finalTotal !== null && c.written && c.oral ? (
          <div className="mt-2.5">
            <ResultCard
              total={finalTotal}
              written={c.written.score}
              oral={c.oral.total}
              date={shortDate(Date.now())}
              level={finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2'}
            />
          </div>
        ) : (
          <div className="card mt-2.5 p-4">
            <p className="t-secondary font-semibold text-ink">Avval sinov topshiring</p>
            <p className="t-caption mt-1 text-ink2">
              Yozma (75) va og‘zaki (25) qism tugagach, 100 ballik natija kartasi shu yerda yasaladi.
            </p>
            <button onClick={() => open('sinov')} className="btn-quiet tap mt-3 w-full py-2.5 text-[13.5px]">
              Sinovga o‘tish
            </button>
          </div>
        )}
      </section>

      {/* certificates */}
      <section className="mt-7" data-testid="natija-certificates">
        <div className="flex items-baseline justify-between">
          <p className="t-micro text-ink3">SERTIFIKATLAR</p>
          <span className="t-caption text-ink3">QR bilan tekshiriladi</span>
        </div>

        {!signedIn ? (
          <div className="card mt-2.5 p-4">
            <p className="t-secondary text-ink2">
              Sertifikat hisobingizga bog‘lanadi — QR kod orqali istalgan brauzerda tekshiriladi.
              {cloud.status === 'guest' ? ' Mehmon rejimida sertifikat berilmaydi.' : ' Kirganingizdan keyin shu yerda chiqadi.'}
            </p>
          </div>
        ) : (
          <>
            {certs.length > 0 && (
              <div className="mt-2.5 space-y-3">
                {certs.map((cert) => (
                  <div key={cert.id} className="relative">
                    <CertificateCard certificate={cert} onPrint={printCertificate} />
                    <button
                      type="button"
                      onClick={() => {
                        void deleteCertificate(cert.id).then(() => setCerts((all) => all.filter((x) => x.id !== cert.id)))
                      }}
                      aria-label="Sertifikatni o‘chirish"
                      className="no-print tap absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full border border-[#E5D9BB] bg-white/95 text-[#8A6D2B] shadow-sm"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {finalTotal !== null ? (
              <button
                type="button"
                disabled={certBusy}
                onClick={() => {
                  setCertBusy(true)
                  setCertMsg('')
                  void issueCertificate({
                    examType: 'KIIP',
                    title: 'KIIP 100 ballik sinov · yozma + og‘zaki',
                    score: finalTotal,
                    maxScore: 100,
                    levelLabel: finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2',
                  })
                    .then((res) => setCerts((all) => [res.certificate, ...all]))
                    .catch((e) => setCertMsg(e instanceof Error ? e.message : 'Sertifikat berilmadi.'))
                    .finally(() => setCertBusy(false))
                }}
                className="btn-quiet tap mt-3 w-full"
                data-testid="issue-kiip-cert"
              >
                {certBusy ? <Loader2 size={15} className="animate-spin" /> : <Award size={16} className="text-accent" />}
                {finalTotal} ball uchun sertifikat olish
              </button>
            ) : (
              <p className="t-caption mt-2 text-ink3">
                Sertifikat yozma (75) va og‘zaki (25) qism tugagach beriladi. TOPIK mocklari ham o‘z
                sertifikatini beradi — Sinov → TOPIK.
              </p>
            )}
            {certMsg && <p className="t-caption mt-2 text-bad">{certMsg}</p>}
            {certs.length === 0 && !certMsg && finalTotal === null && (
              <p className="t-caption mt-1 text-ink3">Hozircha sertifikat yo‘q.</p>
            )}
          </>
        )}
      </section>

      {/* roadmap */}
      <section className="mt-7">
        <p className="t-micro text-ink3">YO‘L XARITASI</p>
        <div className="card mt-3 overflow-hidden">
          {levels.map((l, i) => {
            const reached = l.threshold !== null && fc.center >= l.threshold
            const isNow = l.n === 3
            const state = l.n <= 3 ? (isNow ? 'now' : 'done') : reached ? 'done' : l.n === 4 ? 'next' : 'locked'
            return (
              <div
                key={l.n}
                className={cx('row', i > 0 && 'border-t border-hairline', state === 'locked' && 'opacity-55')}
              >
                <span className={cx('num w-4 text-[13px] font-semibold', state === 'now' ? 'text-accent' : 'text-ink3')}>
                  {l.n}
                </span>
                <span
                  className={cx('flex-1', state === 'now' ? 't-headline font-bold' : 't-body', state === 'locked' && 'text-ink3')}
                  lang="ko"
                >
                  {l.name}
                </span>
                {state === 'done' && <Check size={17} className="text-good" strokeWidth={2.6} />}
                {state === 'now' && <span className="chip-blue">hozir</span>}
                {state === 'next' && <span className="num t-secondary text-ink2">{l.threshold}+</span>}
                {state === 'locked' && <Lock size={15} className="text-ink3" />}
              </div>
            )
          })}
        </div>
      </section>

      {/* skills */}
      <section className="mt-7">
        <p className="t-micro text-ink3">KO‘NIKMALAR</p>
        <div className="mt-4 space-y-3.5">
          {skills.map((sk) => (
            <div key={sk.key}>
              <div className="flex items-baseline justify-between">
                <span className="t-body">{sk.label}</span>
                <span className="num t-secondary font-semibold text-ink2">{sk.value}%</span>
              </div>
              <div className="bar mt-1.5">
                <motion.i
                  initial={false}
                  animate={{ width: `${sk.value}%` }}
                  transition={{ type: 'spring', stiffness: 110, damping: 22 }}
                  style={{ background: sk.value >= 60 ? '#1E6F73' : sk.value >= 45 ? '#C77700' : '#D93A3A' }}
                />
              </div>
              {sk.source === 'model' && <p className="t-caption mt-1 text-ink3">modeldan — hali javob kam</p>}
            </div>
          ))}
        </div>
      </section>

        </div>
      </div>

      <button onClick={() => open(routeFor[weakest.key])} className="btn-primary tap mt-7">
        Zaif joyni mashq qilish · {weakest.label}
      </button>

      <button onClick={() => open('xatolar')} className="mt-4 flex w-full items-center justify-between px-1 text-left">
        <span className="t-secondary text-ink2">
          PBT sanalari e’lon qilinishi bilan yangilanadi
          <span className="mt-0.5 block text-ink3">har kuni 10:30 da tekshiruv faol</span>
        </span>
        <ChevronRight size={16} className="text-ink3" />
      </button>
    </div>
  )
}
