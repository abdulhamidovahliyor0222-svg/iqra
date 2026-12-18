import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Keyboard, RotateCcw, Timer } from 'lucide-react'
import { cx } from '../components/ui'
import { SuccessCheck } from '../components/Motion'
import { WORDS } from '../data/vocab'
import { AUDIO_LESSONS } from '../data/audioLessons'
import { actions, useApp } from '../lib/store'
import { pick, useUiLang } from '../lib/i18n'
import { newAttempt, seededShuffle, seedFor } from '../lib/shuffle'

/**
 * Hangeul Typing Sprint — a 60-second typing mini-game in Practice. A Korean word appears; type it
 * with your Korean keyboard (or your phone's Korean IME) and press Enter/Space. Correct words build
 * a combo and move on instantly; a wrong word shows its romanisation and lets you retry.
 * At the end: words per minute, accuracy, personal best and XP (2 per correct word).
 */

const BANK: { ko: string; ro: string; uz: string; en: string }[] = (() => {
  const out: { ko: string; ro: string; uz: string; en: string }[] = []
  const seen = new Set<string>()
  for (const w of WORDS) {
    const ko = w.ko.replace(/[^가-힣]/g, '')
    if (ko.length < 2 || seen.has(ko)) continue
    seen.add(ko)
    out.push({ ko: w.ko, ro: w.ro, uz: w.uz, en: '' })
  }
  for (const l of AUDIO_LESSONS) {
    for (const c of l.flashcards) {
      const ko = c.ko.replace(/[^가-힣\s]/g, '').trim()
      if (ko.length < 2 || seen.has(ko)) continue
      seen.add(ko)
      out.push({ ko: c.ko, ro: c.rom ?? '', uz: c.uz, en: c.en })
    }
  }
  return out
})()

export function TypingSprint({ onBack }: { onBack: () => void }) {
  useUiLang()
  const s = useApp()
  const t = (uz: string, en: string) => pick(uz, en)
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle')
  const [left, setLeft] = useState(60)
  const [input, setInput] = useState('')
  const [idx, setIdx] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [wrong, setWrong] = useState(false)
  const [showRo, setShowRo] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [seed, setSeed] = useState(newAttempt)
  const words = useMemo(() => seededShuffle(BANK, seedFor('typing-sprint', seed)).slice(0, 120), [seed])
  const current = words[idx % Math.max(1, words.length)]

  useEffect(() => {
    if (phase !== 'run') return
    const tId = window.setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000)
    return () => window.clearInterval(tId)
  }, [phase])

  useEffect(() => {
    if (phase === 'run' && left === 0) {
      setPhase('done')
      actions.setTypingBest(correct)
      const xp = correct * 2
      if (xp > 0) actions.award({ xp, correct })
      actions.record({ b: 0.3, correct: attempts > 0 && correct / attempts >= 0.7, source: 'drill', skill: 'soz' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase])

  const start = () => {
    setPhase('run')
    setLeft(60)
    setInput('')
    setCorrect(0)
    setAttempts(0)
    setCombo(0)
    setBestCombo(0)
    setWrong(false)
    setIdx(0)
    setSeed(newAttempt())
    window.setTimeout(() => inputRef.current?.focus(), 60)
  }

  const submit = () => {
    if (phase !== 'run' || !current) return
    const typed = input.replace(/\s+/g, '').trim()
    if (!typed) return
    setAttempts((n) => n + 1)
    if (typed === current.ko.replace(/\s+/g, '')) {
      const nextCombo = combo + 1
      setCombo(nextCombo)
      setBestCombo((b) => Math.max(b, nextCombo))
      setCorrect((n) => n + 1)
      setWrong(false)
      setShowRo(false)
      setInput('')
      setIdx((i) => i + 1)
    } else {
      setCombo(0)
      setWrong(true)
      setShowRo(true)
    }
  }

  const wpm = correct // 60 seconds → correct words == WPM
  const acc = attempts > 0 ? Math.round((correct / attempts) * 100) : 0
  const pct = Math.round((correct / Math.max(1, correct + 1)) * 100)

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="typing-sprint">
      <div className="mx-auto w-full max-w-[620px] px-5 pb-24 pt-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label={t('Orqaga', 'Back')}
            data-testid="typing-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-accent">{t('MASHQ · 60 SONIYA', 'PRACTICE · 60 SECONDS')}</p>
            <h2 className="t-title leading-tight">{t('Hangeul Typing Sprint', 'Hangeul Typing Sprint')}</h2>
          </div>
          <span className="chip-grey num shrink-0">
            🏆 {Math.max(s.typingBest ?? 0, correct)}
          </span>
        </div>

        {phase === 'idle' && (
          <div className="card mt-5 p-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accentSoft text-accent">
              <Keyboard size={28} />
            </span>
            <h3 className="t-headline mt-3">{t('60 soniyada nechta koreyscha so‘z yozasiz?', 'How many Korean words can you type in 60 seconds?')}</h3>
            <p className="t-secondary mx-auto mt-1.5 max-w-[400px] text-ink2">
              {t(
                'Ekranda so‘z chiqadi — koreys klaviaturasi bilan yozing va Enter bosing. Xato bo‘lsa, romanizatsiya yordam beradi.',
                'A word appears — type it on your Korean keyboard and press Enter. If you miss, the romanisation helps.',
              )}
            </p>
            <button onClick={start} className="btn-primary tap mx-auto mt-5 max-w-[300px]" data-testid="typing-start">
              <Timer size={17} /> {t('Sprintni boshlash', 'Start sprint')}
            </button>
          </div>
        )}

        {phase === 'run' && (
          <>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="chip-blue num gap-1">
                <Timer size={12} /> {left}s
              </span>
              <div className="bar h-2 flex-1">
                <i style={{ width: `${(left / 60) * 100}%`, background: left <= 10 ? 'rgb(var(--c-bad))' : undefined }} />
              </div>
              <span className="chip-good num" data-testid="typing-score">
                ✓ {correct}
              </span>
              {combo >= 2 && <span className="chip-warn num">🔥 {combo}x</span>}
            </div>

            <div className="card mt-4 p-6 text-center" data-testid="typing-card">
              <p className="t-micro text-ink3">{t('SHU SO‘ZNI YOZING', 'TYPE THIS WORD')}</p>
              <p className="mt-2 text-[38px] font-extrabold leading-[46px] tracking-[-0.02em] text-ink" lang="ko" data-testid="typing-word">
                {current?.ko}
              </p>
              <p className="t-secondary mt-1 text-ink2">{t(current?.uz ?? '', current?.en ?? current?.uz ?? '')}</p>
              <button
                type="button"
                onClick={() => setShowRo((v) => !v)}
                className="btn-ghost mt-1 inline-flex text-[12px]"
              >
                {showRo ? (current?.ro || '—') : t('Romanizatsiyani ko‘rsatish', 'Show romanisation')}
              </button>

              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ' || (e.key === 'Spacebar' && input.trim())) {
                    // Space commits the word (a phrase may itself contain a space — only commit on Enter)
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      submit()
                    }
                  }
                }}
                lang="ko"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={t('Koreyscha yozing…', 'Type in Korean…')}
                aria-label={t('Koreyscha so‘z', 'Korean word')}
                data-testid="typing-input"
                className={cx(
                  'mt-3 h-14 w-full rounded-[16px] border-2 bg-inset text-center text-[22px] font-bold text-ink outline-none placeholder:text-[15px] placeholder:font-normal placeholder:text-ink3',
                  wrong ? 'border-bad' : 'border-hairline focus:border-accent',
                )}
              />
              <div className="mt-3 flex gap-2">
                <button onClick={() => setShowRo(true)} className="btn-quiet tap h-11 min-h-0 flex-1 text-[13px]" data-testid="typing-hint">
                  {t('Yordam', 'Hint')}
                </button>
                <button onClick={submit} className="btn-primary tap h-11 min-h-0 flex-1 text-[13px]" data-testid="typing-submit">
                  {t('Tekshirish', 'Check')}
                </button>
              </div>
              {wrong && (
                <p className="t-caption mt-2 text-bad" role="status">
                  {t('Xato — yana urinib ko‘ring.', 'Not quite — try again.')} {showRo && current?.ro ? `[${current.ro}]` : ''}
                </p>
              )}
            </div>
            <p className="t-caption mt-3 text-center text-ink3">
              {t('To‘g‘ri so‘z avtomatik keyingisiga o‘tadi · har bir to‘g‘ri so‘z = 2 XP', 'A correct word moves on by itself · each correct word = 2 XP')}
            </p>
          </>
        )}

        {phase === 'done' && (
          <div className="card mt-5 p-6 text-center" data-testid="typing-result">
            <SuccessCheck size={64} className="mx-auto" />
            <h3 className="t-title mt-2">
              {wpm} {t('so‘z / daqiqa', 'words / min')}
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-[14px] bg-inset px-2 py-3">
                <p className="num text-[20px] font-extrabold text-accent">{wpm}</p>
                <p className="t-caption text-ink3">{t('To‘g‘ri', 'Correct')}</p>
              </div>
              <div className="rounded-[14px] bg-inset px-2 py-3">
                <p className="num text-[20px] font-extrabold text-good">{acc}%</p>
                <p className="t-caption text-ink3">{t('Aniqlik', 'Accuracy')}</p>
              </div>
              <div className="rounded-[14px] bg-inset px-2 py-3">
                <p className="num text-[20px] font-extrabold text-warn">🔥 {bestCombo}</p>
                <p className="t-caption text-ink3">{t('Eng uzun seriya', 'Best combo')}</p>
              </div>
            </div>
            <p className="t-secondary mt-3 text-ink2">
              +{correct * 2} XP · {t('Shaxsiy rekord', 'Personal best')}: {Math.max(s.typingBest ?? 0, correct)}
            </p>
            <div className="mt-4 flex gap-2">
              <button onClick={start} className="btn-quiet tap h-11 min-h-0 flex-1 text-[13px]" data-testid="typing-again">
                <RotateCcw size={14} /> {t('Yana', 'Again')}
              </button>
              <button onClick={onBack} className="btn-primary tap h-11 min-h-0 flex-1 text-[13px]">
                {t('Tugatish', 'Finish')}
              </button>
            </div>
            <p className="t-caption mt-2 text-ink3">{pct}% {t('bosqich', 'pace')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
