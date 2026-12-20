import { useState } from 'react'
import {
  BookOpen,
  BookOpenText,
  Briefcase,
  ChevronRight,
  FileVideo,
  Headphones,
  Keyboard,
  Layers,
  MessagesSquare,
  Mic,
  NotebookPen,
  PenLine,
  Sprout,
  Timer,
  type LucideIcon,
} from 'lucide-react'
import { Header, Row, SectionLabel } from '../components/ui'
import { HintPill } from '../components/Hint'
import { TrackExam } from '../components/TrackExam'
import { TRACKS, trackItems, type TrackId } from '../data/topik'
import { dueCards, useApp, type StudyTrack } from '../lib/store'
import type { StepRoute } from '../lib/plans'
import { WORDS } from '../data/vocab'
import { PASSAGES } from '../data/passages'
import { GRAMMAR, WRITING } from '../data/grammar'
import { TRAPS } from '../data/culture'
import { SPEAKING } from '../data/speaking'
import { MATERIALS } from '../data/materials'
import { HANGUL, HANGUL_TOTAL } from '../data/hangul'
import { AUDIO_LESSONS } from '../data/audioLessons'
import { STUDIO, studioLang } from '../data/videoStudio'
import { MICRO_TRACKS } from '../data/microTracks'
import { TRACK_META, levelOf, trackPct } from '../data/tracks'
import { pick } from '../lib/i18n'
import { BookMarked } from 'lucide-react'
import { TextbookMap } from '../components/TextbookMap'
import { OralRubricCoach } from '../components/OralRubricCoach'

/**
 * Mashq — Practice hub, strictly on the one active track.
 *
 * The track is chosen once (Onboarding / Settings), so this screen has no track switcher. What it
 * lists is exactly what the chosen track teaches:
 *
 *   general (Umumiy)  Hangul, Words, Grammar, Reading, Speaking, Chat, Errors
 *                     + Video/Audio, Life in Korea, Typing Sprint; quick drill: General Korean
 *   topik             Words, Grammar, Reading, Errors
 *                     + Writing correction, TOPIK videos/audio; quick drills: TOPIK I & II only
 *   kiip              Words, Grammar, Reading, Speaking, Chat, Errors
 *                     + KIIP videos/audio, Life in Korea; quick drills: KIIP written 75 & oral 25 only
 */

type Item = { key: StepRoute; title: string; meta: string; Icon: LucideIcon }

const coreFor = (track: StudyTrack, due: number, mistakes: number, hangulDone: number): Item[] => {
  const all: Record<string, Item> = {
    boshlash: {
      key: 'boshlash',
      title: '0% · Hangul',
      meta: `${hangulDone}/${HANGUL_TOTAL} ${pick('dars', 'lessons')} · ${pick('noldan boshlash', 'start from zero')}`,
      Icon: Sprout,
    },
    sozlar: {
      key: 'sozlar',
      title: "So'zlar",
      meta: due > 0 ? `${due} ${pick('karta takrorlashga tayyor', 'cards ready to review')}` : `${WORDS.length} ${pick('so‘z', 'words')} · SRS`,
      Icon: Layers,
    },
    grammatika: {
      key: 'grammatika',
      title: 'Grammatika',
      meta: `${GRAMMAR.length} ${pick('qo‘shimcha mashqi', 'particle drills')} · ${WRITING.length} ${pick('yozma', 'written')}`,
      Icon: PenLine,
    },
    oqish: {
      key: 'oqish',
      title: "O'qish",
      meta: `${PASSAGES.length} ${pick('matn', 'passages')} · 3 peek · TTS`,
      Icon: BookOpen,
    },
    kutubxona: {
      key: 'kutubxona',
      title: pick('Kutubxona', 'Library'),
      meta: pick('Kitoblar · L0–L5 · PDF yuklash', 'Books · L0–L5 · Upload PDF'),
      Icon: BookOpenText,
    },
    gapirish: {
      key: 'gapirish',
      title: pick('Gapirish', 'Speaking'),
      meta: `${SPEAKING.length} ${pick('topshiriq', 'tasks')} · ${pick('mikrofon', 'microphone')}`,
      Icon: Mic,
    },
    suhbat: {
      key: 'suhbat',
      title: 'Suhbat',
      meta: pick('4 ssenariy · koreyscha chat + AI tuzatish', '4 scenarios · Korean chat + AI correction'),
      Icon: MessagesSquare,
    },
    xatolar: {
      key: 'xatolar',
      title: pick('Xatolar & Madaniyat', 'Mistakes & culture'),
      meta:
        mistakes > 0
          ? `${mistakes} ${pick('xato', 'mistakes')} · ${TRAPS.length} ${pick('tuzoq', 'traps')}`
          : pick(`xato daftari · ${TRAPS.length} tuzoq`, `mistake notebook · ${TRAPS.length} traps`),
      Icon: NotebookPen,
    },
  }
  const order: Record<StudyTrack, StepRoute[]> = {
    general: ['boshlash', 'sozlar', 'grammatika', 'oqish', 'kutubxona', 'gapirish', 'suhbat', 'xatolar'],
    topik: ['sozlar', 'grammatika', 'oqish', 'kutubxona', 'xatolar'],
    kiip: ['sozlar', 'grammatika', 'oqish', 'kutubxona', 'gapirish', 'suhbat', 'xatolar'],
  }
  return order[track].map((k) => ({ ...all[k], key: k }))
}

const toolsFor = (track: StudyTrack, microDone: number, lang: 'uz' | 'en'): Item[] => {
  const studioCount = (t: string, lang: 'uz' | 'en') =>
    STUDIO.filter((v) => v.track === t && studioLang(v) === lang).length
  if (track === 'topik') {
    return [
      {
        key: 'writing',
        title: pick('Yozma tekshiruv', 'Writing correction'),
        meta: pick('TOPIK II yozish · AI Ustoz inline tuzatish', 'TOPIK II writing · AI Ustoz inline corrections'),
        Icon: PenLine,
      },
      {
        key: 'materiallar',
        title: pick('TOPIK video darslar', 'TOPIK video lessons'),
        meta: `${studioCount('topik', lang)} ${pick('dars', 'lessons')} · ${pick('tinglash, o‘qish, mock tahlili', 'English-taught: intro, listening, reading & writing')}`,
        Icon: FileVideo,
      },
      {
        key: 'audio',
        title: pick('TOPIK Audio', 'TOPIK audio'),
        meta: `${AUDIO_LESSONS.filter((l) => l.category === 'topik').length} ${pick('tinglash mashqi', 'listening drills')} · ${pick('qulflangan ekran', 'lockscreen')}`,
        Icon: Headphones,
      },
    ]
  }
  if (track === 'kiip') {
    return [
      {
        key: 'materiallar',
        title: pick('KIIP video va varaqalar', 'KIIP videos & sheets'),
        meta: `${studioCount('kiip', lang)} ${pick('Video Studio darsi', 'Video Studio lessons')} · ${MATERIALS.length} ${pick('varaqa', 'sheets')}`,
        Icon: FileVideo,
      },
      {
        key: 'audio',
        title: pick('KIIP Audio', 'KIIP audio'),
        meta: `${AUDIO_LESSONS.filter((l) => l.category === 'kiip').length} ${pick('kundalik dialog', 'daily dialogues')} · ${pick('qulflangan ekran', 'lockscreen')}`,
        Icon: Headphones,
      },
      {
        key: 'micro',
        title: pick('Hayot Koreyada', 'Life in Korea'),
        meta: `${pick('8 mikro-yo‘nalish', '8 micro-tracks')} · ${microDone}/${MICRO_TRACKS.length}`,
        Icon: Briefcase,
      },
    ]
  }
  // general — Ibrat / TTMIK / GO! Billy lessons, audio, Life in Korea, typing sprint
  return [
    {
      key: 'materiallar',
      title: pick('Video va audio darslar', 'Video & audio lessons'),
      meta: `${studioCount('starter', lang) + studioCount('general', lang)} ${pick('dars', 'lessons')} · ${lang === 'en' ? 'TTMIK · GO! Billy' : 'Ibrat Farzandlari'}`,
      Icon: FileVideo,
    },
    {
      key: 'audio',
      title: pick('Ovozli dars', 'Audio lesson'),
      meta: `${AUDIO_LESSONS.filter((l) => l.category === 'hangul' || l.category === 'life').length} ${pick('audio dars', 'audio lessons')} · ${pick('qulflangan ekran', 'lockscreen')}`,
      Icon: Headphones,
    },
    {
      key: 'micro',
      title: pick('Hayot Koreyada', 'Life in Korea'),
      meta: `${pick('8 mikro-yo‘nalish', '8 micro-tracks')} · ${microDone}/${MICRO_TRACKS.length}`,
      Icon: Briefcase,
    },
    {
      key: 'typing',
      title: 'Hangeul Typing Sprint',
      meta: pick('60 soniya · tezlik va aniqlik', '60 seconds · speed & accuracy'),
      Icon: Keyboard,
    },
  ]
}

export function Mashq({ open }: { open: (r: StepRoute) => void }) {
  const s = useApp()
  const [drill, setDrill] = useState<TrackId | null>(null)
  const due = dueCards(s).length
  const mistakes = s.mistakes.length
  const hangulDone = HANGUL.filter((l) => s.hangul[l.id]).length
  const microDone = Object.values(s.micro ?? {}).filter(Boolean).length
  const track = s.track

  const coreItems = coreFor(track, due, mistakes, hangulDone)
  const toolItems = toolsFor(track, microDone, s.uiLang)
  const total = coreItems.length + toolItems.length

  const meta = TRACK_META[track]
  const pct = trackPct(track, s.stage, hangulDone, HANGUL_TOTAL, Boolean(s.headStart))
  const level = levelOf(track, pct)

  // quick drills: strictly this track's own questions
  const drillList: { id: TrackId; name: string; short: string; meta: string }[] =
    track === 'topik'
      ? TRACKS.filter((t) => t.id === 'topik1' || t.id === 'topik2').map((t) => ({
          id: t.id,
          name: t.name,
          short: t.id === 'topik1' ? 'I' : 'II',
          meta: `${trackItems(t.id).length} ${pick('savol', 'questions')} · ${t.level}`,
        }))
      : track === 'general'
        ? TRACKS.filter((t) => t.id === 'general').map((t) => ({
            id: t.id,
            name: t.name,
            short: '생',
            meta: `${trackItems(t.id).length} ${pick('savol', 'questions')} · ${t.level}`,
          }))
        : []

  if (drill) {
    return (
      <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
        <TrackExam track={drill} mode="drill" onExit={() => setDrill(null)} />
      </div>
    )
  }

  return (
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
      <Header
        title="Mashq"
        sub={`${total} ${pick('ta bo‘lim', 'sections')} · ${pick(meta.uz, meta.en)}`}
        right={<HintPill />}
      />

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        {/* ── LEFT · this track's core practice ────────────────────────────── */}
        <div className="min-w-0">
          <SectionLabel right={`${coreItems.length} ${pick('bo‘lim', 'sections')}`}>
            {pick('ASOSIY MASHQLAR', 'CORE PRACTICE')}
          </SectionLabel>
          <div className="card mt-3 overflow-hidden" data-testid="mashq-core">
            {coreItems.map(({ key, title, meta: itemMeta, Icon }, i) => (
              <div key={key} className={i > 0 ? 'border-t border-hairline' : undefined}>
                <Row onClick={() => open(key)} label={`${title} mashqi`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset">
                    <Icon size={18} strokeWidth={1.9} className="text-ink" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="t-headline block truncate">{title}</span>
                    <span className="t-secondary mt-0.5 block truncate text-ink2">{itemMeta}</span>
                  </span>
                  {key === 'xatolar' && mistakes > 0 ? <span className="chip-bad num">{mistakes}</span> : null}
                  <ChevronRight size={17} className="shrink-0 text-ink3" />
                </Row>
              </div>
            ))}
          </div>
        </div>

        {/* ── RIGHT · quick drills → media & tools → your level ────────────── */}
        <div className="min-w-0 space-y-5">
          <div data-testid="mashq-tracks">
            <SectionLabel right={pick('tezkor mashq', 'quick drill')}>
              {track === 'topik' ? 'TOPIK I & II' : track === 'kiip' ? 'KIIP · TEZKOR' : pick('UMUMIY KOREYS', 'GENERAL KOREAN')}
            </SectionLabel>
            <div className="card mt-3 overflow-hidden">
              {track === 'kiip' ? (
                <>
                  <Row onClick={() => open('sinov')} label="KIIP yozma 75">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset text-[11px] font-bold text-ink2">75</span>
                    <span className="min-w-0 flex-1">
                      <span className="t-headline block truncate">{pick('KIIP yozma · 75 ball', 'KIIP written · 75 points')}</span>
                      <span className="t-secondary mt-0.5 block truncate text-ink2">
                        {pick('50 savollik sinov · 70 daqiqa', '50-question exam · 70 minutes')}
                      </span>
                    </span>
                    <ChevronRight size={17} className="shrink-0 text-ink3" />
                  </Row>
                  <div className="border-t border-hairline">
                    <Row onClick={() => open('gapirish')} label="KIIP og‘zaki 25">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset text-[11px] font-bold text-ink2">25</span>
                      <span className="min-w-0 flex-1">
                        <span className="t-headline block truncate">{pick('KIIP og‘zaki · 25 ball', 'KIIP oral · 25 points')}</span>
                        <span className="t-secondary mt-0.5 block truncate text-ink2">
                          {pick('5 topshiriq · mikrofon bilan', '5 tasks · with microphone')}
                        </span>
                      </span>
                      <ChevronRight size={17} className="shrink-0 text-ink3" />
                    </Row>
                  </div>
                </>
              ) : (
                drillList.map((t, i) => (
                  <div key={t.id} className={i > 0 ? 'border-t border-hairline' : undefined}>
                    <Row onClick={() => setDrill(t.id)} label={`${t.name} mashqi`}>
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset text-[11px] font-bold text-ink2">
                        {t.short}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-headline block truncate" lang={t.id === 'general' ? undefined : 'ko'}>
                          {t.id === 'general' ? pick(t.name, 'General Korean') : t.name}
                        </span>
                        <span className="t-secondary mt-0.5 block truncate text-ink2">{t.meta}</span>
                      </span>
                      <ChevronRight size={17} className="shrink-0 text-ink3" />
                    </Row>
                  </div>
                ))
              )}
            </div>
          </div>

          <div data-testid="mashq-tools">
            <SectionLabel right={pick('media va vositalar', 'media & tools')}>
              {track === 'topik' ? 'TOPIK · MEDIA' : track === 'kiip' ? 'KIIP · MEDIA' : pick('MEDIA, VOSITALAR VA O‘YINLAR', 'MEDIA, TOOLS & GAMES')}
            </SectionLabel>
            <div className="card mt-3 overflow-hidden">
              {toolItems.map(({ key, title, meta: itemMeta, Icon }, i) => (
                <div key={key} className={i > 0 ? 'border-t border-hairline' : undefined}>
                  <Row onClick={() => open(key)} label={`${title} mashqi`}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-inset">
                      <Icon size={18} strokeWidth={1.9} className="text-ink" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-headline block truncate">{title}</span>
                      <span className="t-secondary mt-0.5 block truncate text-ink2">{itemMeta}</span>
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
                  {pick(meta.uz, meta.en)} <span className="t-caption text-ink3" lang="ko">· {meta.ko}</span>
                </p>
                <span className="chip-blue num shrink-0 text-[10.5px]">{pct}%</span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div className="bar flex-1">
                  <i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
                </div>
                <span className="num t-caption font-semibold text-ink2">
                  {hangulDone}/{HANGUL_TOTAL} Hangul
                </span>
              </div>
              <p className="t-caption mt-2 font-semibold text-ink2">{pick(level.uz, level.en)}</p>
              <p className="t-caption mt-1.5 leading-[17px] text-ink2">
                {pick(
                  'Har bir mashq natijasi Natija bo‘limidagi prognozga qo‘shiladi. Xato javoblar avtomatik Xatolar daftariga tushadi.',
                  'Every practice result feeds the forecast on Results. Wrong answers drop into the Mistakes notebook automatically.',
                )}
              </p>
            </div>
          </div>

          {/* v16 · KIIP Oral Rubric Coach (KIIP track) — 3/5 adequate vs 5/5 near-native */}
          {track === 'kiip' ? (
            <div data-testid="mashq-rubric-wrap">
              <SectionLabel right={pick('구술 25 ball', 'oral 25 points')}>
                {pick('KIIP OG‘ZAKI RUBRIKASI', 'KIIP ORAL RUBRIC')}
              </SectionLabel>
              <div className="mt-3">
                <OralRubricCoach testId="mashq-rubric-coach" />
              </div>
            </div>
          ) : null}

          {/* v16 · Official KIIP textbook map (0–5) */}
          <div data-testid="mashq-textbook-wrap">
            <SectionLabel right={<span className="inline-flex items-center gap-1"><BookMarked size={11} /> 0–5</span>}>
              {pick('KIIP DARSLIKLARI', 'KIIP TEXTBOOKS')}
            </SectionLabel>
            <div className="mt-3">
              <TextbookMap testId="mashq-textbook-map" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* keep the Timer icon available for future KIIP drill rows */
void Timer
