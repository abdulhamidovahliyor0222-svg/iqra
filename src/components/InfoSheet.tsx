import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Info,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react'
import { INFO_DOCS, QUICK_LINKS, type InfoBlock, type InfoKey } from '../data/legal'
import { CONTACT_TOPICS, CloudError, sendContact } from '../lib/api'
import { KiipLogo } from './KiipLogo'
import { cx } from './ui'
import { pick, useT } from '../lib/i18n'

/**
 * The one reader for every written page behind the footer — the landing page and the sign-in screen
 * both open it, so there is a single place where the copy lives and a single look to keep.
 *
 * On a phone it rises from the bottom like an iOS sheet (rounded top, drag-close feel, safe-area
 * padding); on a desktop it is a centred card. The Aloqa page carries the only form in the app that
 * leaves the product: name, email, topic and a message, handed to the Worker, which mails it on.
 */
export const INFO_ICONS: Record<InfoKey, LucideIcon> = {
  security: ShieldCheck,
  privacy: Lock,
  terms: BookOpen,
  about: Info,
  how: Info,
  help: HelpCircle,
  contact: Mail,
}

export function InfoSheet({
  open,
  doc,
  onClose,
  onNavigate,
  onStart,
}: {
  open: boolean
  doc: InfoKey | null
  onClose: () => void
  /** Jump to another written page from inside the sheet (the row of links at its foot). */
  onNavigate?: (key: InfoKey) => void
  /** Offered at the foot of Biz haqimizda / Qanday ishlaydi: open the sign-up screen. */
  onStart?: (mode: 'signup' | 'signin') => void
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const tr = useT()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Every new page inside the sheet starts at the top, not where the last one ended.
  useEffect(() => {
    if (doc && bodyRef.current) bodyRef.current.scrollTop = 0
  }, [doc])

  if (typeof document === 'undefined' || !doc) return null
  const entry = INFO_DOCS[doc]
  const Icon = INFO_ICONS[doc]

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-6"
          onClick={onClose}
          data-testid="info-backdrop"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="info-sheet-title"
            data-testid={`info-sheet-${doc}`}
            initial={{ opacity: 0, y: 32, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[26px] border border-hairline bg-canvas shadow-lift sm:max-h-[86dvh] sm:rounded-[26px]"
          >
            <div className="relative shrink-0 border-b border-hairline bg-card px-5 pb-4 pt-5">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline sm:hidden" aria-hidden />
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-accentSoft text-accent">
                  <Icon size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-micro text-ink3">{tr(entry.nav).toUpperCase()}</p>
                  <h2 id="info-sheet-title" className="t-title leading-tight">
                    {tr(entry.title)}
                  </h2>
                </div>
                <button
                  type="button"
                  ref={closeRef}
                  onClick={onClose}
                  aria-label="Yopish"
                  data-testid="info-close"
                  className="tap -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-inset text-ink2"
                >
                  <X size={17} />
                </button>
              </div>
              <p className="t-caption mt-2.5 text-ink2">{tr(entry.lead)}</p>
              <p className="t-caption mt-1.5 flex items-center gap-1.5 text-ink3">
                <Clock size={11} /> Yangilangan: {entry.updated}
              </p>
            </div>

            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {entry.blocks.map((block, i) => (
                <InfoBlockView key={`${doc}-${i}`} block={block} first={i === 0} />
              ))}

              {doc === 'contact' && <ContactForm />}

              <div className="mt-6 flex items-center gap-2 rounded-[14px] bg-inset px-3 py-2.5">
                <KiipLogo size={22} />
                <p className="t-caption min-w-0 flex-1 text-ink3">
                  Iqra · Koreys tili, KIIP va TOPIK · Janubiy Koreya
                </p>
                <span className="t-caption num shrink-0 text-ink3">© 2026</span>
              </div>
            </div>

            <div className="shrink-0 border-t border-hairline bg-card px-4 py-3" style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_LINKS.filter((k) => k !== doc).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onNavigate?.(k)}
                    data-testid={`info-jump-${k}`}
                    className="tap rounded-full bg-inset px-2.5 py-1 text-[11.5px] font-semibold text-ink2"
                  >
                    {INFO_DOCS[k].nav}
                  </button>
                ))}
                {(doc === 'about' || doc === 'how') && onStart && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onStart('signup')
                    }}
                    data-testid="info-start"
                    className="tap ml-auto inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[12px] font-bold text-white"
                  >
                    Bepul boshlash
                  </button>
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

function InfoBlockView({ block, first }: { block: InfoBlock; first: boolean }) {
  return (
    <section className={first ? '' : 'mt-5'}>
      {block.h && <h3 className="t-body font-bold text-ink">{block.h}</h3>}
      {block.p?.map((text, i) => (
        <p key={i} className={cx('t-secondary text-ink2', block.h || i > 0 ? 'mt-1.5' : '')}>
          {text}
        </p>
      ))}
      {block.list && (
        <ul className="mt-1.5 space-y-1.5">
          {block.list.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" aria-hidden />
              <span className="t-secondary min-w-0 flex-1 text-ink2">{item}</span>
            </li>
          ))}
        </ul>
      )}
      {block.note && (
        <p className="t-caption mt-2 rounded-[12px] bg-accentSoft px-3 py-2 text-accent">{block.note}</p>
      )}
    </section>
  )
}

/* ── Aloqa formasi ───────────────────────────────────────────────────────── */

type Sent = { ref: string | null; withinHours?: number }

function ContactForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [topic, setTopic] = useState<string>(CONTACT_TOPICS[0])
  const [message, setMessage] = useState('')
  const [hp, setHp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<Sent | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const res = await sendContact({ name, email, topic, message, hp })
      setSent({ ref: res.ref ?? null, withinHours: res.withinHours })
      setMessage('')
    } catch (err) {
      const code = err instanceof CloudError ? err.code : 'offline'
      setError(
        code === 'rate_limited'
          ? 'Biroz oldin xabar yubordingiz — bir daqiqadan so‘ng qayta urinib ko‘ring.'
          : code === 'contact_unavailable'
            ? 'Hozircha xat qabul qilinmayapti. AI Ustoz yoki Jamoa orqali yozing.'
            : err instanceof Error
              ? err.message
              : 'Xabar yuborilmadi — qayta urinib ko‘ring.',
      )
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="mt-5 rounded-[18px] border border-good/30 bg-goodSoft p-4" data-testid="contact-sent">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0 text-good" />
          <p className="t-body font-bold text-good">Xabar yuborildi</p>
        </div>
        <p className="t-secondary mt-1 text-ink2">
          {pick(
            `Javob ${sent.withinHours ?? 48} soat ichida emailingizga keladi.`,
            `Reply within ${sent.withinHours ?? 48} hours by email.`,
          )}
          {sent.ref ? (
            <>
              {' '}
              Murojaat raqami: <span className="num font-bold text-ink">{sent.ref}</span>
            </>
          ) : null}
        </p>
        <button
          type="button"
          onClick={() => setSent(null)}
          className="tap mt-2.5 text-[12.5px] font-semibold text-accent"
          data-testid="contact-again"
        >
          Yana xabar yozish
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="mt-5 rounded-[18px] border border-hairline bg-card p-4" data-testid="contact-form">
      <p className="t-micro text-ink3">XABAR YUBORISH</p>
      <p className="t-caption mt-1 text-ink2">
        Xat to‘g‘ridan-to‘g‘ri Iqra jamoasiga boradi. Javob emailingizga keladi.
      </p>

      <label className="mt-3 block">
        <span className="t-caption font-semibold text-ink2">Ismingiz</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="name"
          data-testid="contact-name"
          className="field mt-1"
          placeholder="Ali"
        />
      </label>

      <label className="mt-2.5 block">
        <span className="t-caption font-semibold text-ink2">Email</span>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
          inputMode="email"
          autoComplete="email"
          data-testid="contact-email"
          className="field mt-1"
          placeholder="siz@example.com"
        />
      </label>

      <div className="mt-2.5">
        <span className="t-caption font-semibold text-ink2">Mavzu</span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {CONTACT_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              aria-pressed={topic === t}
              data-testid={`contact-topic-${t}`}
              className={cx(
                'tap rounded-full px-2.5 py-1 text-[11.5px] font-semibold',
                topic === t ? 'bg-accent text-white' : 'bg-inset text-ink2',
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <label className="mt-2.5 block">
        <span className="t-caption font-semibold text-ink2">Xabar</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          minLength={10}
          maxLength={1400}
          rows={4}
          data-testid="contact-message"
          className="field mt-1 resize-none"
          placeholder="Nima bo‘ldi yoki nima taklif qilasiz? Qisqa va aniq yozing."
        />
        <span className="t-caption mt-1 block text-right text-ink3">{message.length} / 1400</span>
      </label>

      {/* A bot fills every input it finds; a person never sees this one. */}
      <input
        value={hp}
        onChange={(e) => setHp(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        name="website"
        className="hidden"
      />

      {error && (
        <p className="t-caption mt-2 rounded-[12px] bg-badSoft px-3 py-2 text-bad" role="status" data-testid="contact-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || message.trim().length < 10 || !email.trim()}
        data-testid="contact-send"
        className="btn-primary tap mt-3 w-full"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        {busy ? 'Yuborilmoqda…' : 'Xabar yuborish'}
      </button>
      <p className="t-caption mt-2 text-center text-ink3">
        Email manzilingiz faqat javob yozish uchun ishlatiladi.
      </p>
    </form>
  )
}
