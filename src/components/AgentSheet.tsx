import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, CloudOff, Loader2, Sparkles, X } from 'lucide-react'
import { cx } from './ui'
import { QuizBlock } from './QuizBlock'
import { agentChat, cloudAvailable, type AgentAction, type GuideQuizItem } from '../lib/api'
import { applyAgentActions, buildAppContext, localAnswer, type AppliedAction } from '../lib/agent'
import { dueCards, today, useApp } from '../lib/store'
import { planOf } from '../lib/plans'

interface Message {
  id: number
  role: 'user' | 'agent'
  text: string
  applied?: AppliedAction[]
  quiz?: GuideQuizItem[]
  local?: boolean
  pending?: boolean
}

const CHIPS = [
  'Bugun nimani takrorlay?',
  'Xatolarimni tahlil qil',
  "Menga 3 ta yangi kartochka yarat",
  'Bugungi rejamni tushuntir',
]

let seq = 1

/** The pill that sits above the tab bar on every tab and opens the drawer. */
export function AgentButton({ onOpen, hidden, lift }: { onOpen: () => void; hidden?: boolean; lift?: boolean }) {
  return (
    <AnimatePresence>
      {!hidden && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center"
          style={{ bottom: lift ? 'calc(var(--safe-bottom) + 142px)' : 'calc(var(--safe-bottom) + 70px)' }}
        >
          <div className="flex w-full max-w-[560px] justify-center bg-gradient-to-t from-canvas from-45% via-canvas/85 to-transparent pb-1.5 pt-16">
            <button
              onClick={onOpen}
              aria-label="AI Ustoz"
              className="tap pointer-events-auto flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-pill"
            >
              <Sparkles size={14} className="text-[#8FC2FF]" strokeWidth={2.2} />
              AI Ustoz
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function AgentSheet({
  open,
  onClose,
  screen,
  active,
}: {
  open: boolean
  onClose: () => void
  screen: string
  active?: { unit?: string; videoTitle?: string }
}) {
  const s = useApp()
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const scroller = useRef<HTMLDivElement | null>(null)

  const context = useMemo(() => buildAppContext(screen, active), [screen, active, s])
  const plan = planOf(s.tier)
  const rec = today(s)

  useEffect(() => {
    if (!open) return
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  const send = async (raw: string) => {
    const text = raw.trim()
    if (!text || busy) return
    setDraft('')
    const userMsg: Message = { id: seq++, role: 'user', text }
    const pendingId = seq++
    setMessages((m) => [...m, userMsg, { id: pendingId, role: 'agent', text: '', pending: true }])
    setBusy(true)

    const history = messages
      .filter((m) => !m.pending)
      .slice(-6)
      .map((m) => ({ role: (m.role === 'agent' ? 'agent' : 'user') as 'agent' | 'user', content: m.text }))

    const finish = (patch: Partial<Message>) =>
      setMessages((m) => m.map((x) => (x.id === pendingId ? { ...x, pending: false, ...patch } : x)))

    try {
      const res = await agentChat({ message: text, appContext: buildAppContext(screen, active), history })
      const { applied, quiz } = applyAgentActions(res.actions as AgentAction[])
      finish({ text: res.reply, applied, quiz })
    } catch {
      finish({ text: localAnswer(), local: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.button
            aria-label="Yopish"
            className="absolute inset-0 bg-[#0A0A0B]/35 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="AI Ustoz"
            initial={{ y: 60, opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            className="relative flex w-full max-w-[560px] flex-col overflow-hidden rounded-t-[28px] bg-card shadow-lift"
            style={{ height: 'min(88dvh, 760px)' }}
          >
            <div className="px-6 pt-3">
              <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[#D9D9DE]" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="t-micro text-ink3">ILOVA BO‘YLAMA AI · {screen.toUpperCase()}</p>
                  <h3 className="t-title mt-0.5 flex items-center gap-1.5">
                    <Sparkles size={17} className="text-accent" strokeWidth={2.2} />
                    AI Ustoz
                  </h3>
                </div>
                <button
                  onClick={onClose}
                  aria-label="Yopish"
                  className="tap -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-inset text-ink2"
                >
                  <X size={17} strokeWidth={2.2} />
                </button>
              </div>

              {/* what the agent can actually see — the connection, on screen */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="chip-grey num">
                  {rec.done.length}/{plan.steps.length} qadam
                </span>
                <span className="chip-grey num">{dueCards(s).length} karta</span>
                <span className="chip-grey num">{s.mistakes.length} xato</span>
                <span className="chip-blue num">
                  prognoz {context.forecast.center}
                </span>
                {!cloudAvailable && (
                  <span className="chip-grey flex items-center gap-1">
                    <CloudOff size={11} /> oflayn
                  </span>
                )}
              </div>
            </div>

            <div ref={scroller} className="mt-3 flex-1 overflow-y-auto overscroll-contain px-6 pb-2">
              {messages.length === 0 ? (
                <div className="pt-2">
                  <p className="t-secondary text-ink2">
                    Savol bering — yoki pastdagi tugmani bosing. Men sizning bugungi reja, kartalar,
                    xatolar va prognozni ko‘rib turibman va ilovani o‘zim o‘zgartira olaman.
                  </p>
                  <div className="mt-3 space-y-2">
                    {CHIPS.map((c) => (
                      <button
                        key={c}
                        onClick={() => void send(c)}
                        className="tap w-full rounded-[13px] border border-hairline bg-card px-3.5 py-2.5 text-left text-[13.5px] font-medium text-ink active:bg-inset"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pb-2">
                  {messages.map((m) => (
                    <Bubble key={m.id} message={m} />
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-hairline bg-card px-4 pb-safe pt-3">
              <div className="flex items-end gap-2 pb-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void send(draft)
                    }
                  }}
                  placeholder="AI Ustozdan so‘rang…"
                  aria-label="AI Ustozga savol"
                  className="t-body min-h-[44px] flex-1 rounded-full bg-inset px-4 text-ink placeholder:text-ink3 focus:outline-none"
                />
                <button
                  onClick={() => void send(draft)}
                  disabled={busy || !draft.trim()}
                  aria-label="Yuborish"
                  className={cx(
                    'tap grid h-11 w-11 shrink-0 place-items-center rounded-full',
                    draft.trim() && !busy ? 'bg-accent text-white' : 'bg-inset text-ink3',
                  )}
                >
                  {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.6} />}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

function Bubble({ message }: { message: Message }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[86%] rounded-[18px] rounded-br-[6px] bg-accent px-3.5 py-2.5 text-[14px] leading-[20px] text-white">
          {message.text}
        </p>
      </div>
    )
  }

  if (message.pending) {
    return (
      <div className="flex items-center gap-2 text-ink3">
        <Loader2 size={14} className="animate-spin" />
        <span className="t-caption">o‘ylayapti…</span>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="max-w-[92%] rounded-[18px] rounded-bl-[6px] bg-inset px-3.5 py-2.5">
        <p className="whitespace-pre-line text-[14px] leading-[21px] text-ink">{message.text}</p>
        {message.local && <p className="t-caption mt-1.5 text-ink3">Bulut AI javob bermadi — bu ilovadagi raqamlar.</p>}
      </div>

      {message.applied && message.applied.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {message.applied.map((a, i) => (
            <span key={`${a.label}-${i}`} className="chip-blue">
              {a.label}
            </span>
          ))}
        </div>
      )}

      {message.quiz && <QuizBlock questions={message.quiz} idPrefix={`agent-${message.id}`} compact />}
    </div>
  )
}
