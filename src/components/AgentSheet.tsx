import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowUp,
  Camera,
  Check,
  Copy,
  Cpu,
  Eye,
  FileText,
  History,
  Loader2,
  PanelLeft,
  Paperclip,
  Plus,
  SquarePen,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { cx } from './ui'
import { QuizBlock } from './QuizBlock'
import {
  ACCEPT_FILES,
  ACCEPT_IMAGES,
  filesToAttachments,
  toPayload,
  type LocalAttachment,
} from './ComposerAttach'
import {
  agentChat,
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
import { useApp } from '../lib/store'
import { pick, useUiLang } from '../lib/i18n'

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
  /** pages the answer was grounded on (live web search) */
  sources?: { title: string; url: string }[]
}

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
              data-testid="agent-button"
              aria-label="AI Ustoz"
              className="tap pointer-events-auto flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-semibold text-canvas shadow-pill"
            >
              <Zap size={14} className="text-[#8FC2FF]" strokeWidth={2.2} />
              AI Ustoz
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * AI Ustoz — the in-app study assistant, in the clean ChatGPT / Claude chat layout:
 *
 *   1. one 52px header: history (PanelLeft) · AI Ustoz + compact credits · new chat (SquarePen) + close
 *   2. slide-over Recent Chats drawer grouped Today / Previous 7 days / Older, each row with a
 *      per-chat delete (DELETE /api/agent/conversations/:id, scoped to the signed-in user)
 *   3. calm empty state: the accent mark, one short prompt and three wrapped prompt chips
 *   4. borderless assistant prose and a unified rounded-3xl pill composer: camera + attach on the
 *      left, a ≥16px auto-growing textarea, and the ↑ send button on the right.
 *
 * The backend keeps AI Ustoz wired to the learner's live Bugun plan, track, mistakes, cards and exam
 * schedule, and answers open-world questions through Gemini live Google Search grounding.
 */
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
  const uiLang = useUiLang()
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
  const scroller = useRef<HTMLDivElement | null>(null)
  const taRef = useRef<HTMLTextAreaElement | null>(null)
  const cameraRef = useRef<HTMLInputElement | null>(null)
  const uploadRef = useRef<HTMLInputElement | null>(null)

  const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)

  const chips = useMemo(
    () => [
      pick('Bugun nimani takrorlay?', 'What should I review today?'),
      pick('Xatolarimni tahlil qil', 'Analyze my mistakes'),
      pick('3 ta yangi kartochka yarat', 'Create 3 new flashcards'),
    ],
    [uiLang],
  )

  const chatGroups = useMemo(() => {
    const now = new Date()
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const weekStart = startToday - 7 * 86400_000
    const groups: { key: 'today' | 'week' | 'older'; label: string; items: AgentThread[] }[] = [
      { key: 'today', label: pick('Bugun', 'Today'), items: [] },
      { key: 'week', label: pick('Oxirgi 7 kun', 'Previous 7 days'), items: [] },
      { key: 'older', label: pick('Eski', 'Older'), items: [] },
    ]
    for (const t of threads) {
      const ts = t.updatedAt || t.createdAt || 0
      if (ts >= startToday) groups[0].items.push(t)
      else if (ts >= weekStart) groups[1].items.push(t)
      else groups[2].items.push(t)
    }
    return groups.filter((g) => g.items.length > 0)
  }, [threads, uiLang])

  useEffect(() => {
    if (!open) return
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, open, busy])

  // Auto-grow the composer textarea up to 4 lines (112px).
  useEffect(() => {
    const el = taRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`
  }, [draft, open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (historyOpen) setHistoryOpen(false)
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose, historyOpen])

  // Opening the sheet loads the learner's recent chats into the slide-over drawer.
  useEffect(() => {
    if (!open || !signedIn) return
    let alive = true
    void (async () => {
      const list = await listThreads()
      if (alive) setThreads(list)
    })()
    return () => {
      alive = false
    }
  }, [open, signedIn])

  const newChat = () => {
    if (busy) return
    setThreadId(null)
    setMessages([])
    setHistoryOpen(false)
    setItems([])
    setAttachNote('')
    setDraft('')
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

  /** Optimistic delete: the row leaves at once and comes back only if the server rejects. */
  const removeThread = async (id: string) => {
    const prev = threads
    setThreads((t) => t.filter((x) => x.id !== id))
    if (id === threadId) {
      setThreadId(null)
      setMessages([])
    }
    const ok = await deleteThread(id)
    if (!ok) setThreads(prev)
  }

  const addFiles = (list: File[]) => {
    if (!list.length) return
    const { items: next, error } = filesToAttachments(list, items)
    if (error) {
      setAttachNote(error)
      return
    }
    setAttachNote(next.some((n) => n.error) ? pick('Ba’zi fayllar qabul qilinmadi.', 'Some files were not accepted.') : '')
    const mapping = new Map(files)
    next.forEach((n, i) => {
      if (list[i]) mapping.set(n.id, list[i]!)
    })
    setItems((prev) => [...prev, ...next])
    setFiles(mapping)
    if (cameraRef.current) cameraRef.current.value = ''
    if (uploadRef.current) uploadRef.current.value = ''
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
      text: text || ready.map((i) => i.name).join(', '),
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
      setVaultNote(saved > 0 ? pick(`${saved} fayl 1 GB xotirangizga saqlandi`, `${saved} file(s) saved to your 1 GB storage`) : '')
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
        message: text || pick('Faylni o‘qing va tushuntiring.', 'Read the file and explain it.'),
        appContext: buildAppContext(screen, active),
        history,
        attachments,
        engine: s.engine,
        threadId,
        screen,
        lang: s.uiLang,
      })
      if (res.threadId) {
        setThreadId(res.threadId)
        void listThreads().then(setThreads)
      }
      const { applied, quiz } = applyAgentActions(res.actions as AgentAction[])
      finish({
        text: res.reply,
        applied,
        quiz,
        engine: res.engine,
        vision: res.vision,
        parse: res.documentParse,
        sources: res.sources,
      })
    } catch (error) {
      // A spent allowance is not a network failure: say exactly what to do next, with the link.
      if (error instanceof CloudError && error.code === 'ai_credits_exhausted') {
        finish({
          text:
            (error.payload?.message as string) ||
            pick(
              "Bugungi AI Ustoz limiti tugadi. Do‘stingizni taklif qiling (+25 kredit) yoki shaxsiy API kalitingizni qo‘shing.",
              "Today's AI Ustoz allowance is used up. Invite a friend (+25 credits) or add your own API key.",
            ),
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

  const canSend = !busy && (draft.trim().length > 0 || items.some((i) => !i.error))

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
            className="relative flex w-full max-w-[560px] flex-col overflow-hidden rounded-t-[28px] bg-canvas shadow-lift"
            style={{ height: 'min(92dvh, 780px)' }}
            data-testid="agent-sheet"
          >
            {/* 1-row 52px header — history · title + credits · new chat + close */}
            <header className="grid h-[52px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-1 border-b border-hairline px-1.5">
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  data-testid="agent-history"
                  aria-label={pick('So‘nggi suhbatlar', 'Recent chats')}
                  aria-expanded={historyOpen}
                  aria-controls="agent-history-drawer"
                  onClick={() => {
                    setHistoryOpen((v) => {
                      const next = !v
                      if (next && signedIn) void listThreads().then(setThreads)
                      return next
                    })
                  }}
                  className="tap grid h-11 w-11 place-items-center rounded-full text-ink2 active:bg-inset"
                >
                  <PanelLeft size={20} />
                </button>
              </div>
              <div className="flex min-w-0 items-center justify-center gap-1.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-white" aria-hidden>
                  <Zap size={11} strokeWidth={2.4} />
                </span>
                <span className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">AI Ustoz</span>
                {cloud.credits && (
                  <span
                    className={cx(
                      'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-[2px] text-[10.5px] font-semibold leading-[14px]',
                      cloud.credits.unlimited
                        ? 'bg-goodSoft text-good'
                        : cloud.credits.remaining > 0
                          ? 'bg-inset text-ink2'
                          : 'bg-badSoft text-bad',
                    )}
                    title={cloud.credits.unlimited ? 'Shaxsiy API kalit — cheksiz' : 'Bugungi AI kredit'}
                    data-testid="agent-credits"
                  >
                    <Zap size={9} className="shrink-0 text-accent" />
                    <span className="num">{cloud.credits.unlimited ? '∞' : cloud.credits.remaining}</span>{' '}
                    {pick('kredit', 'credits')}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={newChat}
                  data-testid="agent-new-chat"
                  aria-label={pick('Yangi suhbat', 'New chat')}
                  title={pick('Yangi suhbat', 'New chat')}
                  className="tap grid h-11 w-11 place-items-center rounded-full text-ink2 active:bg-inset"
                >
                  <SquarePen size={19} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  data-testid="agent-close"
                  aria-label={pick('Yopish', 'Close')}
                  title={pick('Yopish', 'Close')}
                  className="tap grid h-11 w-11 place-items-center rounded-full text-ink2 active:bg-inset"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            {/* slide-over recent chats drawer */}
            {historyOpen && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={pick('Yopish', 'Close')}
                  className="absolute inset-0 z-20 bg-black/40"
                  onClick={() => setHistoryOpen(false)}
                />
                <aside
                  id="agent-history-drawer"
                  aria-label={pick('So‘nggi suhbatlar', 'Recent chats')}
                  data-testid="agent-history-list"
                  className="absolute inset-y-0 left-0 z-30 flex w-[86%] max-w-[320px] flex-col border-r border-hairline bg-card shadow-lift"
                >
                  <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-hairline pl-4 pr-1.5">
                    <span className="truncate text-[15px] font-semibold text-ink">{pick('So‘nggi suhbatlar', 'Recent chats')}</span>
                    <button
                      type="button"
                      aria-label={pick('Yopish', 'Close')}
                      onClick={() => setHistoryOpen(false)}
                      className="tap grid h-11 w-11 place-items-center rounded-full text-ink2 active:bg-inset"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  {!signedIn ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center" data-testid="agent-history-empty">
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-inset text-ink3">
                        <History size={18} />
                      </span>
                      <p className="t-secondary text-ink2">
                        {pick(
                          'Suhbatlar tarixi hisobingizda saqlanadi — kirganingizda shu yerda ko‘rinadi.',
                          'Your chat history is saved to your account — sign in and it appears here.',
                        )}
                      </p>
                    </div>
                  ) : threads.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center" data-testid="agent-history-empty">
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-inset text-ink3">
                        <History size={18} />
                      </span>
                      <p className="t-secondary text-ink2">
                        {pick('Hozircha suhbat yo‘q.', 'No chats yet.')}
                      </p>
                    </div>
                  ) : (
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
                      {chatGroups.map((g) => (
                        <div key={g.key} className="mb-2" data-testid={`agent-group-${g.key}`}>
                          <div className="t-caption px-2 pb-1 pt-2 font-semibold text-ink3">{g.label}</div>
                          <div className="space-y-0.5">
                            {g.items.map((t) => (
                              <div
                                key={t.id}
                                className={cx('flex items-center gap-0.5 rounded-[14px]', t.id === threadId && 'bg-accentSoft')}
                              >
                                <button
                                  type="button"
                                  data-testid={`agent-thread-${t.id}`}
                                  onClick={() => void switchThread(t.id)}
                                  className="tap flex min-h-[52px] min-w-0 flex-1 items-center gap-2 rounded-[14px] px-2.5 py-1.5 text-left active:bg-inset"
                                >
                                  <span className="min-w-0 flex-1">
                                    <span
                                      className={cx(
                                        'block truncate text-[14px] font-medium leading-[20px]',
                                        t.id === threadId ? 'text-accent' : 'text-ink',
                                      )}
                                    >
                                      {t.title}
                                    </span>
                                    <span className="num t-caption mt-0.5 block text-ink3">{whenText(t.updatedAt)}</span>
                                  </span>
                                  {loadingThread && t.id === threadId ? <Loader2 size={12} className="animate-spin text-ink3" /> : null}
                                </button>
                                <button
                                  type="button"
                                  data-testid={`agent-delete-${t.id}`}
                                  aria-label={`${pick('O‘chirish', 'Delete')} · ${t.title}`}
                                  title={pick('O‘chirish', 'Delete')}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void removeThread(t.id)
                                  }}
                                  className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink3 active:text-bad"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>
              </>
            )}

            {/* messages — clean Claude/ChatGPT canvas */}
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-testid="agent-messages">
              {loadingThread && messages.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-ink3">
                  <Loader2 size={14} className="animate-spin" />
                  <span className="t-caption">{pick('suhbat yuklanmoqda…', 'loading chat…')}</span>
                </div>
              ) : messages.length === 0 ? (
                <div
                  className="flex min-h-full flex-col items-center justify-center px-5 py-8 text-center"
                  data-testid="agent-empty"
                >
                  <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-accent text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)]">
                    <Zap size={22} strokeWidth={2.2} />
                  </span>
                  <p className="max-w-[300px] text-[19px] font-semibold leading-[26px] tracking-[-0.015em] text-ink">
                    {pick('Bugun nimani o‘rganamiz?', 'What would you like to practice today?')}
                  </p>
                  <div className="mt-6 flex w-full max-w-[420px] flex-wrap items-stretch justify-center gap-2" data-testid="agent-quick">
                    {chips.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => void send(c)}
                        disabled={busy}
                        className="tap min-h-[44px] max-w-full rounded-full border border-hairline bg-card px-3.5 py-2 text-[13px] font-medium leading-[18px] text-ink2 active:bg-inset disabled:opacity-50"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mx-auto flex w-full max-w-[680px] flex-col gap-4 px-4 py-4">
                  {messages.map((m) => (
                    <Bubble key={m.id} message={m} />
                  ))}
                </div>
              )}
            </div>

            {/* unified rounded-3xl pill composer — camera + attach on the left, ↑ send on the right */}
            <div
              className="shrink-0 px-3 pt-1"
              style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
            >
              {vaultNote && (
                <p className="t-caption mb-1.5 flex items-center gap-1 px-1 text-good">
                  <FileText size={11} /> {vaultNote}
                </p>
              )}
              {attachNote && <p className="t-caption mb-1.5 px-1 text-warn">{attachNote}</p>}
              <div
                className="rounded-3xl border border-hairline bg-card px-1.5 pb-1.5 pt-1 focus-within:border-accent"
                data-testid="agent-composer"
              >
                {items.length > 0 && (
                  <ul data-testid="agent-attach-list" className="flex min-w-0 flex-wrap items-center gap-1.5 px-1.5 pb-1 pt-1">
                    {items.map((a) => (
                      <li key={a.id} data-testid="agent-attach-chip" data-kind={a.kind} className="min-w-0 max-w-full">
                        <span className={cx('chip max-w-full gap-1.5', a.error ? 'chip-bad' : a.kind === 'image' ? 'chip-blue' : 'chip-grey')}>
                          {a.previewUrl ? (
                            <img src={a.previewUrl} alt="" loading="lazy" decoding="async" className="h-5 w-5 rounded-[5px] object-cover" />
                          ) : a.kind === 'pdf' ? (
                            <FileText size={12} />
                          ) : (
                            <Paperclip size={12} />
                          )}
                          <span className="max-w-[120px] truncate">{a.name}</span>
                          <button
                            type="button"
                            aria-label={`Olib tashlash: ${a.name}`}
                            data-testid="agent-attach-remove"
                            onClick={() => removeFile(a.id)}
                            className="ml-0.5 grid h-4 w-4 place-items-center rounded-full"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <textarea
                  ref={taRef}
                  value={draft}
                  data-testid="agent-input"
                  rows={1}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.shiftKey) return
                    if (e.nativeEvent.isComposing) return
                    const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
                    if (coarse) return
                    e.preventDefault()
                    void send(draft)
                  }}
                  placeholder={pick('AI Ustozdan so‘rang…', 'Ask AI Ustoz anything…')}
                  aria-label={pick('AI Ustozga savol', 'Question for AI Ustoz')}
                  className="block max-h-[112px] min-h-[44px] w-full resize-none bg-transparent px-3 pb-1 pt-2.5 text-[16px] leading-[22px] text-ink placeholder:text-ink3 focus:outline-none"
                />
                <div className="flex items-center gap-0.5 px-0.5">
                  <button
                    type="button"
                    data-testid="agent-camera"
                    aria-label={pick('Kamera', 'Camera')}
                    title={pick('Kamera', 'Camera')}
                    disabled={busy}
                    onClick={() => cameraRef.current?.click()}
                    className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset disabled:opacity-40"
                  >
                    <Camera size={19} />
                  </button>
                  <button
                    type="button"
                    data-testid="agent-attach"
                    aria-label={pick('Fayl yoki rasm biriktirish', 'Attach a file or photo')}
                    title={pick('Fayl yoki rasm biriktirish', 'Attach a file or photo')}
                    disabled={busy}
                    onClick={() => uploadRef.current?.click()}
                    className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset disabled:opacity-40"
                  >
                    <Plus size={20} strokeWidth={2.2} />
                  </button>
                  <input
                    ref={cameraRef}
                    type="file"
                    aria-label="Rasmga olish"
                    tabIndex={-1}
                    accept={ACCEPT_IMAGES}
                    capture="environment"
                    className="fixed -left-[100vw] top-0 h-px w-px opacity-0"
                    data-testid="agent-attach-camera"
                    onChange={(e) => addFiles(e.target.files ? [...e.target.files] : [])}
                  />
                  <input
                    ref={uploadRef}
                    type="file"
                    aria-label="Fayl yuklash"
                    tabIndex={-1}
                    multiple
                    accept={`${ACCEPT_IMAGES},${ACCEPT_FILES}`}
                    className="fixed -left-[100vw] top-0 h-px w-px opacity-0"
                    data-testid="agent-attach-library"
                    onChange={(e) => addFiles(e.target.files ? [...e.target.files] : [])}
                  />
                  <span className="flex-1" />
                  <button
                    type="button"
                    onClick={() => void send(draft)}
                    disabled={!canSend}
                    data-testid="agent-send"
                    aria-label={pick('Yuborish', 'Send')}
                    title={pick('Yuborish', 'Send')}
                    className={cx(
                      'tap grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors',
                      canSend ? 'bg-accent text-white' : 'bg-inset text-ink3',
                    )}
                  >
                    {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={19} strokeWidth={2.2} />}
                  </button>
                </div>
              </div>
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
      <div className="flex flex-col items-end gap-1" data-testid="agent-msg-user">
        {message.files && message.files.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1">
            {message.files.map((f, i) => (
              <span key={`${f.name}-${i}`} className="chip bg-accent/15 text-accent">
                {f.kind === 'image' ? 'rasm' : f.kind === 'pdf' ? 'PDF' : 'fayl'} · {f.name}
              </span>
            ))}
          </div>
        )}
        <p className="max-w-[85%] rounded-2xl bg-accent px-3.5 py-2.5 text-[15px] font-medium leading-[22px] text-white">
          {message.text}
        </p>
      </div>
    )
  }

  if (message.pending) {
    return (
      <div className="flex items-center gap-2 py-1 text-ink2" data-testid="agent-thinking">
        <Loader2 size={14} className="animate-spin" />
        <span className="t-caption">{pick('o‘ylayapti…', 'thinking…')}</span>
      </div>
    )
  }

  const copy = () => {
    try {
      void navigator.clipboard.writeText(message.text).then(() => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      })
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="flex flex-col items-start" data-testid="agent-msg-agent">
      <div className="w-full">
        <p className="whitespace-pre-line text-[15px] leading-[24px] text-ink" data-testid="agent-reply">{message.text}</p>
        <div className="mt-1 flex min-h-[40px] items-center gap-1">
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? pick('Nusxalandi', 'Copied') : pick('Nusxalash', 'Copy')}
            title={copied ? pick('Nusxalandi', 'Copied') : pick('Nusxalash', 'Copy')}
            className="tap grid h-10 w-10 place-items-center rounded-full text-ink3 active:text-ink"
          >
            {copied ? <Check size={15} className="text-accent" /> : <Copy size={15} />}
          </button>
          {message.local && <p className="t-caption text-ink3">{pick('Bulut AI javob bermadi — bu ilovadagi raqamlar.', 'Cloud AI did not answer — this comes from the app.')}</p>}
        </div>
      </div>

      {message.quota && (
        <div className="w-full max-w-[440px] rounded-2xl border border-bad/30 bg-badSoft p-3" data-testid="agent-quota">
          <div className="flex items-center gap-1.5">
            <span className="t-caption font-bold text-bad">{pick('AI limiti tugadi', 'AI allowance used up')}</span>
            <span className="chip-bad num">+25 / {pick('do‘st', 'friend')}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 rounded-[10px] bg-card px-2.5 py-2">
            <span className="t-caption min-w-0 flex-1 truncate text-ink2" lang="ko">
              {cloud.referralLink || pick('Profil → taklif havolasi', 'Profile → referral link')}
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
              aria-label={pick('Taklif havolasini nusxalash', 'Copy referral link')}
              data-testid="agent-quota-copy"
              className={cx('tap grid h-7 w-7 place-items-center rounded-full', copied ? 'bg-good text-white' : 'bg-inset text-accent')}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </div>
          <p className="t-caption mt-1.5 text-ink2">
            {pick(
              'Yoki Profil → «AI va kalit» da o‘z API kalitingizni saqlang — AI cheksiz va bepul ishlaydi.',
              'Or save your own API key in Profile → «AI and key» — AI works unlimited and free.',
            )}
          </p>
        </div>
      )}

      {message.applied && message.applied.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {message.applied.map((a, i) => (
            <span key={`${a.label}-${i}`} className="chip-blue">
              {a.label}
            </span>
          ))}
        </div>
      )}

      {message.quiz && <QuizBlock questions={message.quiz} idPrefix={`agent-${message.id}`} compact />}

      {message.sources && message.sources.length > 0 && (
        <div className="mt-1.5 w-full space-y-1" data-testid="agent-sources">
          {message.sources.map((s, i) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-1.5 text-[11.5px] font-medium text-accent"
            >
              <span className="num shrink-0 text-ink3">[{i + 1}]</span>
              <span className="min-w-0 truncate">{s.title || s.url}</span>
            </a>
          ))}
        </div>
      )}

      {message.engine && !message.local && (
        <p className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-ink3">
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
              <Eye size={10} /> {pick('rasm o‘qildi', 'image read')}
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
