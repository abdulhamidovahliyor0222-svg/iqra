import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { cx } from './ui'

const CODE_LENGTH = 6

/**
 * Six one-digit boxes sized for thumbs, with auto-advance, paste and arrow keys.
 * `autoComplete="one-time-code"` on the first box lets iOS offer the code from Mail.
 */
export function CodeBoxes({
  value,
  onChange,
  onComplete,
  disabled,
  autoFocus,
  label = 'Kod',
}: {
  value: string[]
  onChange: (next: string[]) => void
  onComplete?: (code: string) => void
  disabled?: boolean
  autoFocus?: boolean
  label?: string
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus()
  }, [autoFocus])

  const focusBox = (index: number) => {
    const el = refs.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]
    el?.focus()
    el?.select()
  }

  const commit = (next: string[]) => {
    onChange(next)
    if (next.every((digit) => digit !== '')) onComplete?.(next.join(''))
  }

  const writeFrom = (index: number, digits: string) => {
    const next = [...value]
    let i = index
    for (const digit of digits) {
      if (i >= CODE_LENGTH) break
      next[i] = digit
      i += 1
    }
    commit(next)
    return i
  }

  const handleChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (!digits) return
    const after = writeFrom(index, digits)
    focusBox(after >= CODE_LENGTH ? CODE_LENGTH - 1 : after)
  }

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const next = [...value]
      if (next[index]) {
        next[index] = ''
        onChange(next)
        focusBox(index)
      } else if (index > 0) {
        next[index - 1] = ''
        onChange(next)
        focusBox(index - 1)
      }
      return
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focusBox(index - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focusBox(index + 1)
    }
  }

  const handlePaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '')
    if (!digits) return
    e.preventDefault()
    if (digits.length >= CODE_LENGTH) {
      commit(digits.slice(0, CODE_LENGTH).split(''))
      focusBox(CODE_LENGTH - 1)
    } else {
      const after = writeFrom(index, digits)
      focusBox(after >= CODE_LENGTH ? CODE_LENGTH - 1 : after)
    }
  }

  return (
    <div className="flex w-full items-center gap-2" role="group" aria-label={label}>
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} ${index + 1}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          onFocus={(e) => e.currentTarget.select()}
          data-testid="code-box"
          className={cx(
            'num h-14 min-w-0 flex-1 rounded-[14px] border border-hairline bg-card text-center text-[24px] font-semibold text-ink outline-none transition-[border-color,box-shadow]',
            'focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-50',
          )}
        />
      ))}
    </div>
  )
}
