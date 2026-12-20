import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import {
  AudioLines,
  Brain,
  Check,
  Headphones,
  Lock,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Send,
  Zap,
  Timer,
} from 'lucide-react'
import { cx } from './ui'
import { KiipLogo } from './KiipLogo'
import { pick, useUiLang } from '../lib/i18n'

/**
 * «Best of Iqra» — the product showcase that replaced the bulky install tutorial on the Landing
 * page. Five crisp, high-impact preview cards on the Warm Paper + Sage Teal palette (dark mode
 * follows the same tokens automatically), fully bilingual, and every card is touchable without
 * an account: play the pace analyzer, run the audio player, tap a quiz answer in the 3D Telegram
 * mockup, toggle a Korean correction and peek at an SRS day.
 */
export function BestOfShowcase() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)

  return (
    <section
      id="features"
      className="mx-auto w-full max-w-6xl scroll-mt-24 overflow-x-clip px-5 pt-10 sm:px-6 md:pt-14"
      data-testid="landing-platform-strip"
    >
      <div className="text-center" data-testid="best-of-iqra">
        <p className="t-micro text-accent">{tr('ENG YAXSHI IMKONIYATLAR · JONLI NAMUNA', 'BEST FEATURES · LIVE DEMO')}</p>
        <h2 className="mt-1 flex items-center justify-center gap-2 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">
          <KiipLogo size={28} tone="auto" />
          <span>{tr('Iqra ichida nimalar bor', 'What’s inside Iqra')}</span>
        </h2>
        <p className="t-secondary mx-auto mt-2 max-w-[600px] text-ink2">
          {tr(
            'Besh haqiqiy vosita — sinab ko‘ring: talaffuz tahlili, qulflangan ekranda audio, imtihon va SRS, AI Ustoz va Telegram hamroh.',
            'Five real tools — try them: speaking analysis, lockscreen audio, mocks and SRS, AI Ustoz and a Telegram companion.',
          )}
        </p>
      </div>

      <div
        className="relative mt-6 overflow-hidden rounded-[30px] border border-hairline p-3 sm:p-5 lg:p-7"
        data-testid="showcase-ribbon"
        style={{ background: 'var(--showcase-ribbon)' }}
      >
        {/* floating badges that pop off the frame edges (desktop only) */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <span className="absolute left-[30%] top-1.5 z-10 inline-flex -rotate-2 items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-extrabold text-white shadow-lift">
            74 / 80
          </span>
          <span className="absolute left-2 top-[38%] z-10 inline-flex rotate-3 items-center rounded-full bg-bad px-2.5 py-1 text-[13px] font-black tracking-[-0.1em] text-white shadow-lift">
            ||
          </span>
          <span className="absolute bottom-1 left-[40%] z-10 inline-flex rotate-1 items-center rounded-full bg-card px-3 py-1 text-[11px] font-extrabold text-accent shadow-lift ring-1 ring-hairline">
            1·3·7·14·30
          </span>
          <span className="absolute bottom-[20%] right-3 z-10 inline-flex -rotate-3 items-center rounded-full bg-good px-3 py-1 text-[11px] font-extrabold text-white shadow-lift">
            +10 XP!
          </span>
        </div>
        <div className="relative grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-6">
        <ShowCard
          testId="showcase-speaking"
          icon={<Mic size={17} />}
          badge={tr('AI Gapirish', 'AI Speaking')}
          title={tr('Gapirish va temp tahlili', 'Speaking & Pace Analyzer')}
          desc={tr(
            'Har bir so‘z rangli: aniq, sekin yoki pauza. Referens va sizning ovozingiz yonma-yon.',
            'Every word colour-coded: accurate, slow or paused. Reference vs your voice side by side.',
          )}
          className="lg:col-span-2"
        >
          <SpeakingDemo />
        </ShowCard>

        <ShowCard
          testId="showcase-audio"
          icon={<Headphones size={17} />}
          badge={tr('Ovozli dars', 'Audio Studio')}
          title={tr('Qulflangan ekranda audio', 'Lockscreen audio mode')}
          desc={tr(
            '16 ikki tilli dars: Hangul, KIIP suhbatlari, Hayot Koreyada va TOPIK tinglash. Ekran o‘chsa ham yangraydi.',
            '16 bilingual lessons: Hangul, KIIP dialogues, Life in Korea and TOPIK listening. Keeps playing with the screen locked.',
          )}
          className="lg:col-span-2"
        >
          <AudioDemo />
        </ShowCard>

        <ShowCard
          testId="showcase-exam"
          icon={<Timer size={17} />}
          badge={tr('Imtihon + SRS', 'Mocks + SRS')}
          title={tr('100 ballik sinov va 1·3·7·14·30 takrorlash', '100-pt mocks & 1·3·7·14·30 SRS')}
          desc={tr(
            'KIIP va TOPIK I/II mocklari zaif turini ko‘rsatadi; so‘zlar 1·3·7·14·30 kunlik jadval bilan qaytadi.',
            'KIIP and TOPIK I/II mocks show your weakest type; words return on a 1·3·7·14·30-day schedule.',
          )}
          className="lg:col-span-2"
        >
          <SrsDemo />
        </ShowCard>

        <ShowCard
          testId="showcase-ai"
          icon={<Brain size={17} />}
          badge={tr('AI Ustoz 24/7', 'AI Ustoz 24/7')}
          title={tr('AI Ustoz · Yozma tekshiruv · 1 GB xotira', 'AI Ustoz · Writing Coach · 1 GB vault')}
          desc={tr(
            'Grammatika, insho va har qanday savolga bir zumda javob; TOPIK II yozuvingizni inline tuzatadi.',
            'Instant help with grammar, essays and any question; inline corrections for your TOPIK II writing.',
          )}
          className="md:col-span-2 lg:col-span-3"
        >
          <WritingDemo />
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-accentSoft px-2 py-1 text-[10px] font-semibold text-accent">
              <Zap size={10} /> {tr('Inline tuzatish', 'Inline corrections')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 text-[10px] font-semibold text-ink2">
              {tr('Jonli web qidiruv', 'Live web search')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 text-[10px] font-semibold text-ink2">
              {tr('1 GB shaxsiy xotira', '1 GB personal vault')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 text-[10px] font-semibold text-ink2">
              {tr('PDF · rasm tahlili', 'PDF · image analysis')}
            </span>
          </div>
          <VaultMiniCard />
        </ShowCard>

        <ShowCard
          testId="showcase-telegram"
          icon={<Send size={17} />}
          badge="Telegram"
          title={tr('@iqra_uz_bot — Telefondagi hamroh', '@iqra_uz_bot — Telegram companion')}
          desc={tr(
            '/quiz, /stats, /review va AI Ustoz to‘g‘ridan-to‘g‘ri Telegramda; imtihon va sertifikat xabarlari o‘zi keladi.',
            '/quiz, /stats, /review and AI Ustoz right inside Telegram; mock scores and certificates arrive by themselves.',
          )}
          className="md:col-span-2 lg:col-span-3"
        >
          <div className="lg:-rotate-[1.2deg]">
            <TelegramPhoneMock />
          </div>
        </ShowCard>
        </div>
      </div>
    </section>
  )
}

/* ── 1 · Speaking & Pace Analyzer (interactive) ──────────────────────────── */

const SPEAK_WORDS: { w: string; tone: 'good' | 'warn' | 'bad'; pause?: boolean }[] = [
  { w: '안녕하세요', tone: 'good' },
  { w: '저는', tone: 'warn' },
  { w: '학생이에요', tone: 'bad', pause: true },
]

function SpeakingDemo() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)
  const reduce = useReducedMotion()
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const inView = useInView(wrapRef, { amount: 0.35 })
  const [phase, setPhase] = useState<'idle' | 'ref' | 'mine'>('idle')
  const [focus, setFocus] = useState(0)
  const [run, setRun] = useState(0)
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  // Gentle auto-cycling focus across the word chips before the visitor taps anything.
  useEffect(() => {
    if (reduce || !inView || phase !== 'idle') return
    const t = window.setInterval(() => setFocus((f) => (f + 1) % 3), 1500)
    return () => window.clearInterval(t)
  }, [inView, reduce, phase])

  const play = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
    if (reduce) {
      setPhase('mine')
      setRun((r) => r + 1)
      timers.current.push(window.setTimeout(() => setPhase('idle'), 1600))
      return
    }
    setPhase('ref')
    setRun((r) => r + 1)
    timers.current.push(window.setTimeout(() => setPhase('mine'), 950))
    timers.current.push(window.setTimeout(() => setPhase('idle'), 2300))
  }

  const replay = () => {
    setPhase('idle')
    window.setTimeout(play, 60)
  }

  return (
    <div ref={wrapRef} data-testid="showcase-speaking-demo" data-phase={phase}>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5" aria-hidden>
        {SPEAK_WORDS.map((x, wi) => (
          <span key={x.w} className="inline-flex items-center gap-1.5">
            <motion.span
              animate={{
                scale: phase === 'mine' ? [1, 1.08, 1] : phase === 'idle' && focus === wi ? [1, 1.07, 1] : 1,
                opacity: phase === 'ref' && x.tone !== 'good' ? 0.45 : 1,
                boxShadow: phase === 'idle' && focus === wi ? '0 0 0 2px rgba(56,178,172,0.45)' : '0 0 0 0px rgba(56,178,172,0)',
              }}
              transition={{ duration: 0.35 }}
              className={cx(
                'rounded-[7px] px-1.5 py-0.5 text-[11.5px] font-bold',
                x.tone === 'good' ? 'bg-goodSoft text-good' : x.tone === 'warn' ? 'bg-warn/15 text-warn' : 'bg-badSoft text-bad',
              )}
              lang="ko"
            >
              {x.w}
            </motion.span>
            {x.pause && (
              <motion.span
                animate={reduce ? { opacity: 0.85, scale: 1 } : { opacity: phase === 'mine' ? [0.4, 1, 0.4] : [0.55, 1, 0.55], scale: phase === 'mine' ? [1, 1.25, 1] : [1, 1.16, 1] }}
                transition={{ duration: phase === 'mine' ? 0.7 : 1.4, repeat: phase === 'mine' || reduce ? 0 : Infinity }}
                className="text-[13px] font-black tracking-[-0.1em] text-bad"
              >
                ||
              </motion.span>
            )}
          </span>
        ))}
      </div>

      <div className="mt-2.5 space-y-1.5">
        <div>
          <div className="flex justify-between text-[10px] font-semibold text-ink2">
            <span>{tr('Referens', 'Reference')}</span>
            <span className="num">2.3s</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-inset">
            <motion.span
              key={`ref-${run}`}
              className="block h-full origin-left rounded-full bg-accent"
              animate={{ scaleX: phase === 'ref' ? [0, 0.64] : 0.64 }}
              transition={{ duration: phase === 'ref' ? 0.9 : 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{ width: '64%' }}
            />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[10px] font-semibold text-ink2">
            <span>{tr('Mening ovozim', 'My voice')}</span>
            <span className="num text-warn">3.2s · +0.9s</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-inset">
            <motion.span
              key={`mine-${run}`}
              className="block h-full origin-left rounded-full bg-warn"
              animate={{ scaleX: phase === 'mine' ? [0, 0.9] : phase === 'idle' ? 0.9 : 0.35 }}
              transition={{ duration: phase === 'mine' ? 1.1 : 0.25, ease: [0.16, 1, 0.3, 1] }}
              style={{ width: '90%' }}
            />
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2 rounded-[12px] bg-accentSoft px-2.5 py-2">
        <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-extrabold text-white">74</span>
        <p className="text-[10.5px] font-semibold leading-[14px] text-ink">
          {tr('74 / Maqsad 80 · «Juda yaqin! O‘rtada 1 marta to‘xtadingiz.»', '74 / Goal 80 · “So close! You paused once in the middle.”')}
        </p>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={play}
          data-testid="showcase-speaking-play"
          className="tap inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-accent text-[12px] font-bold text-white"
        >
          <Play size={13} fill="currentColor" /> {tr('Ikkalasini eshitish', 'Play both')}
        </button>
        <button
          type="button"
          onClick={replay}
          data-testid="showcase-speaking-again"
          className="tap inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-card text-[12px] font-bold text-ink2 ring-1 ring-hairline"
        >
          <RefreshCw size={13} /> {tr('Yana', 'Again')}
        </button>
      </div>
    </div>
  )
}

/* ── 2 · Ovozli dars — interactive player preview ────────────────────────── */

function AudioDemo() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)
  const reduce = useReducedMotion()
  const [playing, setPlaying] = useState(false)
  const [lang, setLang] = useState<'uz' | 'en'>('uz')
  const [sec, setSec] = useState(38)

  useEffect(() => {
    if (!playing) return
    const t = window.setInterval(() => setSec((v) => (v >= 92 ? 0 : v + 1)), 1000)
    return () => window.clearInterval(t)
  }, [playing])

  const mmss = `${String(Math.floor(sec / 60)).padStart(1, '0')}:${String(sec % 60).padStart(2, '0')}`

  return (
    <div data-testid="showcase-audio-demo" data-playing={playing ? 'true' : 'false'}>
      <div className="flex items-center gap-2.5 rounded-[14px] bg-card p-2.5 ring-1 ring-hairline">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? tr('To‘xtatish', 'Pause') : tr('Ijro etish', 'Play')}
          data-testid="showcase-audio-play"
          className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-white"
        >
          {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} className="ml-[1px]" fill="currentColor" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] font-bold text-ink">
            {lang === 'uz' ? 'KIIP · Do‘konda suhbat' : 'KIIP · At the shop'}
          </p>
          <p className="t-caption num text-[9.5px] text-ink3">
            {tr('2/4', '2/4')} · {mmss} / 1:32 · 1.0×
          </p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-inset">
            <span className="block h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (sec / 92) * 100)}%` }} />
          </div>
        </div>
        {/* live waveform (transform-only bars) */}
        <div className="flex h-9 shrink-0 items-end gap-[3px]" aria-hidden>
          {[0.4, 0.9, 0.6, 1, 0.5, 0.8].map((h, i) => (
            <motion.span
              key={i}
              className="w-[3px] origin-bottom rounded-full bg-accent"
              style={{ height: `${h * 100}%` }}
              animate={
                reduce
                  ? { scaleY: 0.45 }
                  : playing
                    ? { scaleY: [0.35, 1, 0.5, 0.85, 0.3] }
                    : { scaleY: [0.3, 0.72, 0.4, 0.62, 0.26] }
              }
              transition={{ duration: (playing ? 0.9 : 2.4) + i * 0.14, repeat: reduce ? 0 : Infinity, ease: 'easeInOut', delay: i * 0.08 }}
            />
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setLang('uz')}
          aria-pressed={lang === 'uz'}
          data-testid="showcase-audio-lang-uz"
          className={cx('tap rounded-full px-2 py-1 text-[10px] font-bold', lang === 'uz' ? 'bg-accent text-white' : 'bg-inset text-ink2')}
        >
          UZ
        </button>
        <button
          type="button"
          onClick={() => setLang('en')}
          aria-pressed={lang === 'en'}
          data-testid="showcase-audio-lang-en"
          className={cx('tap rounded-full px-2 py-1 text-[10px] font-bold', lang === 'en' ? 'bg-accent text-white' : 'bg-inset text-ink2')}
        >
          EN
        </button>
        <motion.span
          animate={reduce ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="inline-flex items-center gap-1 rounded-full bg-accentSoft px-2 py-1 text-[10px] font-semibold text-accent"
        >
          <Lock size={10} /> {tr('Lockscreen pleyer', 'Lockscreen player')}
        </motion.span>
        <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 text-[10px] font-semibold text-ink2">
          <AudioLines size={10} /> {tr('Mini-pleyer', 'Mini-player')}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 text-[10px] font-semibold text-ink2">
          <Zap size={10} /> {tr('AI Ustoz hamrohi', 'AI Ustoz companion')}
        </span>
      </div>
    </div>
  )
}

/* ── 3 · Weak-type + SRS ladder (interactive days) ───────────────────────── */

function SrsDemo() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)
  const reduce = useReducedMotion()
  const [day, setDay] = useState(7)

  return (
    <div data-testid="showcase-exam-demo">
      <div className="space-y-1.5">
        {[
          { l: '듣기', n: tr('Tinglash', 'Listening'), p: 92, bad: false },
          { l: '읽기', n: tr('O‘qish', 'Reading'), p: 68, bad: false },
          { l: '문법', n: tr('Grammatika', 'Grammar'), p: 55, bad: true },
        ].map((r) => (
          <div key={r.l} className={cx('rounded-[10px] px-1.5 py-1', r.bad && 'bg-badSoft')}>
            <div className="flex justify-between text-[10px] font-semibold text-ink2">
              <span><span lang="ko">{r.l}</span> · {r.n}</span>
              <span className="num">{r.p}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-inset">
              {r.bad ? (
                <motion.span
                  className="block h-full rounded-full bg-bad"
                  style={{ width: `${r.p}%` }}
                  animate={reduce ? undefined : { opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                />
              ) : (
                <span className={cx('block h-full rounded-full', 'bg-good')} style={{ width: `${r.p}%` }} />
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] font-semibold text-bad">
        {tr('Eng zaif: 문법 — «Zaif tur ustida mashq» 6 savollik mashq tuzadi.', 'Weakest: grammar — «Practice weak area» builds a 6-question drill.')}
      </p>
      <div className="mt-2.5 flex items-center gap-1.5" role="group" aria-label="SRS interval">
        {[1, 3, 7, 14, 30].map((d) => (
          <motion.button
            key={d}
            type="button"
            onClick={() => setDay(d)}
            aria-pressed={day === d}
            data-testid={`showcase-srs-${d}`}
            animate={day === d && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={{ duration: 1.6, repeat: day === d && !reduce ? Infinity : 0, ease: 'easeInOut' }}
            className={cx(
              'num h-6 flex-1 rounded-full text-[10px] font-bold transition-colors',
              day === d ? 'bg-accent text-white' : d < day ? 'bg-accentSoft text-accent' : 'bg-inset text-ink3',
            )}
          >
            {d}{tr('k', 'd')}
          </motion.button>
        ))}
      </div>
      <p className="t-caption mt-1.5 text-[10px] text-ink2" data-testid="showcase-srs-note">
        {tr(`${day} kundan keyin yana takrorlanadi · takrorlash jadvali`, `Comes back in ${day} day${day > 1 ? 's' : ''} · spaced review`)}
      </p>
    </div>
  )
}

/* ── 4 · Writing Coach (tap to toggle correction + word lookup) ───────────── */

function WritingDemo() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)
  const [fixed, setFixed] = useState(false)
  const [word, setWord] = useState<null | { ko: string; uz: string; en: string }>(null)

  const words: { ko: string; uz: string; en: string }[] = [
    { ko: '저는', uz: 'men', en: 'I' },
    { ko: '학생', uz: 'talaba', en: 'student' },
    { ko: '이에요', uz: '…dir (hurmatli)', en: 'am/is (polite)' },
  ]

  return (
    <div data-testid="showcase-ai-demo" data-fixed={fixed ? 'true' : 'false'}>
      <button
        type="button"
        onClick={() => {
          setFixed((f) => !f)
          setWord(null)
        }}
        data-testid="showcase-ai-toggle"
        className="tap w-full rounded-[12px] bg-card p-2.5 text-left ring-1 ring-hairline"
        aria-pressed={fixed}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="t-micro text-[9px] text-ink3">{tr('BOSING — TUZATISH', 'TAP — CORRECTION')}</span>
          <span className={cx('rounded-full px-1.5 py-0.5 text-[9px] font-bold', fixed ? 'bg-goodSoft text-good' : 'bg-warn/15 text-warn')}>
            {fixed ? tr('AI tuzatildi ✓', 'AI corrected ✓') : tr('Xom yozuv', 'Raw')}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-[17px]" lang="ko">
          {fixed ? (
            <span className="text-ink">
              저는 <span className="rounded bg-goodSoft px-1 font-bold text-good">학생이에요</span>
            </span>
          ) : (
            <span className="text-ink2 line-through decoration-bad/60">저는 학생이요</span>
          )}
        </p>
      </button>

      {/* tap-any-word chips */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {words.map((w) => (
          <button
            key={w.ko}
            type="button"
            onClick={() => setWord((cur) => (cur?.ko === w.ko ? null : w))}
            data-testid={`showcase-word-${w.ko}`}
            className={cx(
              'tap rounded-[8px] px-2 py-1 text-[11px] font-bold transition-colors',
              word?.ko === w.ko ? 'bg-accent text-white' : 'bg-card text-accent ring-1 ring-hairline',
            )}
            lang="ko"
          >
            {w.ko}
          </button>
        ))}
      </div>
      <div className="mt-2 min-h-[34px] rounded-[12px] px-2.5 py-1.5" data-testid="showcase-word-meaning">
        {word ? (
          <p className="text-[10.5px] font-semibold leading-[15px] text-ink">
            <span lang="ko" className="font-bold text-accent">{word.ko}</span> — {tr(word.uz, word.en)}
          </p>
        ) : (
          <p className="text-[10.5px] font-semibold leading-[15px] text-good">
            <Check size={12} className="mr-1 inline text-good" />
            {tr('AI Ustoz: «-이에요» to‘g‘ri shakl · tabiiy va ravon.', 'AI Ustoz: «-이에요» is the right form · natural and fluent.')}
          </p>
        )}
      </div>
    </div>
  )
}

/* ── 4b · 1 GB Vault + live web search mini-card (typing cursor) ─────────── */

const SEARCH_QUERIES: { uz: string; en: string }[] = [
  { uz: 'KIIP 2027 imtihon sanasi…', en: 'KIIP 2027 exam dates…' },
  { uz: 'TOPIK II 쓰기 54-savol namunasi…', en: 'TOPIK II 쓰기 question 54 sample…' },
  { uz: 'Busan universiteti qabul muddati…', en: 'Busan university application deadline…' },
]

function VaultMiniCard() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)
  const reduce = useReducedMotion()
  const [qIdx, setQIdx] = useState(0)
  const [typed, setTyped] = useState(0)
  const full = tr(SEARCH_QUERIES[qIdx].uz, SEARCH_QUERIES[qIdx].en)

  useEffect(() => {
    if (reduce) {
      setTyped(full.length)
      return
    }
    setTyped(0)
    const t = window.setInterval(() => {
      setTyped((n) => {
        if (n >= full.length) {
          window.clearInterval(t)
          window.setTimeout(() => setQIdx((i) => (i + 1) % SEARCH_QUERIES.length), 1600)
          return n
        }
        return n + 1
      })
    }, 55)
    return () => window.clearInterval(t)
  }, [qIdx, full, reduce])

  return (
    <div className="mt-2.5 rounded-[14px] bg-card p-2.5 ring-1 ring-hairline" data-testid="showcase-vault">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-inset px-2.5 py-1.5">
          <Zap size={11} className="shrink-0 text-accent" />
          <span className="truncate text-[10.5px] font-semibold text-ink">
            {full.slice(0, typed)}
            <span className="text-accent">▍</span>
          </span>
        </div>
        <span className="shrink-0 rounded-full bg-accentSoft px-2 py-1 text-[9.5px] font-bold text-accent">
          {tr('Jonli qidiruv', 'Live search')}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-accentSoft text-accent">
          <Check size={13} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[10px] font-bold text-ink">
            <span>{tr('1 GB shaxsiy xotira', '1 GB personal vault')}</span>
            <span className="num text-ink3">2.1 / 4.8 GB</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-inset">
            <motion.span
              className="block h-full rounded-full bg-accent"
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 0.44 }}
              viewport={{ once: true }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              style={{ width: '100%', transformOrigin: 'left' }}
            />
          </div>
        </div>
        <span className="t-caption shrink-0 text-[9.5px] text-ink3">PDF · {tr('rasm', 'image')} · MP3</span>
      </div>
    </div>
  )
}

/* ── 5 · 3D Telegram chat mockup (tap A/B/C/D) ───────────────────────────── */

function TelegramPhoneMock() {
  useUiLang()
  const tr = (uz: string, en: string) => pick(uz, en)
  const reduce = useReducedMotion()
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const inView = useInView(wrapRef, { amount: 0.35 })
  const [chosen, setChosen] = useState<number | null>(null)
  const [showMock, setShowMock] = useState(false)
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  // Auto-demo until the visitor taps an answer themselves.
  useEffect(() => {
    if (reduce || !inView || chosen !== null) return
    let phase = 0
    const loop = () => {
      phase = (phase + 1) % 4
      if (phase === 0) {
        setShowMock(false)
        setChosen(null)
      } else if (phase === 1) {
        setShowMock(false)
        setChosen(null)
      } else if (phase === 2) {
        setChosen(0)
        setShowMock(false)
      } else {
        setShowMock(true)
      }
    }
    const t = window.setInterval(loop, 1750)
    return () => window.clearInterval(t)
  }, [inView, reduce, chosen])

  const choose = (i: number) => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
    setChosen(i)
    setShowMock(false)
    timers.current.push(window.setTimeout(() => setShowMock(true), 1300))
  }

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
    setChosen(null)
    setShowMock(false)
  }

  // Hover tilt via motion values (transform only, 60fps)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rotateX = useSpring(rx, { stiffness: 220, damping: 24, mass: 0.6 })
  const rotateY = useSpring(ry, { stiffness: 220, damping: 24, mass: 0.6 })
  const glareX = useTransform(ry, [-10, 10], ['18%', '82%'])
  const glareBg = useTransform(glareX, (x) => `radial-gradient(220px circle at ${x} 0%, rgba(255,255,255,0.28), transparent 62%)`)

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce) return
    const r = wrapRef.current?.getBoundingClientRect()
    if (!r) return
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    ry.set(px * 16)
    rx.set(-py * 12)
  }
  const onLeave = () => {
    rx.set(0)
    ry.set(0)
  }

  const answered = chosen !== null
  const correct = chosen === 0
  const options: { k: string; v: string; en: string }[] = [
    { k: '🇦', v: 'suv', en: 'water' },
    { k: '🇧', v: 'uy', en: 'house' },
    { k: '🇨', v: 'olma', en: 'apple' },
    { k: '🇩', v: 'guruch', en: 'rice' },
  ]

  return (
    <div
      ref={wrapRef}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="relative overflow-hidden rounded-[16px] bg-gradient-to-br from-[#0b2a2c] via-[#123c3e] to-[#1b585a] p-3"
      style={{ perspective: 900 }}
      data-testid="showcase-telegram-phone"
      data-chosen={chosen === null ? '' : String(chosen)}
    >
      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative mx-auto w-full max-w-[280px] overflow-hidden rounded-[24px] border border-white/15 bg-[#0d1b20]/95 p-2.5 shadow-[0_26px_60px_-24px_rgba(0,0,0,0.9)]"
      >
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 opacity-25" style={{ background: glareBg }} />
        <div className="relative flex items-center gap-2 border-b border-white/10 pb-2">
          <img src="/iqra-logo-luminous.png" alt="Iqra logotipi" width={32} height={32} loading="lazy" decoding="async" className="h-8 w-8 rounded-full bg-white/10 object-contain p-0.5" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-bold leading-[14px] text-white">@iqra_uz_bot</p>
            <p className="text-[9px] text-[#8fdcd5]">{tr('Iqra · AI Ustoz hamrohi', 'Iqra · AI Ustoz companion')}</p>
          </div>
          <button
            type="button"
            onClick={reset}
            aria-label={tr('Qaytadan', 'Replay')}
            data-testid="tgseq-reset"
            className="tap grid h-6 w-6 place-items-center rounded-full bg-white/10 text-white/80"
          >
            <RefreshCw size={11} />
          </button>
        </div>

        <div className="relative mt-2 space-y-1.5 overflow-hidden">
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            className="ml-auto w-fit rounded-[13px] rounded-br-[4px] bg-[#2a9d8f] px-2.5 py-1.5 text-[11px] font-bold text-white"
            data-testid="tgseq-quiz"
          >
            /quiz
          </motion.div>

          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[92%] rounded-[13px] rounded-bl-[4px] bg-white/[0.08] px-2.5 py-2 ring-1 ring-white/10"
            data-testid="tgseq-question"
          >
            <p className="text-[10px] font-bold text-[#9fe7df]">Tez Quiz · Q2</p>
            <p className="mt-0.5 text-[11px] font-semibold leading-[16px] text-white">«물» {tr('qaysi so‘z?', 'means…')}</p>
          </motion.div>

          <div className="grid grid-cols-2 gap-1" data-testid="tgseq-options">
            {options.map((o, i) => {
              const picked = chosen === i
              const isRight = i === 0
              const revealed = answered && (picked || (isRight && chosen !== null))
              return (
                <motion.button
                  key={o.k}
                  type="button"
                  onClick={() => choose(i)}
                  whileTap={{ scale: 0.95 }}
                  animate={{
                    scale: picked ? [1, 1.07, 1] : 1,
                    backgroundColor:
                      revealed && isRight
                        ? 'rgba(46,143,91,0.85)'
                        : picked && !isRight
                          ? 'rgba(194,69,61,0.8)'
                          : 'rgba(255,255,255,0.08)',
                  }}
                  transition={{ duration: 0.3 }}
                  data-testid={`tgseq-opt-${i}`}
                  className="block rounded-[9px] px-1.5 py-1.5 text-center text-[10px] font-semibold text-white"
                >
                  {o.k} {langOf(o, tr)}{revealed && isRight ? ' ✓' : picked && !isRight ? ' ✗' : ''}
                </motion.button>
              )
            })}
          </div>

          {answered && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className={cx(
                'flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 ring-1',
                correct ? 'bg-good/20 ring-good/40' : 'bg-bad/20 ring-bad/40',
              )}
              data-testid="tgseq-xp"
            >
              <span className={cx('num rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white', correct ? 'bg-good' : 'bg-bad')}>
                {correct ? '+10 XP!' : '+1 XP'}
              </span>
              <span className="text-[10px] font-semibold text-white">
                {correct ? tr('To‘g‘ri javob ✅', 'Correct answer ✅') : tr('To‘g‘ri: 🇦 suv', 'Correct: 🇦 water')}
              </span>
            </motion.div>
          )}

          {showMock && (
            <motion.div
              initial={{ opacity: 0, y: 12, rotateX: -14 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformPerspective: 600 }}
              className="rounded-[13px] bg-white/[0.08] p-2.5 ring-1 ring-white/10"
              data-testid="tgseq-mock"
            >
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold text-[#9fe7df]">TOPIK I mock</p>
                <span className="num rounded-full bg-[#eab308]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#f5d48a]">+40 XP</span>
              </div>
              <div className="mt-1 flex items-end gap-1.5">
                <span className="num text-[22px] font-extrabold leading-[24px] text-white">87</span>
                <span className="mb-0.5 text-[10px] font-semibold text-white/60">/100</span>
                <span className="mb-0.5 ml-auto rounded-full bg-[#38B2AC]/25 px-2 py-0.5 text-[9px] font-bold text-[#9fe7df]">
                  {tr('Zaif: 문법', 'Weak: grammar')}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.span
                  className="block h-full origin-left rounded-full bg-[#38B2AC]"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 0.87 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  style={{ width: '100%' }}
                />
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  )
}

function langOf(o: { v: string; en: string }, tr: (uz: string, en: string) => string) {
  return tr(o.v, o.en)
}

/* ── shared card shell ───────────────────────────────────────────────────── */

function ShowCard({
  testId,
  icon,
  badge,
  title,
  desc,
  children,
  className,
}: {
  testId: string
  icon: React.ReactNode
  badge: string
  title: string
  desc: string
  children: React.ReactNode
  className?: string
}) {
  const reduce = useReducedMotion()
  return (
    <motion.article
      data-testid={testId}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ type: 'spring', stiffness: 70, damping: 18 }}
      className={cx(
        'flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-hairline bg-card p-4 shadow-sm transition-shadow duration-200 hover:shadow-hero sm:p-5',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-accent">{icon}</span>
        <span className="chip-blue text-[10.5px]">{badge}</span>
      </div>
      <h3 className="t-headline mt-3 text-[17.5px] leading-[23px] text-ink">{title}</h3>
      <p className="t-secondary pretty mt-1 text-ink2">{desc}</p>
      <div className="mt-3.5 flex min-w-0 flex-1 flex-col rounded-[16px] bg-inset p-3">{children}</div>
    </motion.article>
  )
}
