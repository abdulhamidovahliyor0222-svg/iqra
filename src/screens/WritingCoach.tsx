import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, Check, Loader2, PenLine, Sparkles } from 'lucide-react'
import { cx } from '../components/ui'
import { actions, useApp } from '../lib/store'
import { writingCheck, type WritingReply } from '../lib/api'
import { pick, useUiLang } from '../lib/i18n'
import { playKo } from '../lib/audio'

/** TOPIK II 쓰기-style prompts (51–54) plus free writing. */
const PROMPTS: { id: string; level: string; uz: string; en: string; topic: string; sample_ko: string }[] = [
  {
    id: 't51',
    level: 'TOPIK II · 51',
    uz: '51-savol: ikkita qisqa gapni to‘ldiring — «약속» mavzusida.',
    en: 'Question 51: complete two short sentences about making a promise.',
    topic: '약속 · promise · TOPIK II 51 (two short sentences)',
    sample_ko: '친구와 약속이 있어서 먼저 가야 해요.',
  },
  {
    id: 't52',
    level: 'TOPIK II · 52',
    uz: '52-savol: jadval ma’lumotini 3–4 gap bilan tasvirlab bering — kutubxona ish vaqti.',
    en: 'Question 52: describe a table in 3–4 sentences — library opening hours.',
    topic: '도서관 이용 시간 설명 · describing a timetable · TOPIK II 52 (3–4 sentences)',
    sample_ko: '도서관은 평일에는 오전 아홉 시부터 밤 열 시까지 엽니다.',
  },
  {
    id: 't53',
    level: 'TOPIK II · 53',
    uz: '53-savol: «Koreyada velosiped» haqida 200 belgi atrofida tushuntiring.',
    en: 'Question 53: write ~200 characters explaining bicycles in Korea.',
    topic: '한국의 자전거 이용 · bicycles in Korea · TOPIK II 53 (around 200 characters, formal -습니다)',
    sample_ko: '한국에서는 자전거를 타는 사람이 많습니다. 자전거 도로가 잘 되어 있습니다.',
  },
  {
    id: 't54',
    level: 'TOPIK II · 54',
    uz: '54-savol: «Normal va ijtimoiy tarmoqlar» mavzusida 2–3 xatboshi yozing.',
    en: 'Question 54: write 2–3 paragraphs on social media and daily life.',
    topic: '사회관계망과 일상생활 · social media and daily life · TOPIK II 54 (2–3 paragraphs, essay)',
    sample_ko: '요즘 사람들은 사회관계망을 통해 많은 정보를 얻습니다.',
  },
  {
    id: 'free',
    level: 'Erkin mavzu',
    uz: 'Erkin yozuv — bugun haqingizda, koreyscha. Xatolaringizni AI Ustoz tuzatadi.',
    en: 'Free write — anything in Korean. AI Ustoz corrects your mistakes.',
    topic: 'free writing',
    sample_ko: '오늘은 아침에 한국어를 공부하고 친구를 만났어요.',
  },
]

export function WritingCoach({ onBack }: { onBack: () => void }) {
  useUiLang()
  const s = useApp()
  const t = (uz: string, en: string) => pick(uz, en)
  const [promptIdx, setPromptIdx] = useState(0)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<WritingReply | null>(null)
  const [error, setError] = useState('')
  const prompt = PROMPTS[promptIdx]
  const chars = text.replace(/\s/g, '').length

  const check = async () => {
    if (busy || text.trim().length < 8) return
    setBusy(true)
    setError('')
    setResult(null)
    const res = await writingCheck({ text: text.trim(), topic: prompt.topic, level: prompt.id === 't51' || prompt.id === 't52' ? 'topik2' : 'topik2' })
    if (res.ok) {
      setResult(res)
      const score = Number(res.score) || 0
      actions.award({ xp: 10 })
      actions.record({ b: 0.7, correct: score >= 60, source: 'writing', skill: 'grammatika', section: '쓰기', score })
      actions.completeStep('yozma', 45)
    } else {
      setError(res.message || t('Tekshirib bo‘lmadi — keyinroq urinib ko‘ring.', 'Could not check — try again later.'))
    }
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="writing-coach">
      <div className="mx-auto w-full max-w-[760px] px-5 pb-24 pt-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label={t('Orqaga', 'Back')}
            data-testid="writing-back"
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-accent">{t('TOPIK II YOZISH', 'TOPIK II WRITING')}</p>
            <h2 className="t-title leading-tight">{t('Yozma tekshiruv · AI Ustoz', 'Writing correction · AI Ustoz')}</h2>
          </div>
          <span className="chip-blue hidden shrink-0 sm:inline-flex">
            <Sparkles size={11} /> {t('1 AI javob', '1 AI turn')}
          </span>
        </div>

        <div className="scrollbar-none mt-4 flex gap-1.5 overflow-x-auto pb-1">
          {PROMPTS.map((p, i) => (
            <button
              key={p.id}
              onClick={() => { setPromptIdx(i); setResult(null); setError('') }}
              data-testid={`writing-prompt-${p.id}`}
              aria-pressed={promptIdx === i}
              className={cx(
                'tap shrink-0 rounded-full px-3 py-2 text-[12px] font-semibold',
                promptIdx === i ? 'bg-accent text-white' : 'bg-inset text-ink2',
              )}
            >
              {p.level}
            </button>
          ))}
        </div>

        <div className="hero mt-3 p-4">
          <p className="t-secondary font-semibold text-ink">{pick(prompt.uz, prompt.en)}</p>
          <button
            onClick={() => void playKo(prompt.sample_ko, { rate: s.audioRate })}
            className="mt-2 text-left text-[13px] leading-[20px] text-accent"
            lang="ko"
          >
            🔊 {prompt.sample_ko}
          </button>
        </div>

        <div className="card mt-3 p-4">
          <label className="t-micro text-ink3" htmlFor="writing-input">
            {t('KOREYSCHA YOZUVINGIZ', 'YOUR KOREAN WRITING')}
          </label>
          <textarea
            id="writing-input"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1000))}
            rows={6}
            lang="ko"
            placeholder={t('Koreyscha yozing… (kamida 8 belgi)', 'Write in Korean… (at least 8 characters)')}
            data-testid="writing-input"
            className="t-body mt-2 w-full resize-y rounded-[14px] border border-hairline bg-inset px-3.5 py-3 text-ink outline-none placeholder:text-ink3 focus:border-accent"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="t-caption num text-ink3">
              {chars} {t('belgi', 'chars')} · {t('AI Ustoz tuzatadi va tabiiyroq variantini beradi', 'AI Ustoz fixes it and gives a more natural version')}
            </span>
            <button
              onClick={() => void check()}
              disabled={busy || text.trim().length < 8}
              data-testid="writing-check"
              className="btn-primary tap h-11 min-h-0 w-auto px-5 text-[13.5px]"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <PenLine size={16} />}
              {busy ? t('Tekshirilmoqda…', 'Checking…') : t('Tekshirish', 'Check')}
            </button>
          </div>
          {error && (
            <p className="t-caption mt-2 rounded-[10px] bg-warn/15 px-3 py-2 text-warn" role="status" data-testid="writing-error">
              {error}
            </p>
          )}
        </div>

        {result && result.ok && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-3" data-testid="writing-result">
            <div className="card p-4">
              <div className="flex items-center gap-3">
                <span className={cx('num grid h-12 w-12 shrink-0 place-items-center rounded-full text-[16px] font-extrabold text-white', (result.score ?? 0) >= 70 ? 'bg-good' : 'bg-accent')}>
                  {result.score ?? 0}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-micro text-ink3">{t('YOZUV BAҲOSI (TAXMINIY)', 'WRITING SCORE (ESTIMATE)')}</p>
                  <p className="t-secondary mt-0.5 text-ink2">
                    {(result.corrections?.length ?? 0) > 0
                      ? t(`${result.corrections?.length} ta tuzatish kiritildi`, `${result.corrections?.length} corrections applied`)
                      : t('Xato topilmadi — ajoyib!', 'No mistakes found — great!')}
                  </p>
                </div>
                <span className="chip-warn shrink-0">{t('taxminiy', 'estimate')}</span>
              </div>
            </div>

            <div className="card p-4">
              <p className="t-micro text-ink3">{t('TUZATILGAN KOREYSCHA', 'CORRECTED KOREAN')}</p>
              <p className="mt-1.5 text-[15.5px] leading-[27px] text-ink" lang="ko" data-testid="writing-corrected">
                {result.corrected_ko}
              </p>
              <div className="hairline my-3" />
              <p className="t-micro text-ink3">{t('TABIIY KOREYSCHA', 'NATURAL KOREAN')}</p>
              <p className="mt-1.5 text-[15.5px] leading-[27px] text-ink" lang="ko" data-testid="writing-natural">
                {result.natural_ko}
              </p>
            </div>

            {(result.corrections?.length ?? 0) > 0 && (
              <div className="card p-4">
                <p className="t-micro text-ink3">{t('INLINE TUZATISHLAR', 'INLINE CORRECTIONS')}</p>
                <div className="mt-2 space-y-2.5">
                  {result.corrections!.map((c, i) => (
                    <div key={i} className="rounded-[13px] bg-inset p-3" data-testid={`writing-correction-${i}`}>
                      <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold" lang="ko">
                        <span className="rounded-[7px] bg-badSoft px-2 py-0.5 text-bad line-through decoration-bad/50">{c.from_ko}</span>
                        <span className="text-ink3">→</span>
                        <span className="rounded-[7px] bg-goodSoft px-2 py-0.5 text-good">{c.to_ko}</span>
                      </div>
                      <p className="t-caption mt-1.5 text-ink2">{pick(c.why_uz, c.why_en)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(result.feedback_uz || result.feedback_en) && (
              <div className="rounded-[16px] bg-accentSoft p-4">
                <p className="t-secondary flex items-start gap-2 text-ink">
                  <Check size={16} className="mt-[2px] shrink-0 text-accent" />
                  <span>{pick(result.feedback_uz ?? '', result.feedback_en ?? '')}</span>
                </p>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}
