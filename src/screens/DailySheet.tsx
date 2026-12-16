import { createPortal } from 'react-dom'
import { useState } from 'react'
import { Download, FileDown, Printer, Share2, X } from 'lucide-react'
import { dayNumber, useApp } from '../lib/store'
import { workbookDocument, workbookHtml, type WorkbookMode } from '../lib/workbook'
import { cx } from '../components/ui'

/**
 * The printable workbook, fixed for iOS: daily and weekly modes, `window.print()` for a real PDF, and
 * a standalone `.html` file — the whole sheet with its CSS inside — that downloads (or shares) and
 * opens correctly in Safari, Chrome and on a laptop.
 */
export function DailySheet({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const day = dayNumber(s)
  const [mode, setMode] = useState<WorkbookMode>('daily')
  const [note, setNote] = useState('')
  const sheet = workbookHtml(mode, day, s.tier)

  const download = async () => {
    const { html, filename } = workbookDocument(mode, day, s.tier)
    const file = new File([html], filename, { type: 'text/html;charset=utf-8' })
    setNote('')
    // iOS Safari: the share sheet is the reliable way to keep or open the file.
    const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean; share?: (data: ShareData) => Promise<void> }
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      try {
        await nav.share({ files: [file], title: 'KIIP & TOPIK varaqasi' })
        setNote('Fayl saqlandi yoki ulashildi.')
        return
      } catch {
        /* the learner cancelled the sheet — fall back to the download link */
      }
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setNote('Fayl yuklandi — ochib «Chop etish» desangiz PDF bo‘ladi.')
  }

  return createPortal(
    <div className="print-wrap fixed inset-0 z-50 overflow-y-auto bg-track">
      <div className="no-print sticky top-0 z-10 border-b border-hairline bg-inset/95 px-3 py-2.5 backdrop-blur">
        <div className="mx-auto flex max-w-[820px] flex-wrap items-center gap-2">
          <button onClick={onClose} className="btn-quiet tap h-9 min-h-0 px-3 text-[12.5px]" aria-label="Yopish">
            <X size={14} /> Yopish
          </button>

          <div className="flex rounded-full bg-card p-0.5" data-testid="sheet-mode">
            {(
              [
                ['daily', 'Kunlik'],
                ['weekly', 'Haftalik · 7 kun'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setMode(key)
                  setNote('')
                }}
                aria-pressed={mode === key}
                className={cx(
                  'rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors',
                  mode === key ? 'bg-accent text-white' : 'text-ink2',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="btn-primary tap h-9 min-h-0 w-auto px-3 text-[12.5px]"
              data-testid="sheet-print"
            >
              <Printer size={14} /> Chop etish
            </button>
            <button
              onClick={() => void download()}
              className="btn-quiet tap h-9 min-h-0 px-3 text-[12.5px]"
              data-testid="sheet-download"
            >
              <FileDown size={14} className="text-accent" /> HTML / PDF fayl
            </button>
          </div>
        </div>
        {note && (
          <p className="mx-auto mt-1.5 max-w-[820px] text-[11px] font-medium text-good" role="status">
            {note}
          </p>
        )}
      </div>

      <div className="print-root mx-auto max-w-[820px] px-3 pb-10 pt-3">
        <article className="print-sheet mx-auto bg-card p-4 shadow-sm sm:p-7">
          {/* The same CSS and markup the downloaded file carries, so screen and paper agree. */}
          <style>{sheet.css}</style>
          <div dangerouslySetInnerHTML={{ __html: sheet.body }} />
        </article>

        <div className="no-print mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] text-ink3">
          <span className="inline-flex items-center gap-1">
            <Download size={11} /> Standalone HTML — oflayn ochiladi
          </span>
          <span className="inline-flex items-center gap-1">
            <Share2 size={11} /> iPhone: «Faylni saqlash» → Files → Print
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
