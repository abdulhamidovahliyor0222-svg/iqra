import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, ChevronDown, ExternalLink, Loader2, RefreshCw, Send, X } from 'lucide-react'
import {
  authMessage,
  CloudError,
  telegramLoginInit,
  telegramLoginPoll,
  telegramSignIn,
  type TelegramLoginStart,
  type TelegramUser,
} from '../lib/api'
import { pick, useUiLang } from '../lib/i18n'
import { cx } from './ui'

/**
 * v12.1 — 1-tap native Telegram app sign-in for @iqra_uz_bot.
 *
 * Telegram's web OAuth asks for a phone number in the browser even when Telegram Desktop / iOS is
 * already installed, so this sheet skips the browser login altogether:
 *
 *   1. it asks the Worker for a one-time `login_<code>` and its deep link
 *      (https://t.me/iqra_uz_bot?start=login_<code>), which opens Telegram Desktop / iOS natively;
 *   2. the learner taps «Start» in Telegram — no phone number, no code to copy;
 *   3. the sheet polls /api/auth/telegram-poll every 1.5 s and the moment the webhook has completed
 *      the session the browser is signed in and the app moves on by itself.
 *
 * The official Telegram Login Widget (Telegram Web) stays inside the sheet as a fallback.
 */
type Phase = 'loading' | 'ready' | 'done' | 'expired' | 'error'

export function TelegramLoginSheet({
  open,
  onClose,
  onDone,
}: {
  open: boolean
  onClose: () => void
  onDone?: () => void
}) {
  useUiLang()
  const [phase, setPhase] = useState<Phase>('loading')
  const [start, setStart] = useState<TelegramLoginStart | null>(null)
  const [error, setError] = useState('')
  const [webOpen, setWebOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const tgBox = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const begun = useRef(0)
  const settled = useRef(false)

  const begin = useCallback(async () => {
    const ticket = ++begun.current
    settled.current = false
    setPhase('loading')
    setError('')
    setStart(null)
    setOpened(false)
    try {
      const s = await telegramLoginInit()
      if (ticket !== begun.current) return
      setStart(s)
      setPhase('ready')
    } catch (e) {
      if (ticket !== begun.current) return
      const code = e instanceof CloudError ? e.code : ''
      setError(
        code === 'telegram_not_configured'
          ? pick(
              'Telegram ilovasi orqali kirish hozir sozlanmagan — pastdagi Telegram Web yoki boshqa usulni tanlang.',
              'Telegram app sign-in is not configured right now — use Telegram Web below or another method.',
            )
          : authMessage(e),
      )
      setPhase('error')
    }
  }, [])

  // Open → fresh code; close → stop everything.
  useEffect(() => {
    if (!open) return
    setWebOpen(false)
    closeRef.current?.focus()
    void begin()
    return () => {
      begun.current++
    }
  }, [open, begin])

  // Poll every 1.5 s until the deep link is completed in Telegram (or the code expires).
  useEffect(() => {
    if (!open || phase !== 'ready' || !start) return
    let alive = true
    const tick = async () => {
      if (!alive || settled.current) return
      try {
        const res = await telegramLoginPoll(start.code)
        if (!alive || settled.current) return
        if (res === 'done') {
          settled.current = true
          setPhase('done')
          onDone?.()
        } else if (res === 'expired') {
          settled.current = true
          setPhase('expired')
        }
      } catch {
        /* a single missed poll means nothing — the next tick asks again */
      }
    }
    const id = window.setInterval(() => void tick(), 1500)
    void tick()
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [open, phase, start, onDone])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Telegram Web fallback: the official Login Widget calls this global with the signed payload.
  const handleWidget = useCallback(
    (user: TelegramUser) => {
      void (async () => {
        setError('')
        try {
          await telegramSignIn(user)
          onDone?.()
        } catch (e) {
          setError(authMessage(e))
        }
      })()
    },
    [onDone],
  )

  useEffect(() => {
    const w = window as unknown as { iqraTelegramAuth?: (u: TelegramUser) => void }
    w.iqraTelegramAuth = handleWidget
    return () => {
      delete w.iqraTelegramAuth
    }
  }, [handleWidget])

  useEffect(() => {
    if (!open || !webOpen || !tgBox.current) return
    const box = tgBox.current
    box.replaceChildren()
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://telegram.org/js/telegram-widget.js?22'
    s.setAttribute('data-telegram-login', start?.botUsername || 'iqra_uz_bot')
    s.setAttribute('data-size', 'large')
    s.setAttribute('data-radius', '14')
    s.setAttribute('data-request-access', 'write')
    s.setAttribute('data-onauth', 'iqraTelegramAuth(user)')
    box.appendChild(s)
    return () => {
      box.replaceChildren()
    }
  }, [open, webOpen, start?.botUsername])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[95] flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-6"
          onClick={onClose}
          data-testid="tg-login-backdrop"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tg-login-title"
            data-testid="tg-login-sheet"
            initial={{ opacity: 0, y: 32, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] overflow-hidden rounded-t-[26px] border border-hairline bg-card shadow-lift sm:rounded-[26px]"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="px-5 pb-5 pt-4">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline sm:hidden" aria-hidden />
              <div className="flex items-center gap-3">
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] text-white"
                  style={{ background: '#229ED9' }}
                >
                  <Send size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-micro text-ink3">{pick('TELEGRAM BILAN KIRISH', 'SIGN IN WITH TELEGRAM')}</p>
                  <h2 id="tg-login-title" className="t-title leading-tight">
                    {pick('1 bosishda kiring', 'One tap to sign in')}
                  </h2>
                </div>
                <button
                  type="button"
                  ref={closeRef}
                  onClick={onClose}
                  aria-label={pick('Yopish', 'Close')}
                  data-testid="tg-login-close"
                  className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset text-ink2"
                >
                  <X size={17} />
                </button>
              </div>

              {phase === 'loading' && (
                <div className="mt-5 flex flex-col items-center gap-2.5 py-5 text-center" data-testid="tg-login-loading">
                  <Loader2 size={22} className="animate-spin text-accent" />
                  <p className="t-secondary text-ink2">{pick('Havola tayyorlanmoqda…', 'Preparing your link…')}</p>
                </div>
              )}

              {phase === 'error' && (
                <div className="mt-5 space-y-3" data-testid="tg-login-error">
                  <p className="t-secondary rounded-[14px] bg-badSoft px-3.5 py-3 text-bad">{error}</p>
                  <button
                    type="button"
                    onClick={() => void begin()}
                    data-testid="tg-login-retry"
                    className="tap btn-primary min-h-[48px] text-[15px]"
                  >
                    <RefreshCw size={15} /> {pick('Qayta urinish', 'Try again')}
                  </button>
                </div>
              )}

              {phase === 'expired' && (
                <div className="mt-5 space-y-3" data-testid="tg-login-expired">
                  <p className="t-secondary rounded-[14px] bg-inset px-3.5 py-3 text-ink2">
                    {pick(
                      'Havola eskirgan — yangisini oling va Telegramda yana «Start» ni bosing.',
                      'The link expired — get a fresh one and tap «Start» in Telegram again.',
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => void begin()}
                    data-testid="tg-login-retry"
                    className="tap btn-primary min-h-[48px] text-[15px]"
                  >
                    <RefreshCw size={15} /> {pick('Yangi havola olish', 'Get a new link')}
                  </button>
                </div>
              )}

              {phase === 'done' && (
                <div className="mt-5 flex flex-col items-center gap-2 py-5 text-center" data-testid="tg-login-done">
                  <CheckCircle2 size={34} className="text-good" />
                  <p className="t-headline">{pick('Kirdingiz!', 'You’re in!')}</p>
                  <p className="t-caption text-ink2">
                    {pick('Ilovaga o‘tilmoqda…', 'Opening the app…')}
                  </p>
                </div>
              )}

              {phase === 'ready' && start && (
                <div className="mt-4 space-y-3" data-testid="tg-login-ready">
                  <a
                    href={start.deepLink}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={() => setOpened(true)}
                    data-testid="tg-login-open-app"
                    className="tap flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[16px] px-4 text-[15px] font-bold text-white"
                    style={{
                      background: '#229ED9',
                      boxShadow: '0 14px 28px -14px rgba(34,158,217,.9)',
                    }}
                  >
                    <Send size={17} className="shrink-0" />
                    <span className="min-w-0 truncate">
                      {pick('Telegram ilovasida ochish (1 bosish)', 'Open in the Telegram app (1 tap)')}
                    </span>
                    <ExternalLink size={14} className="shrink-0 opacity-80" />
                  </a>

                  <p className="t-secondary text-ink2">
                    {pick(
                      'Telegram ochiladi — «Start» tugmasini bosing. Shu oyna o‘zi kirib oladi.',
                      'Telegram opens — tap «Start». This window signs in by itself.',
                    )}
                  </p>

                  <div
                    className="flex items-center gap-2 rounded-[14px] bg-accentSoft px-3 py-2.5"
                    data-testid="tg-login-status"
                    data-phase={phase}
                    aria-live="polite"
                  >
                    <Loader2 size={15} className="shrink-0 animate-spin text-accent" />
                    <span className="t-caption min-w-0 flex-1 font-semibold text-accent">
                      {pick('Telegramda «Start» kutilmoqda…', 'Waiting for «Start» in Telegram…')}
                    </span>
                  </div>

                  <p className="t-caption text-ink3">
                    {opened
                      ? pick(
                          'Telegram ochilmadi? Havolani qayta bosing yoki pastdagi Telegram Web dan foydalaning.',
                          'Telegram didn’t open? Tap the link again or use Telegram Web below.',
                        )
                      : pick(
                          'Telefon raqam yozilmaydi: Telegram ilovasi o‘rnatilgan bo‘lsa, havola uni to‘g‘ridan-to‘g‘ri ochadi.',
                          'No phone number to type: if Telegram is installed, the link opens the app directly.',
                        )}
                  </p>
                  <p className="num t-caption text-center text-[10px] text-ink3" data-testid="tg-login-code">
                    {start.code}
                  </p>
                </div>
              )}

              {/* Telegram Web — the official Login Widget, kept as the fallback inside this sheet */}
              <div className="mt-4 border-t border-hairline pt-3">
                <button
                  type="button"
                  onClick={() => setWebOpen((v) => !v)}
                  aria-expanded={webOpen}
                  data-testid="tg-login-web-toggle"
                  className="flex w-full items-center justify-between gap-2 py-1 text-left text-[12px] font-semibold text-ink2"
                >
                  <span>{pick('Telegram Web orqali kirish (zaxira)', 'Sign in via Telegram Web (fallback)')}</span>
                  <ChevronDown size={15} className={cx('shrink-0 transition-transform', webOpen && 'rotate-180')} />
                </button>
                {webOpen && (
                  <div
                    className="mt-2 rounded-[16px] border border-hairline bg-inset p-3 text-center"
                    data-testid="tg-login-web-fallback"
                  >
                    <p className="t-caption mb-2 text-ink2">
                      {pick(
                        '@iqra_uz_bot orqali kirish — Telegram oynasida tasdiqlang.',
                        'Sign in via @iqra_uz_bot — confirm in the Telegram window.',
                      )}
                    </p>
                    <div
                      ref={tgBox}
                      className="flex min-h-[44px] items-center justify-center"
                      data-testid="tg-login-widget"
                    />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
