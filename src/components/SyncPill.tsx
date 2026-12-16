import { useEffect, useState } from 'react'
import { AlertCircle, Cloud, CloudDownload, CloudOff, Loader2, LogOut, RefreshCw } from 'lucide-react'
import { Sheet, cx } from './ui'
import {
  cloudAvailable,
  signIn,
  signOut,
  signUp,
  syncNow,
  useCloud,
} from '../lib/api'

/** Small round cloud button for the Bugun / Natija headers. */
export function CloudButton({ className }: { className?: string }) {
  const cloud = useCloud()
  const [open, setOpen] = useState(false)

  const { Icon, tone, label } = (() => {
    switch (cloud.status) {
      case 'local':
        return { Icon: CloudOff, tone: 'text-ink3', label: 'Bulut sozlanmagan' }
      case 'checking':
      case 'syncing':
        return { Icon: Loader2, tone: 'text-accent', label: 'Sinxronlanmoqda' }
      case 'synced':
      case 'signedIn':
        return { Icon: CloudDownload, tone: 'text-good', label: 'Bulutga ulangan' }
      case 'error':
        return { Icon: CloudOff, tone: 'text-bad', label: 'Bulut xatosi' }
      default:
        return { Icon: Cloud, tone: 'text-ink2', label: 'Bulut sinxronizatsiya' }
    }
  })()

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={label}
        className={cx(
          'tap relative grid h-9 w-9 place-items-center rounded-full bg-inset',
          className,
        )}
      >
        <Icon size={16} className={cx(tone, Icon === Loader2 && 'animate-spin')} strokeWidth={2.1} />
        {cloud.status === 'error' && (
          <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-bad" />
        )}
      </button>
      <CloudSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function CloudSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cloud = useCloud()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setError('')
      setPassword('')
    }
  }, [open])

  const signedIn = cloud.status === 'signedIn' || cloud.status === 'synced' || cloud.status === 'syncing'

  const submit = async () => {
    setError('')
    try {
      if (mode === 'signup') await signUp(email.trim(), password, name.trim())
      else await signIn(email.trim(), password)
      setPassword('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bajarilmadi.')
    }
  }

  return (
    <Sheet open={open} onClose={onClose}>
      <p className="t-micro text-ink3">BULUT SINXRONIZATSIYA</p>
      <h3 className="t-title mt-1">{signedIn ? 'Hisobingiz' : 'Telefon va kompyuterda bir xil progress'}</h3>

      {!cloudAvailable && (
        <div className="mt-3 rounded-[13px] bg-inset p-4">
          <p className="t-secondary font-semibold text-ink">Bu nusxa oflayn</p>
          <p className="t-caption mt-1 text-ink2">
            Build vaqtida `VITE_API_URL` berilmagan. Ilova localStorage bilan ishlaydi — progress
            shu qurilmada saqlanadi.
          </p>
        </div>
      )}

      {cloudAvailable && signedIn && (
        <div className="mt-3">
          <div className="card p-4">
            <p className="t-micro text-ink3">HISOB</p>
            <p className="t-headline mt-1 break-all">{cloud.email}</p>
            <p className="t-caption mt-1 text-ink3">
              {cloud.status === 'syncing'
                ? 'Sinxronlanmoqda…'
                : cloud.lastSyncAt
                  ? `Oxirgi sinxron: ${new Date(cloud.lastSyncAt).toLocaleString('uz-UZ', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}`
                  : 'Hali sinxronlanmagan'}
            </p>
            {cloud.error && <p className="t-caption mt-1 text-bad">{cloud.error}</p>}
          </div>

          <button
            onClick={() => void syncNow()}
            disabled={cloud.busy}
            className="btn-quiet tap mt-3 w-full"
          >
            <span className="inline-flex items-center gap-2">
              <RefreshCw size={15} className={cx(cloud.busy && 'animate-spin')} />
              Hozir sinxronlash
            </span>
          </button>
          <button
            onClick={() => void signOut()}
            className="btn-quiet tap mt-2 w-full text-ink2"
          >
            <span className="inline-flex items-center gap-2">
              <LogOut size={15} />
              Chiqish
            </span>
          </button>
          <p className="t-caption mt-3 text-ink3">
            Chiqsangiz ham progress shu qurilmada qoladi. Qayta kirsangiz, bulutdagi holat
            qurilmadagidan yangiroq bo‘lsa — bulutniki olinadi.
          </p>
        </div>
      )}

      {cloudAvailable && !signedIn && (
        <div className="mt-3">
          <p className="t-secondary text-ink2">
            Hisob yarating — SRS, xatolar, imtihon natijalari va kunlik ro‘yxat telefonda ham, kompyuterda ham
            o‘rtasida avtomatik birlashadi. Internet bo‘lmasa ilova avvalgidek ishlayveradi.
          </p>

          <div className="mt-4 space-y-2.5">
            {mode === 'signup' && (
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ism (ixtiyoriy)"
                aria-label="Ism"
                className="t-body w-full rounded-[13px] bg-inset px-4 py-3 text-ink placeholder:text-ink3 focus:outline-none"
              />
            )}
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              type="email"
              inputMode="email"
              autoComplete="email"
              aria-label="Email"
              className="t-body w-full rounded-[13px] bg-inset px-4 py-3 text-ink placeholder:text-ink3 focus:outline-none"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Parol (6+ belgi)"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              aria-label="Parol"
              className="t-body w-full rounded-[13px] bg-inset px-4 py-3 text-ink placeholder:text-ink3 focus:outline-none"
            />
          </div>

          {(error || cloud.error) && (
            <p className="t-caption mt-2 flex items-start gap-1.5 text-bad">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              {error || cloud.error}
            </p>
          )}

          <button
            onClick={() => void submit()}
            disabled={cloud.busy || !email.trim() || password.length < 6}
            className="btn-primary tap mt-4"
          >
            {cloud.busy ? 'Yuborilmoqda…' : mode === 'signup' ? 'Hisob yaratish' : 'Kirish'}
          </button>

          <button
            onClick={() => {
              setMode(mode === 'signup' ? 'signin' : 'signup')
              setError('')
            }}
            className="tap mt-3 w-full py-1 text-center text-[13px] font-semibold text-accent"
          >
            {mode === 'signup' ? 'Hisobim bor — kirish' : 'Hisobim yo‘q — ro‘yxatdan o‘tish'}
          </button>

          <p className="t-caption mt-2 text-center text-ink3">
            Parol PBKDF2 bilan hashlanadi; serverda ochiq parol saqlanmaydi.
          </p>
        </div>
      )}
    </Sheet>
  )
}
