import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, Check, CloudOff, Copy, Cpu, Eye, FileText, History, Loader2, MapPin, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { cx } from './ui'
import { QuizBlock } from './QuizBlock'
import { RegistrarCard } from './RegistrarCard'
import { ComposerAttach, filesToAttachments, toPayload, type LocalAttachment } from './ComposerAttach'
import {
  agentChat,
  cloudAvailable,
  CloudError,
  deleteThread,
  listThreads,
  openThread,
  uploadFile,
  useCloud,
  type AgentAction,
  type AgentThread,
  type GuideQuizItem,
} from '../lib/api'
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
  /** what was attached to this turn, for the chip row under the bubble */
  files?: { name: string; kind: string }[]
  /** which engine answered, shown so the learner knows what read the photo */
  engine?: string
  vision?: boolean
  parse?: string | null
  /** the server refused because the AI allowance is spent — the bubble carries the referral link */
  quota?: boolean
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
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center md:hidden"
          style={{ bottom: lift ? 'calc(var(--safe-bottom) + 142px)' : 'calc(var(--safe-bottom) + 70px)' }}
        >
          <div className="flex w-full max-w-[560px] justify-center bg-gradient-to-t from-canvas from-45% via-canvas/85 to-transparent pb-1.5 pt-16">
            <button
              onClick={onOpen}
              aria-label="AI Ustoz"
              className="tap pointer-events-auto flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-semibold text-canvas shadow-pill"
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
  const cloud = useCloud()
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState<LocalAttachment[]>([])
  const [files, setFiles] = useState<Map<string, File>>(new Map())
  const [attachNote, setAttachNote] = useState('')
  const [threadId, setThreadId] = useState<string | null>(null)
  const [threads, setThreads] = useState<AgentThread[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [loadingThread, setLoadingThread] = useState(false)
  const [vaultNote, setVaultNote] = useState('')
  const [registrar, setRegistrar] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const scroller = useRef<HTMLDivElement | null>(null)

  const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)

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

  /* Opening the drawer once loads the learner's conversations; the newest one opens by itself. */
  useEffect(() => {
    if (!open || !signedIn) return
    let alive = true
    void (async () => {
      const list = await listThreads()
      if (!alive) return
      setThreads(list)
      if (!threadId && list.length > 0) {
        const first = list[0]
        setLoadingThread(true)
        const opened = await openThread(first.id)
        if (!alive) return
        setLoadingThread(false)
        if (opened) {
          setThreadId(opened.thread.id)
          setMessages(
            opened.messages.map((m, i) => ({
              id: seq + i,
              role: m.role,
              text: m.content,
              engine: m.engine || undefined,
              files: (m.files ?? []).map((name) => ({ name, kind: /pdf$/i.test(name) ? 'pdf' : 'file' })),
            })),
          )
          seq += opened.messages.length + 1
        }
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, signedIn])

  const newChat = () => {
    setThreadId(null)
    setMessages([])
    setHistoryOpen(false)
    setItems([])
    setAttachNote('')
  }

  const switchThread = async (id: string) => {
    if (busy || id === threadId) {
      setHistoryOpen(false)
      return
    }
    setLoadingThread(true)
    setHistoryOpen(false)
    const opened = await openThread(id)
    setLoadingThread(false)
    if (!opened) return
    setThreadId(opened.thread.id)
    setMessages(
      opened.messages.map((m, i) => ({
        id: seq + i,
        role: m.role,
        text: m.content,
        engine: m.engine || undefined,
        files: (m.files ?? []).map((name) => ({ name, kind: /pdf$/i.test(name) ? 'pdf' : 'file' })),
      })),
    )
    seq += opened.messages.length + 1
  }

  const removeThread = async (id: string) => {
    const ok = await deleteThread(id)
    if (!ok) return
    setThreads((t) => t.filter((x) => x.id !== id))
    if (id === threadId) {
      setThreadId(null)
      setMessages([])
    }
  }

  const addFiles = (list: File[]) => {
    const { items: next, error } = filesToAttachments(list, items)
    if (error) {
      setAttachNote(error)
      return
    }
    setAttachNote(next.some((n) => n.error) ? 'Ba’zi fayllar qabul qilinmadi.' : '')
    setItems((prev) => [...prev, ...next])
    setFiles((prev) => {
      const map = new Map(prev)
      next.forEach((n, i) => map.set(n.id, list[i]!))
      return map
    })
  }

  const removeFile = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
    setFiles((prev) => {
      const map = new Map(prev)
      map.delete(id)
      return map
    })
  }

  const send = async (raw: string) => {
    const text = raw.trim()
    const ready = items.filter((i) => !i.error)
    if ((!text && ready.length === 0) || busy) return
    setDraft('')
    setHistoryOpen(false)
    const userMsg: Message = {
      id: seq++,
      role: 'user',
      text: text || '📎 ' + ready.map((i) => i.name).join(', '),
      files: ready.map((i) => ({ name: i.name, kind: i.kind })),
    }
    const pendingId = seq++
    setMessages((m) => [...m, userMsg, { id: pendingId, role: 'agent', text: '', pending: true }])
    setBusy(true)
    const attachments = await toPayload(ready, files)

    /* Study files also land in the account's 1 GB vault, so they can be reopened days later. */
    if (signedIn) {
      let saved = 0
      for (const item of ready) {
        const file = files.get(item.id)
        if (!file) continue
        try {
          await uploadFile(file, item.name, 'ai')
          saved += 1
        } catch {
          /* the vault is a convenience here — the AI turn still goes through */
        }
      }
      setVaultNote(saved > 0 ? `${saved} fayl 1 GB xotirangizga saqlandi` : '')
    }

    setItems([])
    setFiles(new Map())
    setAttachNote('')

    const history = messages
      .filter((m) => !m.pending)
      .slice(-6)
      .map((m) => ({ role: (m.role === 'agent' ? 'agent' : 'user') as 'agent' | 'user', content: m.text }))

    const finish = (patch: Partial<Message>) =>
      setMessages((m) => m.map((x) => (x.id === pendingId ? { ...x, pending: false, ...patch } : x)))

    try {
      const res = await agentChat({
        message: text || 'Faylni o‘qing va tushuntiring.',
        appContext: buildAppContext(screen, active),
        history,
        attachments,
        engine: s.engine,
        threadId,
        screen,
      })
      if (res.threadId) {
        setThreadId(res.threadId)
        void listThreads().then(setThreads)
      }
      const { applied, quiz } = applyAgentActions(res.actions as AgentAction[])
      finish({ text: res.reply, applied, quiz, engine: res.engine, vision: res.vision, parse: res.documentParse })
    } catch (error) {
      // A spent allowance is not a network failure: say exactly what to do next, with the link.
      if (error instanceof CloudError && error.code === 'ai_credits_exhausted') {
        finish({
          text:
            (error.payload?.message as string) ||
            "Bugungi AI Ustoz limiti tugadi. Do‘stingizni taklif qiling (+25 kredit) yoki shaxsiy API kalitingizni qo‘shing.",
          quota: true,
          engine: 'limit',
        })
      } else {
        finish({ text: localAnswer(), local: true })
      }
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
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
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
              <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-dot" />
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
                {cloud.credits && (
                  <span className={cx('num', cloud.credits.unlimited ? 'chip-good' : cloud.credits.remaining > 0 ? 'chip-grey' : 'chip-bad')} data-testid="agent-credits">
                    <Sparkles size={10} /> {cloud.credits.unlimited ? '∞' : cloud.credits.remaining}
                  </span>
                )}
                <span className="chip-blue num">
                  prognoz {context.forecast.center}
                </span>
                {!cloudAvailable && (
                  <span className="chip-grey flex items-center gap-1">
                    <CloudOff size={11} /> oflayn
                  </span>
                )}
              </div>

              {/* new chat + the learner's recent conversations */}
              <div className="mt-3 flex items-center gap-1.5">
                <button
                  onClick={newChat}
                  data-testid="agent-new-chat"
                  className="tap flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[12.5px] font-semibold text-white"
                >
                  <Plus size={14} strokeWidth={2.6} /> Yangi suhbat
                </button>
                <button
                  onClick={() => {
                    const link = cloud.referralLink
                    if (!link) return
                    void navigator.clipboard
                      .writeText(link)
                      .then(() => {
                        setLinkCopied(true)
                        window.setTimeout(() => setLinkCopied(false), 1600)
                      })
                      .catch(() => undefined)
                  }}
                  data-testid="agent-referral"
                  className="tap flex items-center gap-1 rounded-full border border-hairline bg-card px-2.5 py-1.5 text-[12px] font-semibold text-ink2"
                >
                  {linkCopied ? <Check size={12} className="text-good" /> : <Copy size={12} />} +25 taklif
                </button>
                <button
                  onClick={() => setRegistrar((v) => !v)}
                  aria-expanded={registrar}
                  data-testid="agent-registrar"
                  className={cx(
                    'tap flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold',
                    registrar ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                  )}
                >
                  <MapPin size={13} /> Ro‘yxatdan o‘tish
                </button>
                <button
                  onClick={() => setHistoryOpen((v) => !v)}
                  aria-expanded={historyOpen}
                  data-testid="agent-history"
                  className={cx(
                    'tap flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold',
                    historyOpen ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                  )}
                >
                  <History size={14} /> So‘nggi suhbatlar
                  {threads.length > 0 ? <span className="num opacity-70">{threads.length}</span> : null}
                </button>
              </div>

              {registrar && (
                <div className="mt-3 max-h-[46dvh] overflow-y-auto overscroll-contain">
                  <RegistrarCard compact />
                </div>
              )}

              <AnimatePresence>
                {historyOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 max-h-[232px] overflow-y-auto overscroll-contain rounded-[14px] border border-hairline bg-card">
                      {!signedIn ? (
                        <p className="t-caption px-3 py-3 text-ink3">
                          Suhbatlar tarixi hisobingizda saqlanadi — kirganingizda shu yerda ko‘rinadi.
                        </p>
                      ) : threads.length === 0 ? (
                        <p className="t-caption px-3 py-3 text-ink3">Hozircha suhbat yo‘q. Birinchi savolingiz shu yerda saqlanadi.</p>
                      ) : (
                        threads.map((t, i) => (
                          <div
                            key={t.id}
                            className={cx(
                              'flex items-center gap-2 px-3 py-2',
                              i > 0 && 'border-t border-hairline',
                              t.id === threadId && 'bg-accentSoft/60',
                            )}
                          >
                            <button
                              onClick={() => void switchThread(t.id)}
                              className="min-w-0 flex-1 text-left"
                              data-testid={`agent-thread-${t.id}`}
                            >
                              <span className="t-secondary block truncate font-semibold text-ink">{t.title}</span>
                              <span className="t-caption block text-ink3">
                                {whenText(t.updatedAt)} · {t.messageCount} xabar
                              </span>
                            </button>
                            <button
                              onClick={() => void removeThread(t.id)}
                              aria-label={`${t.title} suhbatini o‘chirish`}
                              className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink3"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div ref={scroller} className="mt-3 flex-1 overflow-y-auto overscroll-contain px-6 pb-2">
              {loadingThread ? (
                <div className="flex items-center gap-2 py-6 text-ink3">
                  <Loader2 size={14} className="animate-spin" />
                  <span className="t-caption">suhbat yuklanmoqda…</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="pt-2">
                  <p className="t-secondary text-ink2">
                    Savol bering, rasm yoki PDF biriktiring — men bugungi reja, kartalar, xatolar va
                    prognozni ko‘rib turibman, ilovani o‘zim o‘zgartira olaman. Suratga olingan
                    mashq varaqasini ham tekshira olaman.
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
              <ComposerAttach
                items={items}
                onAdd={addFiles}
                onRemove={removeFile}
                onError={setAttachNote}
                disabled={busy}
              >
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
                  disabled={busy || (!draft.trim() && items.length === 0)}
                  aria-label="Yuborish"
                  className={cx(
                    'tap grid h-11 w-11 shrink-0 place-items-center rounded-full',
                    draft.trim() && !busy ? 'bg-accent text-white' : 'bg-inset text-ink3',
                  )}
                >
                  {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.6} />}
                </button>
              </ComposerAttach>
              {attachNote && <p className="t-caption pb-2 text-warn">{attachNote}</p>}
              {vaultNote && (
                <p className="t-caption flex items-center gap-1 pb-2 text-good">
                  <FileText size={11} /> {vaultNote}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

function whenText(ts: number): string {
  const d = new Date(ts)
  const today = new Date()
  const same = d.toDateString() === today.toDateString()
  if (same) return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })
}

function Bubble({ message }: { message: Message }) {
  const cloud = useCloud()
  const [copied, setCopied] = useState(false)
  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end gap-1">
        {message.files && message.files.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1">
            {message.files.map((f, i) => (
              <span key={`${f.name}-${i}`} className="chip bg-accent/15 text-accent">
                {f.kind === 'image' ? 'rasm' : f.kind === 'pdf' ? 'PDF' : 'fayl'} · {f.name}
              </span>
            ))}
          </div>
        )}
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

      {message.quota && (
        <div className="max-w-[92%] rounded-[14px] border border-bad/30 bg-badSoft p-3" data-testid="agent-quota">
          <div className="flex items-center gap-1.5">
            <span className="t-caption font-bold text-bad">AI limiti tugadi</span>
            <span className="chip-bad num">+25 / do‘st</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 rounded-[10px] bg-card px-2.5 py-2">
            <span className="t-caption min-w-0 flex-1 truncate text-ink2" lang="ko">
              {cloud.referralLink || 'Profil → taklif havolasi'}
            </span>
            <button
              type="button"
              onClick={() => {
                const link = cloud.referralLink
                if (!link) return
                void navigator.clipboard
                  .writeText(link)
                  .then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1600)
                  })
                  .catch(() => undefined)
              }}
              aria-label="Taklif havolasini nusxalash"
              data-testid="agent-quota-copy"
              className={cx('tap grid h-7 w-7 place-items-center rounded-full', copied ? 'bg-good text-white' : 'bg-inset text-accent')}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </div>
          <p className="t-caption mt-1.5 text-ink2">
            Yoki Profil → «AI va kalit» da o‘z API kalitingizni saqlang — AI cheksiz va bepul ishlaydi.
          </p>
        </div>
      )}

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

      {message.engine && !message.local && (
        <p className="flex items-center gap-1.5 pl-1 text-[10px] font-medium text-ink3">
          <Cpu size={10} />
          {message.engine === 'gemini'
            ? 'Gemini'
            : message.engine === 'upstage'
              ? 'Upstage Solar'
              : message.engine === 'workers_ai'
                ? 'Workers AI'
                : message.engine === 'openrouter'
                  ? 'OpenRouter'
                  : message.engine}
          {message.vision ? (
            <>
              <Eye size={10} /> rasm o‘qildi
            </>
          ) : null}
          {message.parse ? (
            <>
              <FileText size={10} /> Document Parse
            </>
          ) : null}
        </p>
      )}
    </div>
  )
}
