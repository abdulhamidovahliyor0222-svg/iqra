import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Camera, FileText, Image as ImageIcon, Plus, Upload, X } from 'lucide-react'
import { cx } from './ui'
import type { AttachmentPayload } from '../lib/api'

/**
 * The attach control for AI Ustoz.
 *
 * Two ways in, both from one `+` menu: a photo (camera or library — a KIIP workbook page, a test sheet,
 * a handwritten note) and a document (PDF, TXT, MD). The three file inputs stay mounted and off-screen,
 * and `input.click()` runs synchronously inside the menu item's handler so the browser still counts it
 * as a user gesture.
 *
 * Limits are enforced here *and* on the Worker: 4 files, 4 MB each, 12 MB total.
 */

export const ATTACH_MAX_FILES = 4
export const ATTACH_MAX_BYTES = 4 * 1024 * 1024
export const ATTACH_MAX_TOTAL = 12 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const TEXT_EXT = /\.(txt|md|csv)$/i

export type AttachKind = 'image' | 'pdf' | 'text'

export interface LocalAttachment {
  id: string
  name: string
  mime: string
  size: number
  kind: AttachKind
  /** filled in when the request is sent */
  base64?: string
  text?: string
  previewUrl?: string
  error?: string
}

export const ACCEPT_IMAGES = 'image/png,image/jpeg,image/webp'
export const ACCEPT_FILES = 'application/pdf,text/plain,text/markdown,.pdf,.txt,.md'

const kindOf = (file: File): AttachKind | null => {
  if (IMAGE_TYPES.includes(file.type)) return 'image'
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf'
  if (file.type.startsWith('text/') || TEXT_EXT.test(file.name)) return 'text'
  return null
}

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.onerror = () => reject(new Error('read_failed'))
    reader.readAsDataURL(file)
  })

function fileError(file: File): string | undefined {
  if (file.size === 0) return 'Bo‘sh fayl'
  if (file.size > ATTACH_MAX_BYTES) return '4 MB dan katta'
  if (!kindOf(file)) return 'Faqat rasm, PDF, TXT yoki MD'
  return undefined
}

export function filesToAttachments(files: File[], already: LocalAttachment[]): { items: LocalAttachment[]; error?: string } {
  if (already.length + files.length > ATTACH_MAX_FILES) return { items: [], error: `Bir marta ${ATTACH_MAX_FILES} ta fayl` }
  const total = already.reduce((n, a) => n + a.size, 0) + files.reduce((n, f) => n + f.size, 0)
  if (total > ATTACH_MAX_TOTAL) return { items: [], error: 'Jami 12 MB dan oshmasin' }
  const items: LocalAttachment[] = files.map((file) => {
    const kind = kindOf(file) ?? 'text'
    const error = fileError(file)
    return {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      mime: file.type || (kind === 'pdf' ? 'application/pdf' : 'text/plain'),
      size: file.size,
      kind,
      previewUrl: !error && kind === 'image' ? URL.createObjectURL(file) : undefined,
      error,
    }
  })
  return { items }
}

/** Turn the chips into the request payload: text files are read as text, images and PDFs as base64. */
export async function toPayload(items: LocalAttachment[], files: Map<string, File>): Promise<AttachmentPayload[]> {
  const out: AttachmentPayload[] = []
  for (const item of items) {
    if (item.error) continue
    const file = files.get(item.id)
    if (!file) continue
    if (item.kind === 'text') {
      try {
        const text = await file.text()
        out.push({ name: item.name, mime: item.mime, text: text.slice(0, 40_000) })
      } catch {
        /* an unreadable text file is simply not attached */
      }
    } else {
      try {
        out.push({ name: item.name, mime: item.mime, base64: await readBase64(file) })
      } catch {
        /* same */
      }
    }
  }
  return out
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ComposerAttach({
  items,
  onAdd,
  onRemove,
  onError,
  disabled,
  children,
}: {
  items: LocalAttachment[]
  onAdd: (files: File[]) => void
  onRemove: (id: string) => void
  onError?: (message: string) => void
  disabled?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [drag, setDrag] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const libraryRef = useRef<HTMLInputElement>(null)
  const uploadRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const take = (list: FileList | null) => {
    if (!list?.length) return
    onAdd([...list])
    setOpen(false)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    if (disabled) return
    if (e.dataTransfer.files?.length) onAdd([...e.dataTransfer.files])
  }

  return (
    <div
      className={cx('flex min-w-0 flex-col gap-2 rounded-[16px] p-1 transition-colors', drag && 'ring-2 ring-accent/40')}
      onDragEnter={(e) => {
        e.preventDefault()
        if (!disabled) setDrag(true)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
    >
      {items.length > 0 && (
        <ul data-testid="agent-attach-list" className="flex min-w-0 flex-wrap items-center gap-1.5 px-1">
          {items.map((a) => (
            <li key={a.id} data-testid="agent-attach-chip" data-kind={a.kind} className="min-w-0 max-w-full">
              <span
                className={cx(
                  'chip max-w-full gap-1.5',
                  a.error ? 'chip-bad' : a.kind === 'image' ? 'chip-blue' : 'chip-grey',
                )}
              >
                {a.previewUrl ? (
                  <img src={a.previewUrl} alt="" loading="lazy" decoding="async" className="h-5 w-5 rounded-[5px] object-cover" />
                ) : a.kind === 'pdf' ? (
                  <FileText size={12} />
                ) : (
                  <ImageIcon size={12} />
                )}
                <span className="max-w-[120px] truncate">{a.name}</span>
                <span className="num text-[10px] opacity-70">{a.error ?? formatSize(a.size)}</span>
                <button
                  type="button"
                  aria-label={`Olib tashlash: ${a.name}`}
                  data-testid="agent-attach-remove"
                  onClick={() => onRemove(a.id)}
                  className="ml-0.5 grid h-4 w-4 place-items-center rounded-full"
                >
                  <X size={11} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex min-w-0 items-end gap-2">
        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            data-testid="agent-attach"
            aria-label="Fayl yoki rasm biriktirish"
            aria-expanded={open}
            disabled={disabled}
            onClick={() => setOpen((v) => !v)}
            className="tap grid h-11 w-11 place-items-center rounded-full bg-inset text-ink2 disabled:opacity-40"
          >
            <Plus size={19} strokeWidth={2.2} />
          </button>
          {open && (
            <div
              role="menu"
              data-testid="agent-attach-menu"
              className="absolute bottom-12 left-0 z-20 w-52 overflow-hidden rounded-[14px] border border-hairline bg-card py-1 shadow-lift"
            >
              <MenuItem
                icon={Upload}
                label="Fayl (PDF, TXT)"
                onClick={() => {
                  if (!uploadRef.current) return
                  uploadRef.current.click()
                }}
              />
              <MenuItem
                icon={Camera}
                label="Kamera"
                onClick={() => {
                  if (!cameraRef.current) return
                  cameraRef.current.click()
                }}
              />
              <MenuItem
                icon={ImageIcon}
                label="Rasmlar"
                onClick={() => {
                  if (!libraryRef.current) return
                  libraryRef.current.click()
                }}
              />
            </div>
          )}
          {/* Off-screen, always mounted: click() runs synchronously in the handler above. */}
          <input
            ref={uploadRef}
            type="file"
            aria-label="Fayl yuklash"
            tabIndex={-1}
            multiple
            accept={ACCEPT_FILES}
            className="fixed -left-[100vw] top-0 h-px w-px opacity-0"
            data-testid="agent-attach-file"
            onChange={(e) => {
              take(e.target.files)
              e.target.value = ''
            }}
          />
          <input
            ref={cameraRef}
            type="file"
            aria-label="Rasmga olish"
            tabIndex={-1}
            accept={ACCEPT_IMAGES}
            capture="environment"
            className="fixed -left-[100vw] top-0 h-px w-px opacity-0"
            data-testid="agent-attach-camera"
            onChange={(e) => {
              take(e.target.files)
              e.target.value = ''
            }}
          />
          <input
            ref={libraryRef}
            type="file"
            aria-label="Rasm tanlash"
            tabIndex={-1}
            accept={ACCEPT_IMAGES}
            multiple
            className="fixed -left-[100vw] top-0 h-px w-px opacity-0"
            data-testid="agent-attach-library"
            onChange={(e) => {
              take(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
        {children}
      </div>
      {onError ? <span className="sr-only" aria-live="polite" /> : null}
    </div>
  )
}

function MenuItem({ icon: Icon, label, onClick }: { icon: typeof Upload; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] font-medium text-ink active:bg-inset"
    >
      <Icon size={15} className="text-ink3" />
      {label}
    </button>
  )
}
