import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Share2 } from 'lucide-react'

/**
 * The shareable result card: a 1080 × 1350 PNG drawn on a canvas with the app's
 * own palette and type. Nothing is screenshotted from another app; the card says
 * on its face that this is a practice app, not an official score.
 */

export interface ResultCardData {
  /** written + oral, out of 100 */
  total: number
  written: number | null
  oral: number | null
  /** already formatted, e.g. 2026-12-16 */
  date: string
  /** the level the score points at */
  level: string
}

const W = 1080
const H = 1350

/**
 * The app emblem, decoded once per page. The card is painted synchronously, so when the image
 * is not in yet the card draws without it and `ResultCard` repaints on `emblemReady()`.
 */
let emblem: HTMLImageElement | null = null
let emblemLoad: Promise<HTMLImageElement | null> | null = null

export function emblemReady(): Promise<void> {
  if (emblem) return Promise.resolve()
  if (!emblemLoad) {
    emblemLoad = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = '/iqra-logo.png'
    }).then((img) => {
      emblem = img
      return img
    })
  }
  return emblemLoad.then(() => undefined)
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

export function drawResultCard(canvas: HTMLCanvasElement, d: ResultCardData) {
  const c = canvas.getContext('2d')
  if (!c) return
  canvas.width = W
  canvas.height = H
  const font = (size: number, weight = 700, ko = false) =>
    `${weight} ${size}px ${ko ? '"Noto Sans KR", ' : ''}Inter, -apple-system, "Noto Sans KR", sans-serif`

  // canvas
  c.fillStyle = '#F1F2F6'
  c.fillRect(0, 0, W, H)

  // card
  c.save()
  roundRect(c, 56, 56, W - 112, H - 112, 52)
  c.fillStyle = '#FFFFFF'
  c.fill()

  // top band
  c.save()
  roundRect(c, 56, 56, W - 112, H - 112, 52)
  c.clip()
  const g = c.createLinearGradient(56, 56, W - 56, 500)
  g.addColorStop(0, '#1E6F73')
  g.addColorStop(0.55, '#4F9D99')
  g.addColorStop(1, '#2F9E97')
  c.fillStyle = g
  c.fillRect(56, 56, W - 112, 430)
  c.restore()

  // band content
  c.fillStyle = 'rgba(255,255,255,0.82)'
  c.font = font(26, 700)
  c.fillText('IQRA', 116, 146)
  c.fillStyle = '#FFFFFF'
  c.font = font(44, 600)
  c.fillText('Mashq natijasi', 116, 212)

  c.font = font(210, 800)
  c.fillText(String(Math.round(d.total)), 110, 424)
  const nw = c.measureText(String(Math.round(d.total))).width
  c.font = font(52, 600)
  c.fillStyle = 'rgba(255,255,255,0.86)'
  c.fillText('/ 100', 118 + nw, 424)

  c.font = font(30, 600)
  c.fillStyle = 'rgba(255,255,255,0.9)'
  c.fillText(d.date, 116, 468)

  // written / oral bars
  const rows: { label: string; value: number; max: number; color: string }[] = [
    { label: 'Yozma', value: d.written ?? 0, max: 75, color: '#1E6F73' },
    { label: 'Og‘zaki', value: d.oral ?? 0, max: 25, color: '#1DB954' },
  ]
  rows.forEach((row, i) => {
    const y = 596 + i * 132
    c.fillStyle = '#0A0A0B'
    c.font = font(34, 700)
    c.fillText(row.label, 116, y)
    c.fillStyle = '#6E6E73'
    c.font = font(30, 600)
    c.textAlign = 'right'
    c.fillText(`${Math.round(row.value * 10) / 10} / ${row.max}`, W - 116, y)
    c.textAlign = 'left'

    c.fillStyle = '#EAEAEF'
    roundRect(c, 116, y + 24, W - 232, 16, 8)
    c.fill()
    if (row.value > 0) {
      c.fillStyle = row.color
      roundRect(c, 116, y + 24, Math.max(16, ((W - 232) * row.value) / row.max), 16, 8)
      c.fill()
    }
  })

  // level + pass line
  c.strokeStyle = '#E5E5EA'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(116, 900)
  c.lineTo(W - 116, 900)
  c.stroke()

  c.fillStyle = '#6E6E73'
  c.font = font(28, 600)
  c.fillText('YO‘NALISH', 116, 950)
  c.fillStyle = '#0A0A0B'
  c.font = font(40, 700, true)
  c.fillText(d.level, 116, 1004)

  c.fillStyle = '#6E6E73'
  c.font = font(26, 500)
  c.fillText('61+ — 중급1 · 81+ — 한국사회이해', 116, 1050)

  // footer
  c.fillStyle = '#A1A1A6'
  c.font = font(24, 500)
  c.fillText('Iqra — Koreys tili, KIIP va TOPIK platformasi', 116, 1170)
  c.fillStyle = '#1E6F73'
  c.font = font(24, 600)
  c.fillText('iqra.useclasspilot.com', 116, 1210)
  c.restore()

  // the app's own emblem, bottom-right, in the same white squircle every screen uses
  const badge = 150
  const bx = W - 116 - badge
  const by = 1104
  c.save()
  roundRect(c, bx, by, badge, badge, badge * 0.26)
  c.fillStyle = '#F7FAFF'
  c.fill()
  c.strokeStyle = '#E4EAF4'
  c.lineWidth = 2
  c.stroke()
  if (emblem) c.drawImage(emblem, bx, by, badge, badge)
  c.restore()
}

export const fileNameFor = (date: string) => `kiip-natija-${date}.png`

export function ResultCard({ total, written, oral, date, level }: ResultCardData) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const [shared, setShared] = useState('')

  const data: ResultCardData = { total, written, oral, date, level }

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const paint = () => drawResultCard(canvas, data)
    paint()
    if (document.fonts?.ready) void document.fonts.ready.then(paint)
    void emblemReady().then(paint)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, written, oral, date, level])

  const toFile = useCallback(async (): Promise<File | null> => {
    const canvas = ref.current
    if (!canvas) return null
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    return blob ? new File([blob], fileNameFor(date), { type: 'image/png' }) : null
  }, [date])

  const download = useCallback(async () => {
    const canvas = ref.current
    if (!canvas) return
    const url = canvas.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = url
    a.download = fileNameFor(date)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setShared('Yuklab olindi')
    window.setTimeout(() => setShared(''), 1800)
  }, [date])

  const share = useCallback(async () => {
    try {
      const file = await toFile()
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'KIIP mashq natijasi' })
        setShared('Ulashildi')
      } else {
        await download()
        setShared('Ulashish mavjud emas — yuklab olindi')
      }
    } catch {
      setShared('Ulashilmadi')
    }
    window.setTimeout(() => setShared(''), 2200)
  }, [download, toFile])

  return (
    <div>
      <canvas
        ref={ref}
        data-testid="result-card"
        className="w-full rounded-[18px] border border-hairline shadow-[0_10px_30px_-22px_rgba(10,20,40,.4)]"
        style={{ aspectRatio: '1080 / 1350' }}
        aria-label="Mashq natijasi kartasi"
        role="img"
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => void download()} className="btn-quiet tap gap-1.5 py-3 text-[13.5px]">
          <Download size={15} className="text-accent" /> Yuklab olish
        </button>
        <button onClick={() => void share()} className="btn-quiet tap gap-1.5 py-3 text-[13.5px]">
          <Share2 size={15} className="text-accent" /> Ulashish
        </button>
      </div>
      <p className="t-caption mt-2 text-ink3" aria-live="polite">
        {shared || 'PNG · 1080 × 1350 · Iqra natija kartasi'}
      </p>
    </div>
  )
}
