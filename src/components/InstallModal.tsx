import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDown,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Info,
  Laptop,
  Menu,
  Monitor,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from 'lucide-react'
import { KiipLogo } from './KiipLogo'
import { cx } from './ui'
import { platformLabel, promptInstall, useInstall, type InstallPlatform } from '../lib/install'
import { pick, useUiLang } from '../lib/i18n'

/**
 * "Ilovani o'rnatish" — the one install surface for the Landing page and Profil va sozlamalar.
 *
 *   • Android Chrome / Windows Edge+Chrome / macOS Chrome: one tap on the captured
 *     `beforeinstallprompt` (the browser shows its own confirm dialog).
 *   • iOS Safari: the clean 2-step Share → "Bosh ekranga qo'shish" guide with visual cues, plus a
 *     one-tap «Havolani nusxalash» button for links opened inside an in-app browser (where
 *     Safari's own Share bar is hidden) so the link reaches Safari in one paste.
 *   • macOS Safari: File → Add to Dock.
 *   • Everywhere else: the browser menu / address-bar install path.
 */
const SITE_URL = 'https://iqra.useclasspilot.com'

/** Clipboard write that still works inside in-app webviews where `navigator.clipboard` is absent. */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* permission or insecure context — try the legacy path */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '0'
    ta.style.left = '0'
    ta.style.opacity = '0'
    ta.style.pointerEvents = 'none'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

export function InstallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useUiLang()
  const state = useInstall()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setNote(null)
    setCopied(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const copyLink = async () => {
    const ok = await writeClipboard(SITE_URL)
    setCopied(ok)
    if (ok) window.setTimeout(() => setCopied(false), 3200)
    else setNote({ ok: false, text: 'Nusxalab bo‘lmadi — manzilni qo‘lda belgilab nusxalang: iqra.useclasspilot.com' })
  }

  const installNow = async () => {
    setBusy(true)
    setNote(null)
    try {
      const outcome = await promptInstall()
      if (outcome === 'accepted') {
        setNote({ ok: true, text: 'Tayyor! Iqra bosh ekranga qo‘shildi.' })
      } else if (outcome === 'dismissed') {
        setNote({ ok: false, text: 'O‘rnatish bekor qilindi — qayta urinishingiz mumkin.' })
      } else {
        setNote({ ok: false, text: 'Brauzer o‘rnatish oynasini bermadi — quyidagi qadamlardan foydalaning.' })
      }
    } finally {
      setBusy(false)
    }
  }

  if (typeof document === 'undefined') return null

  const already = state.installed || state.standalone
  const showPrompt = state.canPrompt && !already
  const platform = state.platform

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 sm:items-center sm:p-6"
          onClick={onClose}
          data-testid="install-backdrop"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Ilovani o‘rnatish"
            data-testid="install-modal"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0, 0, 1, 0] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-[470px] overflow-y-auto overscroll-contain rounded-t-[26px] border border-hairline bg-canvas shadow-lift sm:rounded-[26px]"
            style={{ paddingBottom: 'calc(18px + env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-start gap-3 px-5 pt-5">
              <KiipLogo size={42} />
              <div className="min-w-0 flex-1">
                <h2 className="t-title leading-tight">Ilovani o‘rnatish</h2>
                <p className="t-caption mt-0.5 text-ink2">
                  <span className="font-semibold text-ink">Iqra</span> · {platformLabel(platform)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Yopish"
                data-testid="install-close"
                className="tap -mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-inset text-ink2"
              >
                <X size={17} />
              </button>
            </div>

            <div className="px-5 pt-3">
              <p className="t-secondary text-ink2">
                Bosh ekranga qo‘shsangiz, Iqra xuddi oddiy ilova kabi ochiladi — App Store yoki Play
                Store to‘lovi yo‘q.
              </p>
            </div>

            <div className="px-5 pt-4">
              {already ? (
                <div className="flex items-center gap-3 rounded-[16px] bg-goodSoft px-4 py-3.5" data-testid="install-done">
                  <CheckCircle2 size={20} className="shrink-0 text-good" />
                  <p className="t-secondary font-semibold text-good">
                    {state.installed
                      ? 'Tayyor! Iqra bosh ekranga qo‘shildi.'
                      : 'Iqra allaqachon ushbu qurilmaga o‘rnatilgan.'}
                  </p>
                </div>
              ) : showPrompt ? (
                <div>
                  <button
                    type="button"
                    onClick={() => void installNow()}
                    disabled={busy}
                    data-testid="install-prompt"
                    className="btn-primary tap min-h-[52px] w-full text-[16px]"
                  >
                    <Download size={18} />
                    {busy ? 'Oynani ochish…' : '1 bosishda o‘rnatish'}
                  </button>
                  <p className="t-caption mt-2 text-center text-ink3">
                    Brauzer o‘z tasdiq oynasini ko‘rsatadi — «O‘rnatish»ni bosing.
                  </p>
                  <PlatformGuide
                    platform={platform === 'mac-safari' ? 'mac-safari' : platform}
                    dim
                    onCopy={() => void copyLink()}
                    copied={copied}
                  />
                </div>
              ) : (
                <PlatformGuide platform={platform} onCopy={() => void copyLink()} copied={copied} />
              )}

              {note && (
                <p
                  role="status"
                  data-testid="install-note"
                  className={cx(
                    't-caption mt-3 rounded-[12px] px-3 py-2',
                    note.ok ? 'bg-goodSoft text-good' : 'bg-inset text-ink2',
                  )}
                >
                  {note.text}
                </p>
              )}
            </div>

            <div className="mx-5 mt-4 flex items-start gap-2 rounded-[14px] bg-inset px-3 py-2.5">
              <Info size={13} className="mt-[2px] shrink-0 text-accent" />
              <p className="t-caption text-ink2">
                {pick(
                  'To‘g‘ridan-to‘g‘ri iqra.useclasspilot.com dan o‘rnatiladi — iPhone, Android, Mac va Windows uchun bepul.',
                  'Install directly from iqra.useclasspilot.com — free for iPhone, Android, Mac and Windows.',
                )}
              </p>
            </div>

            <div className="grid grid-cols-4 gap-1.5 px-5 pt-4">
              {(
                [
                  ['iPhone', Smartphone],
                  ['Android', Smartphone],
                  ['Mac', Laptop],
                  ['Windows', Monitor],
                ] as const
              ).map(([label, Icon]) => (
                <span
                  key={label}
                  className="flex flex-col items-center gap-1 rounded-[12px] border border-hairline bg-card py-2 text-ink2"
                >
                  <Icon size={15} className="text-accent" />
                  <span className="text-[10.5px] font-semibold">{label}</span>
                </span>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ── platform instructions ─────────────────────────────────────────────── */

function PlatformGuide({
  platform,
  dim,
  onCopy,
  copied,
}: {
  platform: InstallPlatform
  dim?: boolean
  onCopy?: () => void
  copied?: boolean
}) {
  const wrap = cx('space-y-3', dim && 'mt-4 opacity-80')
  if (platform === 'ios' || platform === 'ipad') {
    return (
      <div className={wrap} data-testid="install-guide-ios">
        <div className="rounded-[16px] border border-accent/30 bg-accentSoft p-3.5" data-testid="install-ios-copy">
          <p className="t-caption text-ink2">
            Ilova ichidagi brauzerda (Telegram, Instagram va h.k.) Safari’ning Ulashish paneli chiqmasligi
            mumkin — havolani nusxalab, Safari’da oching.
          </p>
          <button
            type="button"
            onClick={onCopy}
            data-testid="install-copy-link"
            className="btn-primary tap mt-2.5 min-h-[46px] w-full text-[15px]"
          >
            {copied ? <Check size={17} /> : <Copy size={17} />}
            {copied ? 'Havola nusxalandi' : 'Havolani nusxalash'}
          </button>
          <p className="mt-1.5 text-center text-[11.5px] font-semibold text-ink2">iqra.useclasspilot.com</p>
          {copied && (
            <p role="status" data-testid="install-copy-done" className="t-caption mt-1.5 rounded-[10px] bg-goodSoft px-2.5 py-1.5 text-center font-semibold text-good">
              Nusxalandi — Safari’da ochib, Ulashish → Bosh ekranga qo‘shish ni tanlang.
            </p>
          )}
        </div>
        <Step
          n={1}
          testId="install-step-1"
          title="Ulashish (Share) tugmasini bosing"
          text="Safari’ning pastki paneldagi Ulashish belgisini bosing."
          visual={<ShareBarMock />}
        />
        <Step
          n={2}
          testId="install-step-2"
          title="“Bosh ekranga qo‘shish” (Add to Home Screen) ni tanlang"
          text="Ro‘yxatni pastga aylantirib, bandni bosing va «Qo‘shish»ni tasdiqlang."
          visual={<AddToHomeMock />}
        />
      </div>
    )
  }

  if (platform === 'mac-safari') {
    return (
      <div className={wrap} data-testid="install-guide-mac">
        <Step
          n={1}
          testId="install-step-1"
          title="Safari menyusidan File → Add to Dock… ni tanlang"
          text="Yuqoridagi menyu panelida «File» bo‘limi ichida «Add to Dock…» bandi bor."
          visual={<MenuRowMock icon={<Menu size={14} />} label="File → Add to Dock…" />}
        />
        <Step
          n={2}
          testId="install-step-2"
          title="«Add» tugmasini bosing"
          text="Iqra ikonkasi Dock’da paydo bo‘ladi va ilova kabi ochiladi."
          visual={<MenuRowMock icon={<Check size={14} />} label="Add" />}
        />
      </div>
    )
  }

  if (platform === 'android') {
    return (
      <div className={wrap} data-testid="install-guide-android">
        <Step
          n={1}
          testId="install-step-1"
          title="Chrome menyusini oching"
          text="Yuqori o‘ng burchakdagi ⋮ tugmasini bosing va «Ilovani o‘rnatish» yoki «Bosh ekranga qo‘shish» ni tanlang."
          visual={<MenuRowMock icon={<Menu size={14} />} label="Ilovani o‘rnatish" />}
        />
        <Step
          n={2}
          testId="install-step-2"
          title="«O‘rnatish»ni tasdiqlang"
          text="Iqra ikonkasi bosh ekranda paydo bo‘ladi."
          visual={<MenuRowMock icon={<ArrowDown size={14} />} label="O‘rnatish" />}
        />
      </div>
    )
  }

  // desktop-chromium, windows, other
  return (
    <div className={wrap} data-testid="install-guide-desktop">
      <Step
        n={1}
        testId="install-step-1"
        title="Brauzer o‘rnatish belgisini bosing"
        text="Manzil satrining o‘ng tomonidagi o‘rnatish belgisini (monitor) yoki brauzer menyusidan «Ilovani o‘rnatish» / «Install Iqra» ni tanlang."
        visual={<AddressBarMock />}
      />
      <Step
        n={2}
        testId="install-step-2"
        title="«O‘rnatish»ni tasdiqlang"
        text="Iqra alohida oynada ochiladi va ilovalar ro‘yxatiga qo‘shiladi."
        visual={<MenuRowMock icon={<Check size={14} />} label="Install Iqra" />}
      />
    </div>
  )
}

function Step({
  n,
  title,
  text,
  visual,
  testId,
}: {
  n: number
  title: string
  text: string
  visual?: React.ReactNode
  testId?: string
}) {
  return (
    <div className="rounded-[16px] border border-hairline bg-card p-3.5" data-testid={testId}>
      <div className="flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-bold text-white">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-secondary font-bold leading-[19px] text-ink">{title}</p>
          <p className="t-caption mt-0.5 text-ink2">{text}</p>
        </div>
      </div>
      {visual ? <div className="mt-3">{visual}</div> : null}
    </div>
  )
}

function ShareBarMock() {
  return (
    <div className="flex items-center justify-around rounded-[13px] bg-inset px-3 py-2 text-ink3">
      <span className="text-[15px] font-semibold">aA</span>
      <span className="flex flex-col items-center gap-1">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-white shadow-pill ring-4 ring-accent/20">
          <Share size={15} />
        </span>
        <span className="text-[9px] font-semibold text-accent">Ulashish</span>
      </span>
      <span className="grid h-8 w-8 place-items-center rounded-full">
        <SquarePlus size={17} />
      </span>
      <span className="grid h-8 w-8 place-items-center rounded-full text-[12px] font-semibold">▢</span>
    </div>
  )
}

function AddToHomeMock() {
  return (
    <div className="flex items-center gap-2.5 rounded-[13px] border border-accent bg-accentSoft px-3 py-2.5 text-accent">
      <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-card">
        <SquarePlus size={16} />
      </span>
      <span className="text-[12.5px] font-semibold">Bosh ekranga qo‘shish</span>
      <span className="ml-auto text-[11px] font-semibold">Add</span>
    </div>
  )
}

function MenuRowMock({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[13px] border border-accent bg-accentSoft px-3 py-2.5 text-accent">
      <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-card">{icon}</span>
      <span className="text-[12.5px] font-semibold">{label}</span>
    </div>
  )
}

function AddressBarMock() {
  return (
    <div className="flex items-center gap-2 rounded-[13px] bg-inset px-3 py-2">
      <span className="t-caption min-w-0 flex-1 truncate text-ink2">iqra.useclasspilot.com</span>
      <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-white shadow-pill ring-4 ring-accent/20">
        <Monitor size={14} />
      </span>
    </div>
  )
}
