import { useCallback, useEffect, useRef, useState } from 'react'

export interface MicMetrics {
  seconds: number
  /** share of 50 ms frames above the noise floor */
  voiced: number
  /** pauses longer than 0.3 s between voiced stretches */
  pauses: number
}

export interface MicState {
  recording: boolean
  busy: boolean
  seconds: number
  /** five live bands, 0–1, for the waveform */
  levels: number[]
  url: string | null
  metrics: MicMetrics | null
  error: string | null
  start: (limitSeconds?: number) => Promise<void>
  stop: () => void
  reset: () => void
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

async function analyse(blob: Blob, seconds: number): Promise<MicMetrics> {
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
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
    return { seconds, voiced: 0, pauses: 0 }
  }
}

/**
 * One microphone recorder for the oral simulator: MediaRecorder + a live level
 * meter, an auto-stop at the time limit, playback of the take and a few honest
 * volume metrics. When the browser refuses the mic the hook reports it instead
 * of throwing, so the interview can continue unscored by the machine.
 */
export function useMic(): MicState {
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [levels, setLevels] = useState<number[]>([0, 0, 0, 0, 0])
  const [url, setUrl] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<MicMetrics | null>(null)
  const [error, setError] = useState<string | null>(null)

  const stream = useRef<MediaStream | null>(null)
  const ctx = useRef<AudioContext | null>(null)
  const analyser = useRef<AnalyserNode | null>(null)
  const raf = useRef<number | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const startedAt = useRef(0)
  const ticker = useRef<number | null>(null)
  const stopRef = useRef<() => void>(() => {})

  const cleanup = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current)
    raf.current = null
    if (ticker.current) window.clearInterval(ticker.current)
    ticker.current = null
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    analyser.current = null
    setLevels([0, 0, 0, 0, 0])
  }, [])

  const draw = useCallback(() => {
    const an = analyser.current
    if (!an) return
    const buf = new Uint8Array(an.frequencyBinCount)
    an.getByteFrequencyData(buf)
    const bands = 5
    const size = Math.floor(buf.length / bands)
    const next: number[] = []
    for (let i = 0; i < bands; i++) {
      let sum = 0
      for (let j = 0; j < size; j++) sum += buf[i * size + j]
      next.push(clamp01(sum / size / 190))
    }
    setLevels(next)
    raf.current = requestAnimationFrame(draw)
  }, [])

  const stop = useCallback(() => {
    setRecording(false)
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop()
    cleanup()
  }, [cleanup])

  stopRef.current = stop

  const reset = useCallback(() => {
    stop()
    setSeconds(0)
    setUrl(null)
    setMetrics(null)
    setError(null)
  }, [stop])

  const start = useCallback(
    async (limitSeconds = 0) => {
      setError(null)
      setMetrics(null)
      setUrl(null)
      setSeconds(0)
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Bu qurilma mikrofonni bermaydi. Yozmasdan davom etishingiz mumkin.')
        return
      }
      try {
        setBusy(true)
        const ms = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        })
        stream.current = ms
        const AC =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const audioCtx = new AC()
        ctx.current = audioCtx
        const an = audioCtx.createAnalyser()
        an.fftSize = 512
        audioCtx.createMediaStreamSource(ms).connect(an)
        analyser.current = an
        draw()

        chunks.current = []
        const mr = new MediaRecorder(ms)
        mr.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data)
        mr.onstop = async () => {
          const blob = new Blob(chunks.current, { type: mr.mimeType || 'audio/webm' })
          const secs = (Date.now() - startedAt.current) / 1000
          setUrl(URL.createObjectURL(blob))
          setMetrics(await analyse(blob, secs))
        }
        recorder.current = mr
        mr.start()
        startedAt.current = Date.now()
        setRecording(true)
        ticker.current = window.setInterval(() => {
          const el = (Date.now() - startedAt.current) / 1000
          setSeconds(el)
          if (limitSeconds > 0 && el >= limitSeconds) stopRef.current()
        }, 200)
      } catch {
        setError(
          'Mikrofon ruxsati berilmadi. Brauzer sozlamalarida ruxsat bering yoki yozmasdan davom eting.',
        )
        cleanup()
      } finally {
        setBusy(false)
      }
    },
    [cleanup, draw],
  )

  useEffect(
    () => () => {
      cleanup()
      if (ctx.current) void ctx.current.close().catch(() => undefined)
    },
    [cleanup],
  )

  return { recording, busy, seconds, levels, url, metrics, error, start, stop, reset }
}
