import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, Check, ChevronRight, Headphones, Sparkles, User } from 'lucide-react'
import { LangToggle, cx } from '../components/ui'
import { actions, useApp } from '../lib/store'
import { DIALOGUES, type DialogueReply, type DialogueScenario } from '../data/dialogue'
import { cloudAvailable, dialogueCheck } from '../lib/api'
import { buildDialoguePlaylist } from '../lib/playlist'
import { player } from '../lib/player'

/**
 * KakaoTalk-shaped roleplay: partner bubbles on the left, your bubbles on the
 * right, authored reply chips plus free typing, and a feedback card under every
 * reply. Online, AI Ustoz corrects the Korean; offline the scenario's own
 * author-written guidance does the same job honestly, labelled «qo'llanma».
 */

interface Feedback {
  source: 'guide' | 'ai'
  tone?: 'good' | 'ok' | 'awkward'
  correction_uz: string
  corrected_ko?: string
  natural_ko?: string
  note_uz?: string
}

type Msg =
  | { id: number; role: 'partner'; ko: string; uz: string; live?: boolean }
  | { id: number; role: 'me'; ko: string; uz?: string; feedback?: Feedback; thinking?: boolean }

let seq = 1
const clock = (t: number) =>
  new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

export function Suhbat({ onBack, initialId }: { onBack: () => void; initialId?: string | null }) {
  const s = useApp()
  const opening = initialId ? DIALOGUES.find((d) => d.id === initialId) ?? null : null
  const [scene, setScene] = useState<DialogueScenario | null>(opening)
  const [messages, setMessages] = useState<Msg[]>(
    opening ? [{ id: seq++, role: 'partner', ko: opening.starter_ko, uz: opening.starter_uz }] : [],
  )
  const [turn, setTurn] = useState(0)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [typing, setTyping] = useState(false)
  const [good, setGood] = useState(0)
  const [draft, setDraft] = useState('')
  const scroller = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!scene) return
    actions.setResume({
      route: 'suhbat',
      title_ko: scene.title_ko,
      title_uz: scene.title_uz,
      meta: `Suhbat · ${scene.place_uz}`,
      ref: scene.id,
    })
  }, [scene])

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, scene, busy])

  const start = (sc: DialogueScenario) => {
    setScene(sc)
    setMessages([{ id: seq++, role: 'partner', ko: sc.starter_ko, uz: sc.starter_uz }])
    setTurn(0)
    setDone(false)
    setGood(0)
    setBusy(false)
    setDraft('')
  }

  const listen = () => {
    if (!scene) return
    player.open(buildDialoguePlaylist(s))
  }

  const advanceTo = (i: number, sc: DialogueScenario) =>
    i < sc.turns.length
      ? { ko: sc.turns[i].partner_ko, uz: sc.turns[i].partner_uz, end: false }
      : { ko: sc.close_ko, uz: sc.close_uz, end: true }

  const send = async (reply?: DialogueReply) => {
    if (!scene || busy || done) return
    const text = (reply?.ko ?? draft).trim()
    if (!text) return
    const sc = scene
    setDraft('')
    setBusy(true)

    const myId = seq++
    const localTone: Feedback['tone'] = reply
      ? reply.tone
      : sc.turns[turn]?.expect.some((k) => text.includes(k))
        ? 'good'
        : 'ok'
    const localWhy = reply
      ? reply.why_uz
      : localTone === 'good'
        ? 'Javobingiz bu vaziyatga mos — savolga to‘g‘ridan-to‘g‘ri javob berdingiz.'
        : 'Javob tushunarli. Aniqroq bo‘lishi uchun vaqt, joy yoki sababni qo‘shsangiz yaxshi.'

    setMessages((m) => [
      ...m,
      {
        id: myId,
        role: 'me',
        ko: text,
        uz: reply?.uz,
        feedback: { source: 'guide', tone: localTone, correction_uz: localWhy },
        thinking: cloudAvailable,
      },
    ])

    const typed = !reply
    if (typed) setTyping(true)

    const history = messages
      .slice(-6)
      .map((m) => ({ role: m.role, ko: m.ko }))

    if (!typed) {
      const next = advanceTo(turn + 1, sc)
      setMessages((m) => [...m, { id: seq++, role: 'partner', ko: next.ko, uz: next.uz }])
      if (next.end) setDone(true)
      setTurn((t) => t + 1)
    }

    const ai = cloudAvailable
      ? await Promise.race([
          dialogueCheck({ scene: `${sc.title_ko} (${sc.place_ko})`, level: sc.level_uz, turns: history, reply: text }).catch(
            () => null,
          ),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 12_000)),
        ])
      : null

    setMessages((m) =>
      m.map((x) =>
        x.role === 'me' && x.id === myId
          ? {
              ...x,
              thinking: false,
              feedback:
                ai && ai.ok
                  ? {
                      source: 'ai',
                      tone: localTone,
                      correction_uz: ai.correction_uz,
                      corrected_ko: ai.corrected_ko,
                      natural_ko: ai.natural_ko,
                      note_uz: ai.note_uz,
                    }
                  : x.feedback,
            }
          : x,
      ),
    )

    if (typed) {
      const aiLine = ai && ai.ok && (ai.followup_ko || '').length > 1 ? { ko: ai.followup_ko, uz: ai.followup_uz, end: false } : null
      const next = aiLine ?? advanceTo(turn + 1, sc)
      setMessages((m) => [...m, { id: seq++, role: 'partner', ko: next.ko, uz: next.uz, live: Boolean(aiLine) }])
      if (aiLine ? false : next.end) setDone(true)
      setTurn((t) => t + 1)
      setTyping(false)
    }

    if (localTone === 'good') setGood((g) => g + 1)
    setBusy(false)
  }

  const turnNow = scene?.turns[turn]

  // ── scenario list ────────────────────────────────────────────────────────
  if (!scene) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas">
        <div className="mx-auto w-full max-w-[560px] px-6 pb-32 pt-2">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              aria-label="Orqaga"
              className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className="flex-1" />
            <LangToggle />
          </div>

          <h1 className="t-display mt-2">Suhbat</h1>
          <p className="t-secondary mt-1 text-ink2">
            Chat ko‘rinishida koreyscha mashq — javob yozing, AI Ustoz tuzatadi.
          </p>

          <div className="card mt-5 overflow-hidden">
            {DIALOGUES.map((d, i) => (
              <button
                key={d.id}
                onClick={() => start(d)}
                aria-label={`Suhbat: ${d.title_uz}`}
                className={cx(
                  'tap flex w-full items-center gap-3 px-3 py-3 text-left',
                  i > 0 && 'border-t border-hairline',
                )}
              >
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white"
                  style={{ background: 'linear-gradient(150deg,#2E6DB4 0%,#5E9BE0 100%)' }}
                  aria-hidden
                >
                  <User size={15} strokeWidth={2.1} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-body block truncate font-semibold text-ink" lang="ko">
                    {d.title_ko}
                  </span>
                  <span className="t-secondary block truncate text-ink2">{d.title_uz}</span>
                  <span className="t-caption block truncate text-ink3">{d.level_uz}</span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-ink3" />
              </button>
            ))}
          </div>

          <p className="t-caption mt-4 text-ink3">
            Ssenariylar shu ilova uchun yozilgan. 「한국어 + O‘zbekcha」 tugmasi bilan o‘zbekcha izohlarni
            yopib, koreys do‘stingiz bilan birga mashq qilishingiz mumkin.
          </p>
        </div>
      </div>
    )
  }

  // ── chat ─────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-canvas" data-testid="dialogue-screen">
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-2.5 px-5 pb-2.5 pt-2">
          <button
            onClick={() => {
              setScene(null)
              setTyping(false)
            }}
            aria-label="Orqaga"
            className="tap -ml-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-headline truncate" lang="ko">
              {scene.place_ko}
            </p>
            <p className="t-caption truncate text-ink3">{scene.place_uz}</p>
          </div>
          <button
            onClick={listen}
            aria-label="Suhbatni tinglash"
            className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-accent"
          >
            <Headphones size={16} strokeWidth={2.1} />
          </button>
          <LangToggle compact />
        </header>
        <div className="hairline" />

        <div ref={scroller} className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-3">
          <p className="mx-auto mb-3 w-fit rounded-full bg-inset px-2.5 py-1 text-[10.5px] font-semibold text-ink3">
            Bugun · {scene.title_uz}
          </p>

          {messages.map((m) =>
            m.role === 'partner' ? (
              <div key={m.id} className="mb-3 flex items-start gap-2">
                <span
                  className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-white"
                  style={{ background: 'linear-gradient(150deg,#2E6DB4 0%,#5E9BE0 100%)' }}
                  aria-label={scene.place_ko}
                >
                  <User size={14} strokeWidth={2.1} />
                </span>
                <div className="min-w-0 max-w-[78%]">
                  <div className="rounded-[4px_16px_16px_16px] border border-hairline bg-card px-3.5 py-2.5">
                    <p className="text-[15px] leading-[23px]" lang="ko">
                      {m.ko}
                    </p>
                    {s.bilingual && m.uz ? <p className="t-caption mt-1 text-ink2">{m.uz}</p> : null}
                  </div>
                  {m.live ? (
                    <p className="t-caption mt-1 flex items-center gap-1 text-ink3">
                      <Sparkles size={10} /> AI Ustoz davom ettiradi
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div key={m.id} className="mb-3 flex flex-col items-end">
                <div className="min-w-0 max-w-[80%]">
                  <div className="rounded-[16px_4px_16px_16px] bg-accentSoft px-3.5 py-2.5">
                    <p className="text-[15px] leading-[23px] text-ink" lang="ko">
                      {m.ko}
                    </p>
                    {s.bilingual && m.uz ? <p className="t-caption mt-1 text-ink2">{m.uz}</p> : null}
                  </div>
                  <p className="num mt-1 text-right text-[10px] text-ink3">{clock(Date.now())}</p>
                </div>

                {m.feedback ? <FeedbackCard fb={m.feedback} original={m.ko} /> : null}
                {m.thinking ? (
                  <p className="t-caption mt-1.5 flex items-center gap-1 text-ink3">
                    <Sparkles size={10} /> AI Ustoz tekshiryapti…
                  </p>
                ) : null}
              </div>
            ),
          )}

          {typing ? <TypingBubble /> : null}

          {done ? (
            <div className="card mt-4 p-4" data-testid="dialogue-done">
              <p className="t-micro text-good">SUHBAT TUGADI</p>
              <p className="t-headline mt-1.5">Yaxshi gaplashdingiz</p>
              <p className="t-secondary mt-1 text-ink2">
                {messages.filter((m) => m.role === 'me').length} javob · {good} mos javob · {scene.key_phrase_uz}
              </p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => start(scene)} className="btn-quiet tap flex-1 py-2.5 text-[13.5px]">
                  Yana bir marta
                </button>
                <button onClick={() => setScene(null)} className="btn-primary tap flex-1 py-2.5 text-[13.5px]">
                  Boshqa suhbat
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* composer */}
        {!done ? (
          <div className="border-t border-hairline bg-canvas/95 px-3 pb-safe pt-2">
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-2">
              {(turnNow?.replies ?? []).map((r) => (
                <button
                  key={r.ko}
                  onClick={() => void send(r)}
                  disabled={busy}
                  aria-label={`Javob varianti: ${r.ko}`}
                  className="tap shrink-0 rounded-full border border-hairline bg-card px-3 py-1.5 text-[12px] font-medium text-ink disabled:opacity-50"
                  lang="ko"
                >
                  {r.ko}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2 pb-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void send()
                }}
                aria-label="Koreyscha javob"
                placeholder="Koreyscha javob yozing…"
                className="h-11 min-w-0 flex-1 rounded-[14px] border border-hairline bg-card px-3.5 text-[14px] outline-none focus:border-accentEdge"
                lang="ko"
              />
              <button
                onClick={() => void send()}
                disabled={busy || !draft.trim()}
                aria-label="Yuborish"
                className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-white disabled:bg-inset disabled:text-ink3"
              >
                <ArrowUp size={18} strokeWidth={2.4} />
              </button>
            </div>
            <p className="t-caption pb-1 text-ink3">
              {busy ? 'AI Ustoz javobni tekshiryapti…' : s.bilingual ? 'Sintetik ovoz · javobni bosing yoki yozing' : '한국어만 · Korean only'}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Typing indicator while AI Ustoz writes the partner's live line. */
function TypingBubble() {
  return (
    <div className="mb-3 flex items-start gap-2" data-testid="dialogue-typing">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accentSoft text-accent"><User size={14} strokeWidth={2.1} /></span>
      <div className="rounded-[4px_16px_16px_16px] border border-hairline bg-card px-3.5 py-3">
        <span className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-ink3"
              animate={{ opacity: [0.25, 1, 0.25] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
            />
          ))}
        </span>
      </div>
    </div>
  )
}

const bare = (t: string) => t.replace(/[\s.,!?~]/g, '').replace(/[’']/g, '').toLowerCase()

function FeedbackCard({ fb, original }: { fb: Feedback; original: string }) {
  const ai = fb.source === 'ai'
  // «Xato yo'q» means the model found nothing wrong — showing a reworded
  // sentence as a correction then would teach the learner to distrust their own
  // right answer. Only a real difference is shown as a correction.
  const noError = /xato\s*yo[‘'’]?q/i.test(fb.correction_uz)
  const corrected = !noError && fb.corrected_ko && bare(fb.corrected_ko) !== bare(original) ? fb.corrected_ko : ''
  const natural = fb.natural_ko && bare(fb.natural_ko) !== bare(corrected || original) ? fb.natural_ko : ''
  return (
    <AnimatePresence initial={false}>
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className={cx(
          'mt-1.5 w-full rounded-[14px] border p-3',
          ai ? 'border-accentEdge bg-accentSoft/60' : 'border-hairline bg-card',
        )}
      >
        <p className={cx('t-micro flex items-center gap-1', ai ? 'text-accent' : 'text-ink3')}>
          {ai ? (
            <>
              <Sparkles size={10} /> AI TEKSHIRUVI
            </>
          ) : (
            'QO‘LLANMA'
          )}
        </p>
        {corrected ? (
          <p className="mt-1.5 text-[14px] leading-[22px]" lang="ko">
            <span className="t-caption mr-1 font-semibold text-ink3">TO‘G‘RI:</span>
            {corrected}
          </p>
        ) : null}
        <p className="t-secondary mt-1 text-ink2">{fb.correction_uz}</p>
        {natural ? (
          <p className="t-secondary mt-1.5 text-ink" lang="ko">
            <span className="t-caption mr-1 font-semibold text-ink3">{noError ? 'BOSHQA VARIANT:' : 'TABIIY:'}</span>
            {natural}
          </p>
        ) : null}
        {!ai && fb.tone === 'good' ? (
          <p className="t-caption mt-1 flex items-center gap-1 text-good">
            <Check size={10} /> mos javob
          </p>
        ) : null}
      </motion.div>
    </AnimatePresence>
  )
}
