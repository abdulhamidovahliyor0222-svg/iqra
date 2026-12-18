import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react'
import { cx } from './ui'
import { publicChat } from '../lib/api'
import { useUiLang, pick } from '../lib/i18n'

/**
 * Public pre-signup AI concierge on the landing page.
 *
 * A visitor can ask AI Ustoz anything about Iqra, KIIP or TOPIK before creating an account.
 * The Worker enforces 12 answered questions per IP per day; the widget shows the remaining count
 * and turns the limit into a clear invitation to sign up. Text only — no files, no personal data.
 */

interface Msg {
  role: 'user' | 'assistant'
  content: string
  local?: boolean
}

export function PublicConcierge() {
  useUiLang()
  const lang = pick('uz', 'en') === 'en' ? 'en' : 'uz'
  const t = (uz: string, en: string) => pick(uz, en)
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement | null>(null)

  const greeting = t(
    'Salom! Men Iqra AI Ustoziman. Iqra, KIIP, TOPIK yoki koreys tili bo‘yicha savol bering — hisob ochish shart emas.',
    'Hi! I am Iqra AI Ustoz. Ask me about Iqra, KIIP, TOPIK or Korean — no account needed.',
  )
  const suggestions = [
    t('Iqra bepulmi?', 'Is Iqra free?'),
    t('KIIP nima?', 'What is KIIP?'),
    t('TOPIK ga qanday tayyorlanaman?', 'How do I prepare for TOPIK?'),
  ]

  useEffect(() => {
    if (!open) return
    // Scroll to the newest message.
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, open, busy])

  const ask = async (text: string) => {
    const question = text.trim().slice(0, 500)
    if (!question || busy) return
    setError('')
    setInput('')
    const history = messages.map((m) => ({ role: m.role, content: m.content }))
    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setBusy(true)
    try {
      const res = await publicChat({ message: question, lang, history })
      if (typeof res.remaining === 'number') setRemaining(res.remaining)
      if (res.ok && res.reply) {
        setMessages((prev) => [...prev, { role: 'assistant', content: res.reply! }])
      } else {
        const fallback = res.message || t('AI Ustoz hozir javob bera olmadi — birozdan keyin urinib ko‘ring.', 'AI Ustoz is not answering right now — try again in a minute.')
        setError(fallback)
        setMessages((prev) => [...prev, { role: 'assistant', content: fallback, local: true }])
      }
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setMessages([])
    setError('')
  }

  return (
    <>
      {/* floating button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-testid="landing-chat-fab"
        aria-label={t('AI Ustozdan so‘rang', 'Ask AI Ustoz')}
        aria-expanded={open}
        className="fixed bottom-[max(16px,env(safe-area-inset-bottom))] right-3 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-[13px] font-bold text-white shadow-[0_16px_36px_-12px_rgba(30,111,115,.8)] sm:bottom-6 sm:right-6"
      >
        {open ? <X size={17} /> : <Bot size={18} />}
        <span className="whitespace-nowrap">{open ? t('Yopish', 'Close') : 'AI Ustoz'}</span>
        <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">24/7</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="fixed inset-x-3 bottom-[76px] z-40 flex h-[min(70dvh,520px)] flex-col overflow-hidden rounded-[22px] border border-hairline bg-card shadow-lift sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[370px]"
            data-testid="landing-chat-panel"
            role="dialog"
            aria-label="AI Ustoz"
          >
            <div className="flex items-center gap-2.5 border-b border-hairline bg-accentSoft px-3.5 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-white">
                <Sparkles size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-secondary font-bold leading-tight text-ink">AI Ustoz</p>
                <p className="t-caption text-ink2">
                  {remaining !== null
                    ? t(`Bugun ${remaining} ta bepul savol qoldi`, `${remaining} free questions left today`)
                    : t('Bepul savol: 12 ta / kuni', '12 free questions / day')}
                </p>
              </div>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={reset}
                  className="tap rounded-full bg-card px-2.5 py-1 text-[11px] font-semibold text-accent ring-1 ring-hairline"
                >
                  {t('Yangi', 'New')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('Yopish', 'Close')}
                data-testid="landing-chat-close"
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card text-ink2 ring-1 ring-hairline"
              >
                <X size={15} />
              </button>
            </div>

            <div ref={listRef} className="appscroll flex-1 space-y-2.5 px-3.5 py-3" aria-live="polite">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
                  <Bot size={14} />
                </span>
                <p className="t-secondary max-w-[86%] rounded-[14px] rounded-tl-[4px] bg-inset px-3 py-2 text-ink">{greeting}</p>
              </div>

              {messages.length === 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {suggestions.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void ask(s)}
                      data-testid={`landing-chat-suggestion-${i}`}
                      className="tap rounded-full border border-accent/40 bg-accentSoft px-3 py-1.5 text-[12px] font-semibold text-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m, i) => (
                <div
                  key={i}
                  className={cx('flex items-start gap-2', m.role === 'user' && 'justify-end')}
                  data-testid={m.role === 'assistant' ? 'landing-chat-reply' : 'landing-chat-user'}
                >
                  {m.role === 'assistant' && (
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
                      <Bot size={14} />
                    </span>
                  )}
                  <p
                    className={cx(
                      't-secondary max-w-[86%] px-3 py-2',
                      m.role === 'user'
                        ? 'rounded-[14px] rounded-tr-[4px] bg-accent text-white'
                        : cx('rounded-[14px] rounded-tl-[4px] bg-inset text-ink', m.local && 'text-warn'),
                    )}
                  >
                    {m.content}
                  </p>
                </div>
              ))}

              {busy && (
                <div className="flex items-center gap-2 text-ink3">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-accentSoft text-accent">
                    <Bot size={14} />
                  </span>
                  <span className="t-caption inline-flex items-center gap-1.5">
                    <Loader2 size={12} className="animate-spin" /> {t('AI Ustoz javob bermoqda…', 'AI Ustoz is answering…')}
                  </span>
                </div>
              )}
            </div>

            {error && remaining === 0 && (
              <p className="border-t border-hairline bg-warn/10 px-3.5 py-2 text-[11px] font-semibold text-warn">
                {t('Savol limiti tugadi — bepul hisob yarating.', 'Question limit reached — create a free account.')}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault()
                void ask(input)
              }}
              className="flex items-center gap-2 border-t border-hairline p-2.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                placeholder={t('Savolingizni yozing — masalan: KIIP nima?', 'Type your question — e.g. What is KIIP?')}
                aria-label={t('AI Ustozga savol', 'Question for AI Ustoz')}
                data-testid="landing-chat-input"
                className="t-secondary h-11 min-w-0 flex-1 rounded-full border border-hairline bg-inset px-3.5 text-ink outline-none placeholder:text-ink3 focus:border-accent"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                data-testid="landing-chat-send"
                aria-label={t('Yuborish', 'Send')}
                className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-white disabled:opacity-40"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </form>
            <p className="t-caption px-3.5 pb-2 text-[10px] text-ink3">
              {t('Faqat matn · shaxsiy ma’lumot so‘ramaydi · 12 ta bepul savol / kuni', 'Text only · never asks for personal data · 12 free questions / day')}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
