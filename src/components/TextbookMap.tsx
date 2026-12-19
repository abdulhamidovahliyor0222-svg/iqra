import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Check, Copy, Search } from 'lucide-react'
import { cx } from './ui'
import { pick } from '../lib/i18n'
import { KIIP_TEXTBOOKS } from '../data/textbooks'

/**
 * Official KIIP textbook map (0–5): social-integration Korean (한국어와 한국문화) for levels 0–4 and
 * 한국사회이해 for level 5, with class hours, the fee line, a bookstore search string and a preview
 * of the themes a level practises. Shown in Mashq and in Hayot Koreyada.
 */
export function TextbookMap({ testId = 'textbook-map' }: { testId?: string }) {
  const [level, setLevel] = useState<number>(0)
  const [copied, setCopied] = useState(false)
  const book = KIIP_TEXTBOOKS.find((b) => b.level === level) ?? KIIP_TEXTBOOKS[0]

  const copySearch = async () => {
    try {
      await navigator.clipboard.writeText(book.search)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      /* the search string stays visible */
    }
  }

  return (
    <section className="card con-outer p-2" style={{ ['--con-pad' as string]: '8px' }} data-testid={testId}>
      <div className="con-inner bg-inset/70 p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-accent">
            <BookOpen size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-ink3">{pick('KIIP DARSLIKLAR XARITASI · 0–5', 'KIIP TEXTBOOK MAP · 0–5')}</p>
            <p className="t-headline mt-0.5">
              {pick('Har daraja qaysi rasmiy kitobni o‘qiydi?', 'Which official book does each level use?')}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-6 gap-1.5" role="tablist" aria-label={pick('Daraja tanlang', 'Choose a level')}>
          {KIIP_TEXTBOOKS.map((b) => {
            const on = b.level === level
            return (
              <button
                key={b.level}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setLevel(b.level)}
                data-testid={`textbook-level-${b.level}`}
                className={cx(
                  'tap num flex min-h-[44px] items-center justify-center rounded-[11px] py-2 text-[13px] font-bold transition-colors',
                  on ? 'bg-accent text-white' : 'bg-card text-ink2',
                )}
              >
                {b.level}
              </button>
            )
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={book.level}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.16 }}
            className="mt-3 rounded-[13px] bg-card p-4"
            data-testid="textbook-detail"
          >
            <p className="t-micro text-accent">
              {book.level === 0
                ? pick('0-DARAJA · BOSHLANG‘ICH', 'LEVEL 0 · STARTER')
                : book.level === 5
                  ? pick('5-DARAJA · JAMIYAT', 'LEVEL 5 · SOCIETY')
                  : pick(`${book.level}-DARAJA`, `LEVEL ${book.level}`)}
            </p>
            <h3 className="t-headline mt-1 leading-[24px]" lang="ko">
              {book.title_ko}
            </h3>
            <p className="t-secondary mt-1 text-ink2">{pick(book.subtitle_uz, book.subtitle_en)}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="chip-grey">{pick(book.hours_uz, book.hours_en)}</span>
              <span className="chip-grey">{pick(book.fee_uz, book.fee_en)}</span>
            </div>

            <p className="t-micro mt-3 text-ink3">{pick('ASOSIY MAVZULAR (NAMUNA)', 'MAIN THEMES (PREVIEW)')}</p>
            <ul className="mt-1.5 space-y-1.5">
              {book.themes.map((t) => (
                <li key={t.ko} className="flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  <span className="t-secondary min-w-0 text-ink2">
                    <span className="font-semibold text-ink" lang="ko">
                      {t.ko}
                    </span>{' '}
                    · {pick(t.uz, t.en)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-3 rounded-[12px] bg-inset px-3 py-2.5">
              <p className="t-caption flex items-center gap-1.5 text-ink3">
                <Search size={12} className="shrink-0 text-accent" />
                {pick('Kitob do‘konida qidiruv:', 'Search in a bookstore:')}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink" lang="ko">
                  {book.search}
                </code>
                <button
                  type="button"
                  onClick={() => void copySearch()}
                  aria-label={pick('Qidiruv matnini nusxalash', 'Copy the search text')}
                  className={cx('tap grid h-11 w-11 shrink-0 place-items-center rounded-full', copied ? 'bg-good text-white' : 'bg-card text-accent')}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        <p className="t-caption mt-2.5 text-ink3">
          {pick(
            'Rasmiy nashrlar: 사회통합프로그램 한국어와 한국문화 0–4 va 한국사회이해 (법무부 · 한국이민재단). Mavzular — o‘rganish uchun qisqa ko‘rinish.',
            'Official series: 사회통합프로그램 한국어와 한국문화 0–4 and 한국사회이해 (Ministry of Justice · Korea Immigration Foundation). Themes are a short study preview.',
          )}
        </p>
      </div>
    </section>
  )
}
