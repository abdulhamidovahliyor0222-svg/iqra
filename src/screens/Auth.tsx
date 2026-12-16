import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, AtSign, Check, Chrome, Eye, EyeOff, Loader2, Mail, Moon, ShieldCheck, Sun, WifiOff, X } from 'lucide-react'
import { KiipLogo } from '../components/KiipLogo'
import { CodeBoxes } from '../components/CodeBoxes'
import { InfoSheet } from '../components/InfoSheet'
import { INFO_DOCS, QUICK_LINKS, type InfoKey } from '../data/legal'
import { Segmented, cx } from '../components/ui'
import { useTheme } from '../lib/theme'
import {
  authConfig,
  authMessage,
  cloudAvailable,
  continueAsGuest,
  CloudError,
  emailCodeStart,
  emailCodeVerify,
  googleSignInUrl,
  resendSignupCode,
  signIn,
  signUp,
  useCloud,
  verifySignup,
  type ServerConfig,
} from '../lib/api'
import { checkHandle } from '../lib/v7'
import { captureRefFromUrl } from '../lib/ref'

/**
 * The first screen of the app: sign in, or create the account, before anything else.
 *
 * Three ways in, in the order of how little they cost the learner:
 *   1. Google — one redirect, no password to remember (only when the Worker has an OAuth client);
 *   2. email + 6-digit code — no password, works from whichever inbox is open (only when mail is set up);
 *   3. email + password — always available, and the way back in when 1 and 2 are not configured.
 *
 * A password sign-up is not finished when the form is sent: the account stays unverified, no session is
 * issued, and a 6-digit code goes to the mailbox. `stage === 'verify'` is that screen.
 *
 * Whenever a provider is missing, the row says so in one line instead of failing after a tap.
 */
export function AuthGate({
  onDone,
  onBack,
  initialSignup = false,
}: {
  onDone?: () => void
  /** Back to the Iqra landing page. */
  onBack?: () => void
  /** `Bepul boshlash` opens the form already switched to Sign-Up. */
  initialSignup?: boolean
}) {
  const cloud = useCloud()
  const { theme, setTheme } = useTheme()
  const [config, setConfig] = useState<ServerConfig | null>(cloud.config)
  const [mode, setMode] = useState<'password' | 'code'>('password')
  const [signup, setSignup] = useState(initialSignup)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [handle, setHandle] = useState('')
  const [handleState, setHandleState] = useState<{ checked: boolean; ok: boolean; text: string }>({ checked: false, ok: false, text: '' })
  const [invite, setInvite] = useState('')
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const [stage, setStage] = useState<'form' | 'code' | 'verify'>('form')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [infoOpen, setInfoOpen] = useState<InfoKey | null>(null)

  useEffect(() => {
    let alive = true
    void authConfig().then((c) => {
      if (alive && c) setConfig(c)
    })
    return () => {
      alive = false
    }
  }, [])

  // The Worker redirects back with ?auth=denied|state|exchange when Google sign-in fails.
  useEffect(() => {
    try {
      const flag = new URL(window.location.href).searchParams.get('auth')
      if (flag && flag !== 'ok') {
        setError(
          flag === 'denied'
            ? 'Google ruxsat bermadi — boshqa usul bilan kiring.'
            : 'Google bilan kirish yakunlanmadi — qaytadan urinib ko‘ring.',
        )
        const url = new URL(window.location.href)
        url.searchParams.delete('auth')
        window.history.replaceState(null, '', url.toString())
      }
    } catch {
      /* no query string to read */
    }
  }, [])

  // An invite code carried in the landing URL (?ref=…) is shown, and sent with the sign-up.
  useEffect(() => {
    setInvite(captureRefFromUrl())
  }, [])

  // Live availability for the .handle the learner wants, a beat after they stop typng.
  useEffect(() => {
    const value = handle.trim().replace(/^\./, '')
    if (!signup || value.length === 0) {
      setHandleState({ checked: false, ok: false, text: '' })
      return
    }
    if (!/^[a-z0-9_]{3,20}$/.test(value.toLowerCase())) {
      setHandleState({ checked: true, ok: false, text: '3–20 belgi: a–z, 0–9 va _' })
      return
    }
    let alive = true
    const timer = window.setTimeout(() => {
      void checkHandle(value)
        .then((res) => {
          if (alive) setHandleState({ checked: true, ok: res.available, text: res.message })
        })
        .catch(() => {
          if (alive) setHandleState({ checked: false, ok: false, text: 'Tekshirib bo‘lmadi — keyinroq tanlanadi' })
        })
    }, 420)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [handle, signup])

  useEffect(() => {
    if (resendIn <= 0) return
    const t = window.setTimeout(() => setResendIn((n) => Math.max(0, n - 1)), 1000)
    return () => window.clearTimeout(t)
  }, [resendIn])

  const googleReady = Boolean(config?.google)
  const mailReady = Boolean(config?.emailCode)

  const canSubmitPassword = useMemo(
    () => /\S+@\S+\.\S+/.test(email) && password.length >= 6 && (!signup || name.trim().length > 0),
    [email, password, signup, name],
  )

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    setNote('')
    try {
      await fn()
      onDone?.()
    } catch (e) {
      setError(authMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = () =>
    run(async () => {
      if (!signup) {
        try {
          await signIn(email.trim(), password)
        } catch (e) {
          // The server answered 403: the address was never verified. Show the code screen for it.
          if (e instanceof CloudError && e.code === 'email_not_verified') {
            setSentTo(e.payload?.email ?? email.trim())
            setStage('verify')
            setNote(
              e.payload?.resent
                ? 'Hisob tasdiqlanmagan — yangi 6 xonali kod yuborildi.'
                : 'Hisob tasdiqlanmagan — avval kelgan 6 xonali kodni kiriting.',
            )
            setResendIn(60)
            return
          }
          throw e
        }
        return
      }
      const outcome = await signUp(email.trim(), password, name.trim(), handle.trim().replace(/^\./, ''), invite)
      if (outcome.needsVerification) {
        setSentTo(outcome.email)
        setStage('verify')
        setCode(['', '', '', '', '', ''])
        setNote(outcome.mailFailed ?? '6 xonali kod yuborildi — pochtangizni tekshiring.')
        setResendIn(60)
      }
    })

  const submitVerify = (value: string) =>
    run(() => verifySignup((sentTo || email).trim(), value))

  const resend = () =>
    run(async () => {
      const res = await resendSignupCode((sentTo || email).trim())
      setCode(['', '', '', '', '', ''])
      setNote(res.sent ? 'Yangi kod yuborildi.' : 'Kod yaqinda yuborilgan — bir daqiqadan keyin qayta urinib ko‘ring.')
      setResendIn(res.sent ? 60 : Math.max(1, Math.ceil(res.retryAfterMs / 1000)))
    })

  const sendCode = () =>
    run(async () => {
      const res = await emailCodeStart(email.trim())
      setSentTo(email.trim())
      setStage('code')
      setNote(`Kod yuborildi — ${res.ttlMinutes ?? 10} daqiqa amal qiladi.`)
    })

  const verifyCode = (value: string) =>
    run(() => emailCodeVerify(email.trim() || sentTo, value))

  const offline = cloud.status === 'error' && !cloud.email

  return (
    <div
      className="appscroll relative flex min-h-full flex-col px-6"
      style={{
        paddingTop: 'max(24px, env(safe-area-inset-top))',
        paddingBottom: 'calc(96px + env(safe-area-inset-bottom))',
      }}
    >
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          data-testid="auth-back"
          className="tap -ml-1 mb-3 inline-flex w-fit items-center gap-1 rounded-full py-1 pr-3 text-[13px] font-semibold text-ink2"
        >
          <ArrowLeft size={16} className="text-accent" />
          Orqaga
        </button>
      )}

      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <KiipLogo size={38} />
          <div className="min-w-0">
            <p className="t-headline leading-tight">Iqra</p>
            <p className="t-caption text-ink3">Koreys tili · KIIP &amp; TOPIK</p>
          </div>
        </div>
        <button
          type="button"
          data-testid="auth-theme-toggle"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill text-ink2 transition hover:bg-fill2 active:scale-95"
        >
          {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-8">
        <h1 className="text-[30px] font-extrabold leading-[34px] tracking-[-0.03em]">Hisobingizga kiring</h1>
        <p className="t-secondary mt-2 text-ink2">
          Progress, kartalar va xatolar hisobingizda saqlanadi — telefonda ham, kompyuterda ham bir xil.
        </p>
      </motion.div>

      {invite && (
        <div className="mt-4 flex items-center gap-2 rounded-[12px] bg-accentSoft px-3 py-2" data-testid="auth-invite">
          <span className="chip-blue num">+25</span>
          <p className="t-caption min-w-0 flex-1 text-accent">
            Taklif kodi <span className="font-bold">{invite}</span> — ro‘yxatdan o‘tib tasdiqlasangiz, sizga va
            taklif qilganga 25 AI kredit qo‘shiladi.
          </p>
        </div>
      )}

      <div className="mt-6 space-y-2.5">
        {/* 1. Google */}
        <button
          type="button"
          data-testid="auth-google"
          disabled={!googleReady || busy}
          onClick={() => {
            window.location.href = googleSignInUrl()
          }}
          className={cx(
            'tap flex w-full items-center gap-3 rounded-[16px] border px-4 py-3.5 text-left',
            googleReady ? 'border-hairline bg-card' : 'border-dashed border-hairline bg-card/60',
          )}
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset text-ink2">
            <Chrome size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-body block font-semibold text-ink">Google bilan kirish</span>
            <span className="t-caption block text-ink3">
              {googleReady ? 'Bir bosishda, parolsiz' : 'Hozircha sozlanmagan — parol yoki kod bilan kiring'}
            </span>
          </span>
          {googleReady ? <ArrowRight size={16} className="text-ink3" /> : null}
        </button>

        <div className="flex items-center gap-3 py-1">
          <span className="h-px flex-1 bg-hairline" />
          <span className="t-micro text-ink3">yoki</span>
          <span className="h-px flex-1 bg-hairline" />
        </div>

        <Segmented
          id="auth-method"
          items={[
            { key: 'password', label: 'Parol bilan' },
            { key: 'code', label: 'Email kod' },
          ]}
          value={mode}
          onChange={(v) => {
            setMode(v)
            setStage('form')
            setError('')
            setNote('')
          }}
        />
      </div>

      {stage === 'verify' ? (
        <div className="mt-4 space-y-2.5" data-testid="auth-verify">
          <div className="hero p-4">
            <p className="t-micro text-accent">EMAIL TASDIQLASH · MAJBURIY</p>
            <h2 className="t-headline mt-1">6 xonali kodni kiriting</h2>
            <p className="t-secondary mt-1 text-ink2">
              <span lang="ko">{sentTo || email}</span> manziliga kod yubordik. Kod 10 daqiqa amal qiladi —
              tasdiqlanmaguncha hisob ochilmaydi.
            </p>
          </div>
          <CodeBoxes
            value={code}
            onChange={setCode}
            autoFocus
            disabled={busy}
            onComplete={(value) => void submitVerify(value)}
          />
          <button
            type="button"
            disabled={busy || code.some((d) => !d)}
            onClick={() => void submitVerify(code.join(''))}
            className="btn-primary tap"
            data-testid="auth-verify-submit"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : null}
            Tasdiqlash va kirish
          </button>
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => void resend()}
              disabled={busy || resendIn > 0}
              className="text-[13px] font-semibold text-accent disabled:text-ink3"
              data-testid="auth-verify-resend"
            >
              Qayta yuborish{resendIn > 0 ? ` · ${resendIn}s` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setStage('form')
                setCode(['', '', '', '', '', ''])
                setNote('')
                setError('')
              }}
              className="text-[13px] font-semibold text-ink2"
            >
              Emailni o‘zgartirish
            </button>
          </div>
          <p className="t-caption text-ink3">
            Kod kelmadi? Spam papkasini tekshiring. Ro‘yxatdan o‘tishni yakunlash uchun kod shart —
            bu pochtangiz haqiqatan sizniki ekanini tasdiqlaydi.
          </p>
        </div>
      ) : mode === 'password' ? (
        <form
          className="mt-4 space-y-2.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSubmitPassword && !busy) void submitPassword()
          }}
        >
          {signup && (
            <Field label="Ism" hint="Kartochkalarda ko‘rinadi">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ismingiz"
                autoComplete="name"
                data-testid="auth-name"
                className="t-body h-[52px] w-full rounded-[14px] border border-hairline bg-card px-4 text-ink outline-none placeholder:text-ink3 focus:border-accent"
              />
            </Field>
          )}
          <Field label="Email">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ism@example.com"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="off"
              data-testid="auth-email"
              className="t-body h-[52px] w-full rounded-[14px] border border-hairline bg-card px-4 text-ink outline-none placeholder:text-ink3 focus:border-accent"
            />
          </Field>
          <Field label="Parol" hint="kamida 6 belgi">
            <div className="relative">
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                type={showPassword ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                data-testid="auth-password"
                className="t-body h-[52px] w-full rounded-[14px] border border-hairline bg-card pl-4 pr-12 text-ink outline-none placeholder:text-ink3 focus:border-accent"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                aria-pressed={showPassword}
                data-testid="password-toggle"
                className="tap absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-ink3 active:bg-inset"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>

          {signup && (
            <Field label=".handle" hint="jamoada ko‘rinadigan taxallus — ixtiyoriy">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[17px] font-semibold text-ink3">.</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().slice(0, 20))}
                  placeholder="ali_kr"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-testid="auth-handle"
                  className="t-body h-[52px] w-full rounded-[14px] border border-hairline bg-card pl-6 pr-11 text-ink outline-none placeholder:text-ink3 focus:border-accent"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {handleState.checked ? (
                    handleState.ok ? <Check size={17} className="text-good" /> : <X size={17} className="text-bad" />
                  ) : (
                    <AtSign size={16} className="text-ink3" />
                  )}
                </span>
              </div>
              {handleState.text ? (
                <p className={cx('t-caption mt-1', handleState.ok ? 'text-good' : 'text-bad')} data-testid="auth-handle-status">
                  {handleState.text}
                </p>
              ) : (
                <p className="t-caption mt-1 text-ink3">Bo‘sh qoldirsangiz, ismingizdan avtomatik tanlanadi.</p>
              )}
            </Field>
          )}

          <button type="submit" disabled={!canSubmitPassword || busy} className="btn-primary tap mt-1" data-testid="auth-submit">
            {busy ? <Loader2 size={18} className="animate-spin" /> : null}
            {signup ? 'Hisob yaratish' : 'Kirish'}
          </button>

          <button
            type="button"
            onClick={() => {
              setSignup((s) => !s)
              setError('')
            }}
            className="w-full pt-2 text-center text-[13px] font-semibold text-accent"
          >
            {signup ? 'Hisobim bor — kirish' : 'Hisobim yo‘q — ro‘yxatdan o‘tish'}
          </button>
        </form>
      ) : (
        <div className="mt-4 space-y-2.5">
          {stage === 'form' ? (
            <>
              <Field label="Email" hint={mailReady ? '6 xonali kod yuboramiz' : undefined}>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ism@example.com"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="off"
                  data-testid="auth-code-email"
                  className="t-body h-[52px] w-full rounded-[14px] border border-hairline bg-card px-4 text-ink outline-none placeholder:text-ink3 focus:border-accent"
                />
              </Field>
              <button
                type="button"
                disabled={!mailReady || busy || !/\S+@\S+\.\S+/.test(email)}
                onClick={() => void sendCode()}
                className="btn-primary tap"
                data-testid="auth-code-send"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Mail size={17} />}
                Kod yuborish
              </button>
              {!mailReady && (
                <p className="t-caption flex items-start gap-1.5 text-ink3">
                  <Mail size={12} className="mt-[2px] shrink-0" />
                  Email kod yuborish hozircha sozlanmagan. Parol bilan kirish ishlaydi — yuqoridan «Parol bilan» ni tanlang.
                </p>
              )}
            </>
          ) : (
            <>
              <p className="t-secondary text-ink2">
                <span lang="ko">{sentTo || email}</span> manziliga 6 xonali kod yuborildi.
              </p>
              <CodeBoxes
                value={code}
                onChange={setCode}
                autoFocus
                disabled={busy}
                onComplete={(value) => void verifyCode(value)}
              />
              <button
                type="button"
                disabled={busy || code.some((d) => !d)}
                onClick={() => void verifyCode(code.join(''))}
                className="btn-primary tap"
                data-testid="auth-code-verify"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : null}
                Tasdiqlash
              </button>
              <button
                type="button"
                onClick={() => {
                  setStage('form')
                  setCode(['', '', '', '', '', ''])
                  setNote('')
                }}
                className="w-full text-center text-[13px] font-semibold text-accent"
              >
                Emailni o‘zgartirish
              </button>
            </>
          )}
        </div>
      )}

      {(error || note) && (
        <p
          role="status"
          data-testid="auth-status"
          className={cx('t-caption mt-4 rounded-[12px] px-3 py-2', error ? 'bg-badSoft text-bad' : 'bg-goodSoft text-good')}
        >
          {error || note}
        </p>
      )}

      <div className="mt-auto pt-8">
        {offline && (
          <button
            type="button"
            onClick={continueAsGuest}
            data-testid="auth-guest"
            className="btn-quiet tap mb-3 w-full"
          >
            <WifiOff size={15} /> Serverga ulanmadi — oflayn davom etish
          </button>
        )}
        <p className="t-caption flex items-start gap-1.5 text-ink3">
          <ShieldCheck size={12} className="mt-[2px] shrink-0" />
          Parolingiz PBKDF2 bilan saqlanadi, sessiya esa HMAC bilan imzolanadi. AI Ustozga yuborgan
          fayllaringiz saqlanmaydi.
        </p>

        {/* The written pages, one tap from the door: security, privacy, terms, contact. */}
        <div className="mt-3" data-testid="auth-legal">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {QUICK_LINKS.map((key, i) => (
              <span key={key} className="inline-flex items-center gap-2">
                {i > 0 && <span className="text-ink3/40">·</span>}
                <button
                  type="button"
                  onClick={() => setInfoOpen(key)}
                  data-testid={`auth-${key}`}
                  className="tap text-[11.5px] font-semibold text-accent"
                >
                  {INFO_DOCS[key].nav}
                </button>
              </span>
            ))}
          </div>
          <p className="t-caption mt-1.5 text-ink3">© 2026 Iqra · South Korea</p>
        </div>
        {!cloudAvailable && (
          <p className="t-caption mt-2 text-ink3">Bulut sozlanmagan — ilova oflayn ishlaydi.</p>
        )}
        {cloud.status === 'guest' && (
          <p className="t-caption mt-2 text-ink3">Mehmon rejimi — ro‘yxatdan o‘tmaguningizcha progress faqat shu qurilmada.</p>
        )}
      </div>

      <InfoSheet open={infoOpen !== null} doc={infoOpen} onClose={() => setInfoOpen(null)} onNavigate={setInfoOpen} />
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="t-micro mb-1.5 flex items-baseline gap-2 text-ink3">
        {label}
        {hint ? <span className="t-caption normal-case tracking-normal text-ink3/80">{hint}</span> : null}
      </span>
      {children}
    </label>
  )
}
