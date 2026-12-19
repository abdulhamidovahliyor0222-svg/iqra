import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, IdCard, Image as ImageIcon, Info, Loader2, MapPin } from 'lucide-react'
import { cx } from './ui'
import { useCloud } from '../lib/api'
import { pick } from '../lib/i18n'

/**
 * The registration assistant: official links, the document list and a step checklist in Uzbek, and
 * the fields the learner will retype on the government site. It never submits anything — the last
 * step is always the official site, and the card says so.
 */

type Site = 'kiip' | 'topik'

const SITES: Record<
  Site,
  { name: string; url: string; host: string; note: string; note_en: string; steps: { title: string; detail: string; title_en: string; detail_en: string }[] }
> = {
  kiip: {
    name: 'KIIP · 사회통합프로그램',
    url: 'https://www.socinet.go.kr',
    host: 'socinet.go.kr',
    note: 'KIIP arizasi faqat socinet.go.kr orqali qabul qilinadi. Sayt koreyscha — ro‘yxatdan o‘tish uchun 회원가입.',
    note_en: 'KIIP applications are accepted only through socinet.go.kr. The site is in Korean — choose 회원가입 to register.',
    steps: [
      { title: 'socinet.go.kr da hisob oching', detail: '회원가입 → 외국인 (foreigner) tanlang, ARC raqami va email bilan.', title_en: 'Create an account on socinet.go.kr', detail_en: '회원가입 → choose 외국인 (foreigner), with your ARC number and email.' },
      { title: '사전평가 (darajalash testi) ga yoziling', detail: '시험 신청 → 사전평가. Busan uchun markazni tanlang; joylar cheklangan.', title_en: 'Register for 사전평가 (placement test)', detail_en: '시험 신청 → 사전평가. Choose a centre for Busan; seats are limited.' },
      { title: 'Test topshiring va daraja oling', detail: 'Natijaga qarab 1–5-bosqichga taqsimlanasiz. 0–1-bosqich bepul.', title_en: 'Take the test and get your level', detail_en: 'You are placed in Level 1–5 by your result. Levels 0–1 are free.' },
      { title: 'Guruhga yoziling', detail: '수강 신청 → markaz va vaqtni tanlang. KIIP odatda haftada 2–3 kun.', title_en: 'Enrol in a class', detail_en: '수강 신청 → choose a centre and time. KIIP usually meets 2–3 days a week.' },
      { title: 'To‘lov va tasdiqni tekshiring', detail: 'To‘lov holati «결제완료» bo‘lishi kerak; tasdiqni ekrandan saqlab oling.', title_en: 'Check payment and confirmation', detail_en: 'The payment status must read «결제완료»; save the confirmation on screen.' },
    ],
  },
  topik: {
    name: 'TOPIK · 한국어능력시험',
    url: 'https://www.topik.go.kr',
    host: 'topik.go.kr',
    note: 'TOPIK arizasi topik.go.kr da, belgilangan ariza davrida ochiladi. Joylar tez tugaydi — birinchi kuni yozilish tavsiya etiladi.',
    note_en: 'TOPIK registration opens on topik.go.kr during the announced application period. Seats go fast — register on the first day.',
    steps: [
      { title: 'topik.go.kr da hisob oching', detail: '회원가입 → 개인 (individual). Email va ARC ma’lumotlari kerak.', title_en: 'Create an account on topik.go.kr', detail_en: '회원가입 → 개인 (individual). You need your email and ARC details.' },
      { title: 'Imtihon sanasi va markazni tanlang', detail: '시험 접수 → 지역 (Busan) → markaz. TOPIK I yoki TOPIK II ni tanlang.', title_en: 'Choose the test date and centre', detail_en: '시험 접수 → 지역 (Busan) → centre. Choose TOPIK I or TOPIK II.' },
      { title: 'Rasm yuklang', detail: '3×4 sm, oq fon, yuz aniq ko‘rinadigan rasm (JPG). Eski rasm rad etiladi.', title_en: 'Upload a photo', detail_en: '3×4 cm, white background, face clearly visible (JPG). Old photos are rejected.' },
      { title: 'To‘lovni yakunlang', detail: 'Karta yoki bank o‘tkazmasi. To‘lov qilinmasa ariza bekor bo‘ladi.', title_en: 'Complete the payment', detail_en: 'Card or bank transfer. If payment is not made, the application is cancelled.' },
      { title: 'Ariza raqamini saqlang', detail: '수험번호 ni ekranga saqlang — imtihon kuni ARC bilan birga kerak.', title_en: 'Save your application number', detail_en: 'Keep 수험번호 on your screen — you need it with your ARC on test day.' },
    ],
  },
}

export function RegistrarCard({ site = 'kiip', compact }: { site?: Site; compact?: boolean }) {
  const cloud = useCloud()
  const [active, setActive] = useState<Site>(site)
  const [done, setDone] = useState<string[]>([])
  const [copied, setCopied] = useState('')

  const key = `kiip-uz.registrar.${active}.v1`
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(key) ?? '[]'))
    } catch {
      setDone([])
    }
  }, [key])

  const toggle = (title: string) => {
    const next = done.includes(title) ? done.filter((d) => d !== title) : [...done, title]
    setDone(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* still works this session */
    }
  }

  const copy = async (value: string) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(value)
      window.setTimeout(() => setCopied(''), 1500)
    } catch {
      /* the value is visible to copy by hand */
    }
  }

  const cfg = SITES[active]
  const progress = Math.round((done.length / cfg.steps.length) * 100)

  return (
    <section className={cx('card p-4', compact && 'p-3.5')} data-testid="registrar-card">
      <div className="flex items-start gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft text-accent">
          <MapPin size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-micro text-accent">RO‘YXATDAN O‘TISH YORDAMCHISI</p>
          <h3 className="t-headline mt-0.5">Rasmiy saytda yakunlang</h3>
          <p className="t-caption mt-0.5 text-ink2">
            Quyidagi qadamlar tayyorgarlik uchun. Yakuniy ariza va to‘lov faqat rasmiy hukumat saytida.
          </p>
        </div>
      </div>

      <div className="mt-3 flex rounded-full bg-inset p-1">
        {(['kiip', 'topik'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setActive(s)}
            aria-pressed={active === s}
            className={cx(
              'flex min-h-[44px] flex-1 items-center justify-center rounded-full px-2 py-2 text-[12.5px] font-semibold transition-colors',
              active === s ? 'bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,.10)]' : 'text-ink2',
            )}
          >
            {s === 'kiip' ? 'KIIP' : 'TOPIK'}
          </button>
        ))}
      </div>

      <a
        href={cfg.url}
        target="_blank"
        rel="noreferrer noopener"
        className="tap mt-3 flex items-center gap-2 rounded-[11px] bg-accentSoft px-3 py-2.5"
        data-testid="registrar-link"
      >
        <ExternalLink size={14} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="t-secondary block truncate font-semibold text-accent">{cfg.name}</span>
          <span className="t-caption block text-accent">{cfg.host} · rasmiy</span>
        </span>
      </a>

      <div className="mt-3 flex items-center gap-2">
        <div className="bar flex-1">
          <i style={{ width: `${progress}%` }} />
        </div>
        <span className="num t-caption text-ink3">{done.length}/{cfg.steps.length}</span>
      </div>

      <ol className="mt-2 space-y-1.5">
        {cfg.steps.map((st, i) => {
          const on = done.includes(st.title)
          return (
            <li key={st.title}>
              <button
                type="button"
                onClick={() => toggle(st.title)}
                aria-pressed={on}
                className="tap flex w-full items-start gap-2.5 rounded-[10px] px-1 py-1.5 text-left active:bg-inset"
              >
                <span
                  className={cx(
                    'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold',
                    on ? 'border-good bg-good text-white' : 'border-dot text-ink3',
                  )}
                >
                  {on ? <Check size={11} strokeWidth={3.5} /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className={cx('t-secondary block font-semibold', on ? 'text-ink3 line-through' : 'text-ink')}>
                    {pick(st.title, st.title_en)}
                  </span>
                  <span className="t-caption block text-ink3">{pick(st.detail, st.detail_en)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="mt-3 rounded-[11px] bg-inset px-3 py-2.5">
        <p className="t-caption flex items-center gap-1.5 font-semibold text-ink">
          <IdCard size={13} className="text-accent" /> Kerakli hujjatlar
        </p>
        <ul className="t-caption mt-1 space-y-0.5 text-ink2">
          <li>· 외국인등록증 (ARC) — asl nusxa</li>
          <li>· Pasport</li>
          <li>· Rasm 3×4 sm (oq fon) — raqamli nusxa</li>
          <li>· To‘lov kartasi (KIIP/TOPIK bo‘yicha)</li>
        </ul>
        <p className="t-caption mt-1.5 flex items-start gap-1.5 text-ink3">
          <ImageIcon size={12} className="mt-[1px] shrink-0" />
          Rasm talabi: yuz to‘liq ko‘rinadi, fon oq, niqob va quyosh ko‘zoynagi yo‘q.
        </p>
      </div>

      <div className="mt-2.5 rounded-[11px] border border-hairline px-3 py-2.5">
        <p className="t-caption font-semibold text-ink">Nusxalashga tayyor maydonlar</p>
        {[
          ['Ism', cloud.name],
          ['Email', cloud.email],
          ['.handle', cloud.handle],
        ].map(([label, value]) => (
          <div key={label} className="mt-1 flex items-center gap-2">
            <span className="t-caption w-16 shrink-0 text-ink3">{label}</span>
            <span className="t-caption min-w-0 flex-1 truncate text-ink2">{value || '—'}</span>
            <button
              type="button"
              onClick={() => void copy(String(value || ''))}
              disabled={!value}
              aria-label={`${label} nusxalash`}
              className={cx('tap -my-2 -mr-1 grid h-11 w-11 place-items-center rounded-full', copied === value ? 'bg-good text-white' : 'bg-inset text-accent')}
            >
              {copied === value ? <Check size={11} /> : <Copy size={11} />}
            </button>
          </div>
        ))}
        <p className="t-caption mt-1.5 text-ink3">
          ARC raqami va telefonni saytga o‘zingiz kiritasiz — ilova ularni saqlamaydi.
        </p>
      </div>

      <p className="t-caption mt-2.5 flex items-start gap-1.5 text-ink3">
        <Info size={12} className="mt-[1px] shrink-0" />
        {pick(cfg.note, cfg.note_en)}
      </p>
      {cloud.status === 'checking' && (
        <p className="t-caption mt-1 flex items-center gap-1 text-ink3">
          <Loader2 size={11} className="animate-spin" /> Hisob ma’lumoti yuklanmoqda…
        </p>
      )}
    </section>
  )
}
