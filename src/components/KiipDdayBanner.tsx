import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, CalendarClock, Check, Info, MapPin, Phone, Users, X } from 'lucide-react'
import { cx } from './ui'
import { pick } from '../lib/i18n'
import {
  BUSAN_INSTITUTIONS,
  KIIP_2027_ROUND1,
  KIIP_ELIGIBILITY,
  KIIP_STEPS,
  kiipDdayState,
} from '../data/kiip2027'

const DISMISS_KEY = 'iqra.kiip2027.round1.dismissed.v1'

const readDismissed = (): boolean => {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * 2027 KIIP Round 1 사전평가 — a clean, dismissible D-Day banner for Bugun (full) and Sinov
 * (compact), with a guide modal that carries the two-site steps and the «KIIP in Busan» card.
 *
 * Registration: 22 Dec 2026 09:00 – 26 Dec 2026 24:00 KST · kiiptest.org · 4,175 seats · 15 sites.
 */
export function KiipDdayBanner({ variant = 'full' }: { variant?: 'full' | 'compact' }) {
  const [now, setNow] = useState(() => Date.now())
  const [dismissed, setDismissed] = useState(readDismissed)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  const state = kiipDdayState(now, KIIP_2027_ROUND1)
  if (state.phase === 'closed' || dismissed) return null

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* private mode — still hides for this view */
    }
    setDismissed(true)
  }

  const upcoming = state.phase === 'upcoming'
  const tone = upcoming ? 'accent' : 'good'

  if (variant === 'compact') {
    return (
      <>
        <div
          data-testid="kiip-dday-banner"
          data-phase={state.phase}
          className="relative mt-4 flex items-center gap-2.5 rounded-[16px] border border-accentEdge bg-accentSoft/70 px-3.5 py-2.5"
        >
          <CalendarClock size={16} className="shrink-0 text-accent" />
          <button
            type="button"
            onClick={() => setOpen(true)}
            data-testid="kiip-dday-open"
            className="tap min-w-0 flex-1 text-left"
          >
            <span className="t-caption block font-semibold text-ink">
              2027 KIIP 1차 사전평가 · {upcoming ? pick(`Ro‘yxatdan o‘tish ${state.days} kundan keyin`, `Registration in ${state.days} day${state.days === 1 ? '' : 's'}`) : pick('Ro‘yxatdan o‘tish ochiq', 'Registration is open')}
            </span>
            <span className="t-caption block truncate text-ink2">
              {pick('22–26 dek', '22–26 Dec')} · kiiptest.org · {KIIP_2027_ROUND1.seats.toLocaleString(pick('uz-UZ', 'en-US'))} {pick('o‘rin', 'seats')}
            </span>
          </button>
          <span className={cx('num chip shrink-0 px-2 py-0.5 text-[10.5px]', upcoming ? 'chip-blue' : 'chip-good')}>{state.badge}</span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={pick('KIIP in Busan', 'KIIP in Busan')}
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-accent"
          >
            <MapPin size={14} />
          </button>
        </div>
        <DdayModal open={open} onClose={() => setOpen(false)} state={state} />
      </>
    )
  }

  return (
    <>
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 170, damping: 24 }}
        data-testid="kiip-dday-banner"
        data-phase={state.phase}
        className="relative mt-4 overflow-hidden rounded-card border border-accentEdge bg-accentSoft/70 shadow-[0_10px_28px_-18px_rgba(30,111,115,.7)]"
      >
        <div className="relative flex items-start gap-3 p-4">
          <span
            className={cx(
              'grid h-10 w-10 shrink-0 place-items-center rounded-[13px] text-white',
              tone === 'accent' ? 'bg-accent' : 'bg-good',
            )}
          >
            <CalendarClock size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-micro flex flex-wrap items-center gap-1.5 text-accent">
              <span>2027 KIIP 1차 사전평가</span>
              <span className={cx('num chip px-1.5 py-0 text-[10px]', upcoming ? 'bg-accent text-white' : 'bg-good text-white')}>
                {state.badge}
              </span>
            </p>
            <p className="t-headline mt-1 leading-[22px]">
              {upcoming
                ? pick('Ro‘yxatdan o‘tish 22-dekabr 09:00 (KST) da ochiladi', 'Registration opens 22 Dec, 09:00 KST')
                : pick('Ro‘yxatdan o‘tish HAZIR OCHIQ — joylar birinchi kelganga', 'Registration is OPEN — seats are first-come')}
            </p>
            <p className="t-secondary mt-1 text-ink2">
              {pick('22-dek 09:00 – 26-dek 24:00', '22 Dec 09:00 – 26 Dec 24:00')} · kiiptest.org ·{' '}
              <span className="num font-semibold text-ink">{KIIP_2027_ROUND1.seats.toLocaleString(pick('uz-UZ', 'en-US'))}</span>{' '}
              {pick('o‘rin / 15 markaz', 'seats / 15 sites')} · ₩{KIIP_2027_ROUND1.feeKrw.toLocaleString(pick('uz-UZ', 'en-US'))}
            </p>
            <p className="t-caption mt-1 text-ink3">
              {pick('Oldin: socinet.go.kr → 회원상세정보확인 → 단계배정', 'Before: socinet.go.kr → 회원상세정보확인 → 단계배정')}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setOpen(true)}
                data-testid="kiip-dday-open"
                className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-accent px-3.5 text-[12.5px] font-semibold text-white"
              >
                {pick('Qadamlar va KIIP in Busan', 'Steps & KIIP in Busan')}
              </button>
              <span className="chip-grey min-h-[36px] gap-1 px-3 text-[12px]">
                <Users size={12} className="text-accent" />
                {pick(`Test: ${KIIP_2027_ROUND1.testDate}`, `Test: ${KIIP_2027_ROUND1.testDate}`)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label={pick('Bannerni yopish', 'Dismiss banner')}
            data-testid="kiip-dday-dismiss"
            className="tap -mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink3 active:bg-card"
          >
            <X size={16} />
          </button>
        </div>
      </motion.section>
      <DdayModal open={open} onClose={() => setOpen(false)} state={state} />
    </>
  )
}

function DdayModal({
  open,
  onClose,
  state,
}: {
  open: boolean
  onClose: () => void
  state: ReturnType<typeof kiipDdayState>
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={pick('KIIP 2027 ro‘yxatdan o‘tish qo‘llanmasi', 'KIIP 2027 registration guide')}
          data-testid="kiip-dday-modal"
        >
          <motion.button
            aria-label={pick('Yopish', 'Close')}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ y: 36, opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 28, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="relative max-h-[88dvh] w-full max-w-[600px] overflow-y-auto overscroll-contain rounded-t-[26px] border border-hairline bg-canvas px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 shadow-lift sm:rounded-[26px] sm:pb-6"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-accent text-white">
                <CalendarClock size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-micro text-accent">2027 KIIP · 1차 사전평가</p>
                <h2 className="t-title mt-0.5">
                  {pick('22–26 dekabr · kiiptest.org', '22–26 December · kiiptest.org')}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={pick('Yopish', 'Close')}
                data-testid="kiip-dday-modal-close"
                className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink3 active:bg-inset"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                [state.badge, pick('holat', 'status')],
                [`${KIIP_2027_ROUND1.seats.toLocaleString(pick('uz-UZ', 'en-US'))}`, pick('o‘rin', 'seats')],
                [`₩${KIIP_2027_ROUND1.feeKrw.toLocaleString(pick('uz-UZ', 'en-US'))}`, pick('to‘lov', 'fee')],
              ].map(([n, l]) => (
                <div key={l} className="rounded-[13px] bg-card px-2 py-2.5">
                  <div className="num text-[15px] font-extrabold leading-none">{n}</div>
                  <div className="t-caption mt-1 text-ink3">{l}</div>
                </div>
              ))}
            </div>

            <section className="mt-5">
              <p className="t-micro text-ink3">{pick('QADAMMA-QADAM', 'STEP BY STEP')}</p>
              <ol className="mt-2 space-y-2">
                {KIIP_STEPS.map((st, i) => (
                  <li key={i} className="flex items-start gap-2.5 rounded-[16px] border border-hairline bg-card p-3">
                    <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accentSoft text-[11px] font-bold text-accent">
                      {i + 1}
                    </span>
                    <span className="t-secondary min-w-0 flex-1 text-ink2">{pick(st.uz, st.en)}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={KIIP_2027_ROUND1.siteUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="tap chip-blue min-h-[36px] gap-1 px-3 text-[12px]"
                >
                  kiiptest.org <ArrowUpRight size={12} />
                </a>
                <a
                  href="https://www.socinet.go.kr"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="tap chip-grey min-h-[36px] gap-1 px-3 text-[12px]"
                >
                  socinet.go.kr <ArrowUpRight size={12} />
                </a>
              </div>
            </section>

            <section className="mt-5 rounded-[22px] border border-accentEdge bg-accentSoft/50 p-4" data-testid="busan-guide">
              <div className="flex items-center gap-2">
                <MapPin size={16} className="text-accent" />
                <h3 className="t-headline">KIIP in Busan</h3>
                <span className="chip-grey ml-auto px-2 py-0.5 text-[10px]">Nam-gu · Busan 1</span>
              </div>
              <ul className="mt-2.5 space-y-1.5">
                {KIIP_ELIGIBILITY[pick('uz', 'en') as 'uz' | 'en'].map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={13} className="mt-1 shrink-0 text-accent" />
                    <span className="t-secondary text-ink2">{line}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-2">
                {BUSAN_INSTITUTIONS.map((ins) => (
                  <div key={ins.name} className="flex items-center gap-2.5 rounded-[13px] bg-card px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="t-secondary truncate font-semibold text-ink">
                        {ins.name} <span className="t-caption font-normal text-ink3" lang="ko">{ins.name_ko}</span>
                      </p>
                      <p className="t-caption truncate text-ink3">{pick(ins.note_uz, ins.note_en)}</p>
                    </div>
                    <a
                      href={`tel:${ins.phone}`}
                      className="tap num chip-grey shrink-0 gap-1 px-2.5 py-1 text-[11px] text-ink"
                    >
                      <Phone size={11} className="text-accent" /> {ins.phone}
                    </a>
                  </div>
                ))}
              </div>
              <p className="t-caption mt-2.5 flex items-start gap-1.5 text-ink3">
                <Info size={12} className="mt-[2px] shrink-0" />
                {pick(
                  'Manbalar: 2027 KIIP test jadvali (kiiptest.org) va 2025–2027 qabul qiluvchi tashkilotlar ro‘yxati (Adliya vazirligi). Telefon raqamlarini qo‘ng‘iroqdan oldin tekshiring.',
                  'Sources: the 2027 KIIP test schedule (kiiptest.org) and the 2025–2027 operating-institution list (Ministry of Justice). Confirm phone numbers before calling.',
                )}
              </p>
            </section>

            <button type="button" onClick={onClose} className="btn-primary tap mt-5 h-12 min-h-0">
              {pick('Tushundim', 'Got it')}
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
