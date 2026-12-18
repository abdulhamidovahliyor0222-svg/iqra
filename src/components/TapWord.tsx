import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { BookmarkPlus, Check, Volume2, X } from 'lucide-react'
import { cx } from './ui'
import { findPhraseWith, lookupKo, tokenizeKo } from '../lib/dict'
import { actions } from '../lib/store'
import { playKo } from '../lib/audio'
import { pick, useUiLang } from '../lib/i18n'

/**
 * Tap-any-word Korean sentence: every word is a button. Tapping one opens a quick lookup sheet
 * (meaning from Iqra's own dictionary, romanisation, listen button) with a 1-tap
 * «Save to My Words» button that adds the word to the learner's SRS deck (My Words).
 */
export function TappableKorean({
  text,
  className,
  testId = 'tappable-korean',
}: {
  text: string
  className?: string
  testId?: string
}) {
  useUiLang()
  const tokens = useMemo(() => tokenizeKo(text), [text])
  const [sel, setSel] = useState<{ idx: number; word: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const t = (uz: string, en: string) => pick(uz, en)

  const info = sel ? lookupKo(sel.word) : null
  const phrase = sel && !info ? findPhraseWith(sel.word) : null
  const meaningUz = info?.uz ?? (phrase ? phrase.uz : '')
  const meaningEn = info?.en ?? (phrase ? phrase.en : '')
  const hasMeaning = Boolean(info || phrase)

  const close = () => {
    setSel(null)
    setSaved(false)
  }

  const save = () => {
    if (!sel) return
    actions.addCustomWord({
      ko: sel.word,
      ro: info?.ro,
      uz: meaningUz || sel.word,
      example_ko: text,
      level: 2,
    })
    setSaved(true)
  }

  return (
    <span className={cx('inline', className)} data-testid={testId}>
      {tokens.map((tk, i) =>
        tk.korean ? (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              if (sel?.idx === i) close()
              else {
                setSel({ idx: i, word: tk.word })
                setSaved(false)
              }
            }}
            data-testid={`tap-word-${i}`}
            className={cx(
              'inline rounded-[5px] underline decoration-dotted decoration-accent/45 underline-offset-[3px] transition hover:bg-accentSoft focus:bg-accentSoft',
              sel?.idx === i && 'bg-accentSoft text-accent',
            )}
          >
            {tk.raw}
          </button>
        ) : (
          <span key={i}>{tk.raw}</span>
        ),
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {sel && (
              <motion.div
                key="word-sheet"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 14 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] z-[95] mx-auto max-w-[430px] sm:bottom-6"
                data-testid="tap-word-sheet"
                role="dialog"
                aria-label={sel.word}
              >
                <div className="glassbar rounded-[20px] border border-hairline p-3.5 shadow-lift">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[22px] font-extrabold leading-[28px] text-ink" lang="ko">
                        {sel.word}
                      </p>
                      {info?.ro && <p className="t-caption text-ink3">[{info.ro}]</p>}
                      <p className="t-secondary mt-1 font-semibold text-ink">
                        {hasMeaning ? pick(meaningUz, meaningEn) : t('Lug‘atda hozircha yo‘q — baribir saqlashingiz mumkin.', 'Not in the dictionary yet — you can still save it.')}
                      </p>
                      {phrase && !info && (
                        <p className="t-caption mt-1 text-ink2" lang="ko">
                          {phrase.ko}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={close}
                      aria-label={t('Yopish', 'Close')}
                      data-testid="tap-word-close"
                      className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full bg-inset text-ink2"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void playKo(sel.word)}
                      className="btn-quiet tap h-10 min-h-0 px-3.5 text-[12.5px]"
                      data-testid="tap-word-listen"
                    >
                      <Volume2 size={15} className="text-accent" /> {t('Eshitish', 'Listen')}
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      disabled={saved}
                      data-testid="save-word"
                      className={cx(
                        'tap inline-flex h-10 min-h-0 flex-1 items-center justify-center gap-1.5 rounded-btn px-3.5 text-[12.5px] font-bold',
                        saved ? 'bg-goodSoft text-good' : 'bg-accent text-white',
                      )}
                    >
                      {saved ? <Check size={15} /> : <BookmarkPlus size={15} />}
                      {saved ? t('So‘zlarimga saqlandi ✓', 'Saved to My Words ✓') : t('So‘zlarimga saqlash', 'Save to My Words')}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </span>
  )
}
