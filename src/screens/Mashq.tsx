import { useState } from 'react'
import { BookOpen, Briefcase, ChevronRight, FileVideo, Headphones, Keyboard, Layers, MessagesSquare, Mic, NotebookPen, PenLine, Sparkles } from 'lucide-react'
import { Header, Row, SectionLabel } from '../components/ui'
import { HintPill } from '../components/Hint'
import { TrackExam } from '../components/TrackExam'
import { TRACKS, trackItems, type TrackId } from '../data/topik'
import { dueCards, useApp } from '../lib/store'
import type { StepRoute } from '../lib/plans'
import { WORDS } from '../data/vocab'
import { PASSAGES } from '../data/passages'
import { GRAMMAR, WRITING } from '../data/grammar'
import { TRAPS } from '../data/culture'
import { SPEAKING } from '../data/speaking'
import { VIDEOS } from '../data/videos'
import { MATERIALS } from '../data/materials'
import { HANGUL, HANGUL_TOTAL } from '../data/hangul'
import { pick } from '../lib/i18n'

/**
 * Mashq — Practice hub.
 *
 * v12.1 (#8755) — balanced desktop 2-column layout:
 *   · Left column  · Core Practice (7): Hangul, So‘zlar, Grammatika, O‘qish, Gapirish, Suhbat,
 *                    Xatolar & Madaniyat.
 *   · Right column · UMUMIY KOREYS · TOPIK track drills (3) → Media, Tools & Games (Materiallar,
 *                    Ovozli dars, Hayot Koreyada, Yozma tekshiruv, Hangeul Typing Sprint) →
 *                    SIZNING DARAJANGIZ card — so both columns are nearly identical in height.
 */
export function Mashq({ open }: { open: (r: StepRoute) => void }) {
  const s = useApp()
  const [drill, setDrill] = useState<TrackId | null>(null)
  const due = dueCards(s).length
  const mistakes = s.mistakes.length

  const hangulDone = HANGUL.filter((l) => s.hangul[l.id]).length
  const coreItems = [
    {
      key: 'boshlash' as const,
      title: `0% · Hangul`,
      meta: `${hangulDone}/${HANGUL_TOTAL} ${pick('dars', 'lessons')} · ${pick('noldan boshlash', 'start from zero')}`,
      Icon: Sparkles,
    },
    {
      key: 'sozlar' as const,
      title: "So'zlar",
      meta: due > 0 ? `${due} karta takrorlashga tayyor` : `${WORDS.length} so‘z · SRS`,
      Icon: Layers,
    },
    {
      key: 'grammatika' as const,
      title: 'Grammatika',
      meta: `${GRAMMAR.length} qo‘shimcha mashqi · ${WRITING.length} yozma`,
      Icon: PenLine,
    },
    {
      key: 'oqish' as const,
      title: "O'qish",
      meta: `${PASSAGES.length} matn · 3 peek · TTS`,
      Icon: BookOpen,
    },
    {
      key: 'gapirish' as const,
      title: 'Gapirish',
      meta: `${SPEAKING.length} topshiriq · mikrofon`,
      Icon: Mic,
    },
    {
      key: 'suhbat' as const,
      title: 'Suhbat',
      meta: "4 ssenariy · koreyscha chat + AI tuzatish",
      Icon: MessagesSquare,
    },
    {
      key: 'xatolar' as const,
      title: 'Xatolar & Madaniyat',
      meta: mistakes > 0 ? `${mistakes} xato · ${TRAPS.length} tuzoq` : `xato daftari · ${TRAPS.length} tuzoq`,
      Icon: NotebookPen,
    },
  ]

  const toolItems = [
    {
      key: 'materiallar' as const,
      title: 'Materiallar',
      meta: `${VIDEOS.length} rasmiy video · ${MATERIALS.length} varaqa`,
      Icon: FileVideo,
    },
    {
      key: 'audio' as const,
      title: pick('Ovozli dars', 'Audio lesson'),
      meta: pick('12 audio dars · qulflangan ekran · AI Ustoz hamrohi', '12 audio lessons · lockscreen · AI Ustoz companion'),
      Icon: Headphones,
    },
    {
      key: 'micro' as const,
      title: pick('Hayot Koreyada', 'Life in Korea'),
      meta: pick('4 mikro-yo‘nalish · ish, bank, universitet, viza', '4 micro-tracks · job, bank, university, visa'),
      Icon: Briefcase,
    },
    {
      key: 'writing' as const,
      title: pick('Yozma tekshiruv', 'Writing correction'),
      meta: pick('TOPIK II yozish · AI Ustoz inline tuzatish', 'TOPIK II writing · AI Ustoz inline corrections'),
      Icon: PenLine,
    },
    {
      key: 'typing' as const,
      title: 'Hangeul Typing Sprint',
      meta: pick('60 soniya · tezlik va aniqlik', '60 seconds · speed & accuracy'),
      Icon: Keyboard,
    },
  ]

  const total = coreItems.length + toolItems.length

  if (drill) {
    return (
      <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
        <TrackExam track={drill} mode="drill" onExit={() => setDrill(null)} />
      </div>
    )
  }

  return (
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
      <Header title="Mashq" sub={`${total} ta bo‘lim · hammasi haqiqiy`} right={<HintPill />} />

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        {/* ── LEFT · Core Practice (7) ─────────────────────────────────────── */}
        <div className="min-w-0">
          <SectionLabel right={`${coreItems.length} ${pick('bo‘lim', 'sections')}`}>
            {pick('ASOSIY MASHQLAR', 'CORE PRACTICE')}
          </SectionLabel>
          <div className="card mt-3 overflow-hidden" data-testid="mashq-core">
            {coreItems.map(({ key, title, meta, Icon }, i) => (
              <div key={key} className={i > 0 ? 'border-t border-hairline' : undefined}>
                <Row onClick={() => open(key)} label={`${title} mashqi`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset">
                    <Icon size={18} strokeWidth={1.9} className="text-ink" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="t-headline block truncate">{title}</span>
                    <span className="t-secondary mt-0.5 block truncate text-ink2">{meta}</span>
                  </span>
                  {key === 'xatolar' && mistakes > 0 ? <span className="chip-bad num">{mistakes}</span> : null}
                  <ChevronRight size={17} className="shrink-0 text-ink3" />
                </Row>
              </div>
            ))}
          </div>
        </div>

        {/* ── RIGHT · Tracks (3) → Media, Tools & Games (5) → Your level ───── */}
        <div className="min-w-0 space-y-5">
          <div data-testid="mashq-tracks">
            <SectionLabel right={pick('tezkor mashq', 'quick drill')}>
              {s.track === 'topik' ? 'TOPIK I & II' : s.track === 'kiip' ? 'KIIP · TOPIK' : 'UMUMIY KOREYS · TOPIK'}
            </SectionLabel>
            <div className="card mt-3 overflow-hidden">
              {[...TRACKS.filter((t) => t.id !== 'kiip')]
                .sort((a, b) => {
                  const want = s.track === 'topik' ? 'topik' : s.track === 'general' ? 'general' : 'kiip'
                  const score = (id: string) => (id.startsWith(want) ? 0 : 1)
                  return score(a.id) - score(b.id)
                })
                .map((t, i) => (
                  <div key={t.id} className={i > 0 ? 'border-t border-hairline' : undefined}>
                    <Row onClick={() => setDrill(t.id)} label={`${t.name} mashqi`}>
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset text-[11px] font-bold text-ink2">
                        {t.id === 'topik1' ? 'I' : t.id === 'topik2' ? 'II' : '생'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-headline block truncate">{t.name}</span>
                        <span className="t-secondary mt-0.5 block truncate text-ink2">
                          {trackItems(t.id).length} savol · {t.level}
                        </span>
                      </span>
                      <ChevronRight size={17} className="shrink-0 text-ink3" />
                    </Row>
                  </div>
                ))}
            </div>
          </div>

          <div data-testid="mashq-tools">
            <SectionLabel right={pick('media va vositalar', 'media & tools')}>
              {pick('MEDIA, VOSITALAR VA O‘YINLAR', 'MEDIA, TOOLS & GAMES')}
            </SectionLabel>
            <div className="card mt-3 overflow-hidden">
              {toolItems.map(({ key, title, meta, Icon }, i) => (
                <div key={key} className={i > 0 ? 'border-t border-hairline' : undefined}>
                  <Row onClick={() => open(key)} label={`${title} mashqi`}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset">
                      <Icon size={18} strokeWidth={1.9} className="text-ink" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-headline block truncate">{title}</span>
                      <span className="t-secondary mt-0.5 block truncate text-ink2">{meta}</span>
                    </span>
                    <ChevronRight size={17} className="shrink-0 text-ink3" />
                  </Row>
                </div>
              ))}
            </div>
          </div>

          <div data-testid="mashq-level">
            <SectionLabel>{pick('SIZNING DARAJANGIZ', 'YOUR LEVEL')}</SectionLabel>
            <div className="card mt-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="t-headline min-w-0 truncate">
                  {s.track === 'topik' ? 'TOPIK I & II' : s.track === 'kiip' ? 'KIIP' : pick('Umumiy koreys tili', 'General Korean')}
                </p>
                <span className="chip-blue shrink-0 text-[10.5px]">
                  {s.stage !== null ? `${s.stage}-${pick('bosqich', 'stage')}` : pick('bosqich aniqlanmagan', 'stage not set')}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div className="bar flex-1">
                  <i style={{ width: `${Math.min(100, Math.round((hangulDone / Math.max(1, HANGUL_TOTAL)) * 100))}%` }} />
                </div>
                <span className="num t-caption font-semibold text-ink2">
                  {hangulDone}/{HANGUL_TOTAL} Hangul
                </span>
              </div>
              <p className="t-caption mt-3 leading-[17px] text-ink2">
                Har bir mashq natijasi <span className="text-ink">Natija</span> dagi prognozga qo‘shiladi.
                Xato javoblar avtomatik <span className="text-ink">Xatolar</span> daftariga tushadi.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
