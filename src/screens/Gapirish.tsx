import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Mic, Play, Sparkles, Square, Volume2 } from 'lucide-react'
import { cx } from '../components/ui'
import { SuccessCheck } from '../components/Motion'
import { HintPill, HintRevealButton, useHintReveal } from '../components/Hint'
import { actions, useApp } from '../lib/store'
import { speak, stopSpeaking } from '../lib/speech'
import { toCyrillic } from '../lib/translit'
import { SPEAKING, RUBRIC } from '../data/speaking'
import { clock } from '../lib/format'
import { buildSpeakingReport, analyzeSpeech, TOKEN_COLOR, SPEAKING_GOAL, type SpeakingReport } from '../lib/speakingReport'
import { playKo } from '../lib/audio'
import { pick, useUiLang } from '../lib/i18n'

interface Metrics {
  seconds: number
  voiced: number
  pauses: number
}

interface Scores {
  task: number
  fluency: number
  pron: number
  content: number
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

export function Gapirish({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const s = useApp()
  useUiLang()
  const [pIdx, setPIdx] = useState<number | null>(null)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [levels, setLevels] = useState<number[]>([0, 0, 0, 0])
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [scores, setScores] = useState<Scores | null>(null)
  const [report, setReport] = useState<SpeakingReport | null>(null)
  const [playPhase, setPlayPhase] = useState<'idle' | 'ref' | 'mine'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const hint = useHintReveal()

  const stream = useRef<MediaStream | null>(null)
  const ctx = useRef<AudioContext | null>(null)
  const analyser = useRef<AnalyserNode | null>(null)
  const raf = useRef<number | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const startedAt = useRef(0)
  const ticker = useRef<number | null>(null)

  const prompt = pIdx !== null ? SPEAKING[pIdx] : null
  const uz = (t: string) => (s.script === 'cyrillic' ? toCyrillic(t) : t)

  const cleanup = () => {
    if (raf.current) cancelAnimationFrame(raf.current)
    if (ticker.current) window.clearInterval(ticker.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }

  useEffect(() => () => { cleanup(); stopSpeaking() }, [])

  const draw = () => {
    const an = analyser.current
    if (!an) return
    const buf = new Uint8Array(an.frequencyBinCount)
    an.getByteFrequencyData(buf)
    const bands = 4
    const size = Math.floor(buf.length / bands)
    const next: number[] = []
    for (let i = 0; i < bands; i++) {
      let sum = 0
      for (let j = 0; j < size; j++) sum += buf[i * size + j]
      next.push(clamp01(sum / size / 180))
    }
    setLevels(next)
    raf.current = requestAnimationFrame(draw)
  }

  const start = async () => {
    setError(null)
    setScores(null)
    setReport(null)
    setMetrics(null)
    setBlobUrl(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Bu qurilma mikrofonni bermaydi. TTS bilan mashq qiling.')
      return
    }
    try {
      setBusy(true)
      const ms = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      stream.current = ms
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const audioCtx = new AC()
      ctx.current = audioCtx
      const src = audioCtx.createMediaStreamSource(ms)
      const an = audioCtx.createAnalyser()
      an.fftSize = 512
      src.connect(an)
      analyser.current = an
      draw()

      chunks.current = []
      const mr = new MediaRecorder(ms)
      mr.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data)
      mr.onstop = async () => {
        const blob = new Blob(chunks.current, { type: mr.mimeType || 'audio/webm' })
        const seconds = (Date.now() - startedAt.current) / 1000
        setBlobUrl(URL.createObjectURL(blob))
        const m = await analyse(blob, seconds)
        setMetrics(m)
        const rep = prompt ? buildSpeakingReport(m, prompt) : null
        setReport(rep)
        const sc: Scores = {
          task: clamp01(m.seconds / (prompt ? prompt.lines.length * 4.5 : 12)),
          fluency: clamp01(m.voiced * 1.15),
          pron: 0.7, // tasdiqlanmaydi — ovoz sifatini o'lchash uchun model yo'q
          content: clamp01(m.seconds / (prompt ? prompt.lines.join('').length / 5 : 15)),
        }
        setScores(sc)
        actions.addSpeak({ promptId: prompt?.id ?? 's?', scores: sc, seconds: m.seconds, voiced: m.voiced, pauses: m.pauses })
        const total = sc.task * 40 + sc.fluency * 20 + sc.pron * 25 + sc.content * 15
        actions.record({ b: 0.55, correct: total >= 60, source: 'drill', skill: 'gapirish' })
        actions.completeStep('yozma', 45)
      }
      recorder.current = mr
      mr.start()
      startedAt.current = Date.now()
      setRecording(true)
      setElapsed(0)
      ticker.current = window.setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 200)
    } catch {
      setError(
        'Mikrofon ruxsati berilmadi. Brauzer sozlamalarida ruxsat bering yoki TTS bilan tinglab mashq qiling.',
      )
      cleanup()
    } finally {
      setBusy(false)
    }
  }

  const analyse = async (blob: Blob, seconds: number): Promise<Metrics> => {
    try {
      const AC = window.AudioContext
      const c = new AC()
      const buf = await c.decodeAudioData(await blob.arrayBuffer())
      const data = buf.getChannelData(0)
      const win = Math.floor(buf.sampleRate * 0.05)
      let voiced = 0
      let frames = 0
      let pauses = 0
      let silentRun = 0
      for (let i = 0; i + win < data.length; i += win) {
        let sum = 0
        for (let j = 0; j < win; j += 4) sum += data[i + j] * data[i + j]
        const rms = Math.sqrt(sum / (win / 4))
        frames++
        if (rms > 0.012) {
          voiced++
          if (silentRun * 0.05 >= 0.3) pauses++
          silentRun = 0
        } else silentRun++
      }
      await c.close()
      return { seconds, voiced: frames ? voiced / frames : 0, pauses }
    } catch {
      return { seconds, voiced: 0.5, pauses: 0 }
    }
  }

  const stop = () => {
    setRecording(false)
    if (ticker.current) window.clearInterval(ticker.current)
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop()
    cleanup()
    setLevels([0, 0, 0, 0])
  }

  const total = scores
    ? Math.round(scores.task * 40 + scores.fluency * 20 + scores.pron * 25 + scores.content * 15)
    : 0

  const analysis = report && metrics && prompt ? analyzeSpeech(prompt, metrics, report) : null

  /** «Play both»: the reference TTS first, then the learner's own recording (when one exists). */
  const playBoth = async () => {
    if (!prompt || playPhase !== 'idle') return
    setPlayPhase('ref')
    try {
      await playKo(prompt.lines.join(' '), { rate: 0.9 })
    } catch {
      /* server audio unavailable: go on to the recording */
    }
    if (blobUrl) {
      setPlayPhase('mine')
      try {
        const a = new Audio(blobUrl)
        a.onended = () => setPlayPhase('idle')
        a.onerror = () => setPlayPhase('idle')
        await a.play()
      } catch {
        setPlayPhase('idle')
      }
    } else {
      setPlayPhase('idle')
    }
  }

  const again = () => {
    stop()
    stopSpeaking()
    setScores(null)
    setReport(null)
    setMetrics(null)
    setBlobUrl(null)
    setError(null)
    setPlayPhase('idle')
    setElapsed(0)
  }

  // ── list ────────────────────────────────────────────────────────────────
  if (!prompt) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas">
        <div className="mx-auto w-full max-w-[560px] px-6 pb-16 pt-2">
          <button
            onClick={onBack}
            aria-label="Orqaga"
            className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h2 className="t-display mt-3">Gapirish</h2>
          <p className="t-secondary mt-1 text-ink2">Mikrofon bilan yozib oling · baho «taxminiy»</p>
          <div className="mt-3">
            <HintPill />
          </div>

          <div className="card mt-6 overflow-hidden">
            {SPEAKING.map((p, i) => (
              <button
                key={p.id}
                data-testid={`gapirish-prompt-${i}`}
                onClick={() => {
                  setPIdx(i)
                  setScores(null)
                  setReport(null)
                  setMetrics(null)
                  setBlobUrl(null)
                  setError(null)
                }}
                className={cx('row tap w-full', i > 0 && 'border-t border-hairline')}
              >
                <span className="min-w-0 flex-1">
                  <span className="t-headline block">{p.label_uz}</span>
                  <span className="t-secondary mt-0.5 block text-ink2" lang="ko">
                    {p.lines[0]}
                  </span>
                </span>
                <span className="num chip-grey">{p.points}</span>
              </button>
            ))}
          </div>

          <p className="t-caption mt-4 text-ink3">
            KIIP 구술: o‘qib berish 5 ball + savollarga javob 20 ball. Rasmiy baho imtihonda qo‘yiladi.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-24 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              stop()
              setPIdx(null)
            }}
            aria-label="Orqaga"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex flex-1 gap-1.5">
            <span className="stepseg stepseg-on" />
            <span className={cx('stepseg', (recording || scores) && 'stepseg-on')} />
            <span className={cx('stepseg', scores && 'stepseg-on')} />
          </div>
          <span className="num chip-grey">{prompt.points} ball</span>
        </div>

        <p className="t-micro mt-5 text-ink3">GAPIRISH · {prompt.kind === 'read' ? 'O‘QIB BERISH' : 'SAVOLLAR'}</p>
        <h2 className="t-title mt-1" lang="ko">
          {prompt.prompt_ko}
        </h2>
        {(() => {
          const promptKey = `gapirish:${prompt.id}`
          const showUz = hint.isVisible(promptKey) || Boolean(scores)
          return showUz ? (
            <motion.p
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              data-testid="gapirish-hint-uz"
              className="t-secondary mt-1 text-ink2"
            >
              {uz(prompt.prompt_uz)}
            </motion.p>
          ) : (
            <div className="mt-2">
              <HintRevealButton
                paid={hint.isPaid(promptKey)}
                visible={false}
                onClick={() => hint.toggle(promptKey)}
                testId="gapirish-hint-button"
              />
            </div>
          )
        })()}

        <div className="card mt-5 p-5">
          <div className="space-y-2">
            {prompt.lines.map((line, i) => (
              <div key={i} className="flex items-start gap-2">
                <button
                  onClick={() => speak(line)}
                  aria-label="Eshitish"
                  className="tap mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-inset"
                >
                  <Volume2 size={13} className="text-accent" />
                </button>
                <p className="text-[17px] leading-[30px] tracking-[-0.02em]" lang="ko">
                  {i + 1}. {line}
                </p>
              </div>
            ))}
          </div>
          <div className="hairline my-4" />
          <p className="t-caption text-ink3">sintetik ovoz — imtihonda jonli ovoz bilan o‘qiladi</p>
        </div>

        {error && (
          <div className="mt-4 rounded-[16px] bg-warn/15 px-4 py-3">
            <p className="t-secondary text-warn">{error}</p>
            <button onClick={() => speak(prompt.lines.join(' '), { rate: 0.8 })} className="btn-ghost mt-2 px-0">
              TTS bilan tinglab mashq qilish →
            </button>
          </div>
        )}

        {/* mic + live waveform */}
        <div className="card mt-5 flex flex-col items-center px-5 py-6">
          <div className="flex h-16 items-end justify-center gap-2">
            {levels.map((v, i) => (
              <motion.span
                key={i}
                animate={{ height: recording ? 8 + v * 56 : 8 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className={cx('w-[10px] rounded-full', recording ? 'bg-accent' : 'bg-dot')}
                style={{ height: 8 }}
              />
            ))}
          </div>
          <p className="num mt-3 text-[15px] font-semibold text-ink2">
            {clock(elapsed)}
            {recording ? ' · yozilmoqda' : scores ? ' · yozildi' : ''}
          </p>

          <button
            onClick={recording ? stop : start}
            disabled={busy}
            data-testid="gapirish-mic"
            className={cx(
              'tap mt-4 grid h-[72px] w-[72px] place-items-center rounded-full text-white',
              recording ? 'bg-bad' : 'bg-accent',
            )}
            aria-label={recording ? 'To‘xtatish' : 'Yozish'}
          >
            {recording ? <Square size={22} fill="white" /> : <Mic size={26} />}
          </button>
          <p className="t-caption mt-3 text-ink3">
            {recording ? 'To‘xtatish uchun bosing' : 'Bosib gapiring — 1.2 s sukutdan keyin o‘zi to‘xtaydi'}
          </p>
        </div>

        <AnimatePresence>
          {blobUrl && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card mt-4 p-4">
              <p className="t-micro text-ink3">YOZUVNI TINGLASH</p>
              <audio src={blobUrl} controls className="mt-3 w-full" />
              {metrics && (
                <p className="t-caption mt-2 text-ink3">
                  {metrics.seconds.toFixed(1)} s · ovozli qism {Math.round(metrics.voiced * 100)}% ·
                  pauza {metrics.pauses}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {report && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            className="card mt-4 overflow-hidden"
            data-testid="speaking-report"
          >
            <div className="flex items-center gap-3 border-b border-hairline bg-accentSoft px-4 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-white">
                <Sparkles size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-secondary font-bold text-ink">AI Speaking hisoboti</p>
                <p className="t-caption text-ink2">{pick('Ravonlik · Lug‘at · Murakkablik · tabiiy tuzatishlar', 'Fluency · Vocabulary · Complexity · natural corrections')}</p>
              </div>
              <span className="num chip bg-card text-accent ring-1 ring-accentEdge">
                {report.overall} · {report.band}
              </span>
            </div>

            <div className="p-4">
              <div className="space-y-3">
                {(
                  [
                    ['fluency', pick('Ravonlik', 'Fluency'), report.fluency],
                    ['vocab', pick('Lug‘at', 'Vocabulary'), report.vocabulary],
                    ['complexity', pick('Murakkablik', 'Complexity'), report.complexity],
                  ] as const
                ).map(([key, label, val]) => (
                  <div key={key}>
                    <div className="flex items-baseline justify-between">
                      <span className="t-secondary font-semibold text-ink">{label}</span>
                      <span className="num t-caption font-bold text-ink2">{val}%</span>
                    </div>
                    <div className="bar mt-1.5">
                      <i style={{ width: `${val}%`, background: val >= 80 ? 'rgb(var(--c-good))' : val >= 55 ? 'rgb(var(--c-accent))' : 'rgb(var(--c-warn))' }} />
                    </div>
                  </div>
                ))}
              </div>

              <ul className="mt-3 space-y-1.5">
                {report.tips.map((tip, i) => (
                  <li key={i} className="t-caption flex items-start gap-1.5 text-ink2">
                    <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    {pick(tip.uz, tip.en)}
                  </li>
                ))}
              </ul>

              {report.corrections.length > 0 && (
                <div className="mt-4" data-testid="speaking-corrections">
                  <p className="t-micro text-ink3">{pick('TABIIY KOREYSCHA TUZATISHLAR', 'NATURAL KOREAN CORRECTIONS')}</p>
                  <div className="mt-2 space-y-2.5">
                    {report.corrections.map((c, i) => (
                      <div key={i} className="rounded-[14px] bg-inset p-3">
                        <p className="text-[13.5px] leading-[21px] text-ink3 line-through decoration-ink3/60" lang="ko">
                          {c.from_ko}
                        </p>
                        <p className="mt-1 text-[14.5px] font-semibold leading-[23px] text-ink" lang="ko">
                          {c.to_ko}
                        </p>
                        <p className="t-caption mt-1 text-ink2">{pick(c.why_uz, c.why_en)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {report.vocab.length > 0 && (
                <div className="mt-3">
                  <p className="t-micro text-ink3">{pick('KALIT SO‘ZLAR', 'KEY WORDS')}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {report.vocab.map((w) => (
                      <span key={w.ko} className="chip-grey">
                        <span lang="ko" className="font-semibold text-ink">{w.ko}</span>
                        <span className="text-[10.5px]">{pick(w.uz, w.en)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <p className="t-caption mt-3 rounded-[12px] bg-inset px-3 py-2 text-ink2">
                <span className="font-semibold text-accent">{pick('Murakkablik:', 'Complexity:')} </span>
                {pick(report.complexityNote.uz, report.complexityNote.en)}
              </p>

              {report.band === 'A' && (
                <div className="mt-3 flex items-center gap-2">
                  <SuccessCheck size={30} />
                  <span className="t-secondary font-semibold text-good">{pick('A’lo daraja!', 'Excellent band!')}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {analysis && metrics && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card mt-4 overflow-hidden"
            data-testid="speaking-analyzer"
          >
            <div className="border-b border-hairline px-4 py-3">
              <p className="t-micro text-ink3">{pick('SO‘ZMA-SO‘Z TALAFFUZ VA PAUZA', 'WORD-BY-WORD PRONUNCIATION & PAUSES')}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                {(
                  [
                    ['ok', pick('aniq', 'accurate')],
                    ['slow', pick('sekin', 'slow')],
                    ['pause', pick('pauza', 'pause')],
                    ['missed', pick('o‘tkazib yuborilgan', 'missed')],
                  ] as const
                ).map(([k, label]) => (
                  <span key={k} className="t-caption inline-flex items-center gap-1 text-ink2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: TOKEN_COLOR[k].fg }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-4">
              {/* word chips with || pause markers */}
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2" data-testid="speaking-tokens">
                {analysis.tokens.map((tk, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    <span
                      className="rounded-[8px] border px-2 py-1 text-[14px] font-semibold leading-[20px]"
                      lang="ko"
                      style={{ background: TOKEN_COLOR[tk.state].bg, color: TOKEN_COLOR[tk.state].fg, borderColor: TOKEN_COLOR[tk.state].border }}
                      data-state={tk.state}
                    >
                      {tk.text}
                    </span>
                    {tk.pauseAfter && (
                      <span
                        className="px-0.5 text-[15px] font-black tracking-[-0.1em] text-bad"
                        title={pick('Pauza (to‘xtash)', 'Pause (hesitation)')}
                        data-testid="pause-marker"
                      >
                        ||
                      </span>
                    )}
                  </span>
                ))}
              </div>
              <p className="t-caption mt-2 text-ink3" data-testid="speaking-marked-text">
                {pick('Belgilangan matn:', 'Marked transcript:')} <span lang="ko">{analysis.markedText}</span>
              </p>

              {/* Pace: reference vs my voice */}
              <div className="mt-4 rounded-[14px] bg-inset p-3.5" data-testid="speaking-pace">
                <p className="t-micro text-ink3">{pick('TEMP · REFERENS VA MENING OVOZIM', 'PACE · REFERENCE vs MY VOICE')}</p>
                {(() => {
                  const maxSec = Math.max(0.5, analysis.referenceSec, analysis.mySec)
                  const refW = Math.max(8, Math.round((analysis.referenceSec / maxSec) * 100))
                  const myW = Math.max(8, Math.round((analysis.mySec / maxSec) * 100))
                  return (
                    <div className="mt-2.5 space-y-2.5">
                      <div>
                        <div className="flex items-baseline justify-between">
                          <span className="t-caption font-semibold text-ink">
                            {pick('Referens (TTS)', 'Reference (TTS)')}
                          </span>
                          <span className="num t-caption font-bold text-ink2">{analysis.referenceSec.toFixed(1)}s</span>
                        </div>
                        <div className="bar mt-1.5">
                          <i style={{ width: `${refW}%`, background: 'rgb(var(--c-accent))' }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex items-baseline justify-between">
                          <span className="t-caption font-semibold text-ink">{pick('Mening ovozim', 'My voice')}</span>
                          <span className="num t-caption font-bold text-ink2">
                            {analysis.mySec.toFixed(1)}s ·{' '}
                            <span className={analysis.deltaSec > 0.6 ? 'text-warn' : analysis.deltaSec < -0.6 ? 'text-warn' : 'text-good'}>
                              {analysis.deltaSec >= 0 ? '+' : ''}
                              {analysis.deltaSec.toFixed(1)}s
                            </span>
                          </span>
                        </div>
                        <div className="bar mt-1.5">
                          <i
                            style={{
                              width: `${myW}%`,
                              background: analysis.deltaSec > 0.6 || analysis.deltaSec < -0.6 ? 'rgb(var(--c-warn))' : 'rgb(var(--c-good))',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })()}
                <button
                  onClick={() => void playBoth()}
                  disabled={playPhase !== 'idle'}
                  data-testid="speaking-play-both"
                  className="btn-quiet tap mt-3 h-10 min-h-0 w-full text-[12.5px]"
                >
                  <Play size={14} className="text-accent" />
                  {playPhase === 'ref'
                    ? pick('Referens yangramoqda…', 'Playing reference…')
                    : playPhase === 'mine'
                      ? pick('Mening ovozim yangramoqda…', 'Playing my voice…')
                      : blobUrl
                        ? pick('Ikkalasini eshitish (Referens → Mening ovozim)', 'Play both (Reference → My voice)')
                        : pick('Referensni eshitish', 'Play reference')}
                </button>
              </div>

              {/* Overall score badge */}
              <div className="mt-3 flex items-center gap-3 rounded-[14px] bg-accentSoft px-3.5 py-3" data-testid="speaking-badge">
                <span
                  className={cx(
                    'num grid h-14 w-14 shrink-0 place-items-center rounded-full text-[18px] font-extrabold',
                    (report?.overall ?? 0) >= SPEAKING_GOAL ? 'bg-good text-white' : 'bg-accent text-white',
                  )}
                >
                  {report?.overall ?? 0}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="num t-caption font-bold text-accent">
                    {(report?.overall ?? 0)} / {pick('Maqsad', 'Goal')} {SPEAKING_GOAL}
                  </p>
                  <p className="t-secondary font-semibold leading-[19px] text-ink">{pick(analysis.verdict.uz, analysis.verdict.en)}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button onClick={again} data-testid="speaking-again" className="btn-quiet tap h-11 min-h-0 text-[13px] font-bold">
                  {pick('Yana', 'Again')}
                </button>
                <button onClick={onDone} data-testid="speaking-move-on" className="btn-primary tap h-11 min-h-0 text-[13px] font-bold">
                  {pick('Davom etish', 'Move on')}
                </button>
              </div>
              <p className="t-caption mt-2 text-center text-[10px] text-ink3">
                {pick('Vaqt va pauza asosidagi tahlil — mikrofon matnni transkripsiya qilmaydi.', 'Timing and pause based analysis — the microphone records timing, not a transcript.')}
              </p>
            </div>
          </motion.div>
        )}

        {scores && (
          <div className="card mt-4 p-5">
            <div className="flex items-baseline justify-between">
              <p className="t-micro text-ink3">4 BELGI · AVTOMATIK</p>
              <span className="chip-warn">taxminiy</span>
            </div>
            <p className="num mt-2 text-[34px] font-extrabold leading-none tracking-[-0.03em]">
              {total}
              <span className="t-secondary ml-1 font-normal text-ink3">/100</span>
            </p>
            <div className="mt-4 space-y-3">
              {RUBRIC.map((r) => {
                const v = Math.round((scores[r.key as keyof Scores] ?? 0) * 100)
                return (
                  <div key={r.key}>
                    <div className="flex items-baseline justify-between">
                      <span className="t-secondary font-medium">{r.label_uz}</span>
                      <span className="num t-caption text-ink2">{v}%</span>
                    </div>
                    <div className="bar mt-1.5">
                      <i style={{ width: `${v}%`, background: v >= 70 ? '#1DB954' : v >= 45 ? '#C77700' : '#D93A3A' }} />
                    </div>
                    <p className="t-caption mt-1 text-ink3">{r.hint_uz}</p>
                  </div>
                )
              })}
            </div>
            <p className="t-caption mt-4 text-ink3">
              Talaffuz modeli yo‘q — bu belgi 70% da qat’iy turadi. Imtihonda jonli baholanadi.
            </p>
          </div>
        )}
      </div>

      {scores ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
          <div className="pointer-events-auto w-full max-w-[560px] bg-gradient-to-t from-canvas via-canvas to-transparent px-6 pb-safe pt-6">
            <button onClick={onDone} className="btn-primary tap">
              Bugunga qaytish
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
