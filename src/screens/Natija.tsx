import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  Award,
  BookOpen,
  Camera,
  Car,
  Check,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  GraduationCap,
  Hash,
  Headphones,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Mic,
  NotebookPen,
  PenLine,
  Plane,
  Rocket,
  Settings2,
  Share2,
  Star,
  Footprints,
  TrainFront,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Header, cx } from '../components/ui'
import { WeeklyXpChart } from '../components/Weekly'
import { bestStreak, studyMinutes, studyTimeParts } from '../lib/activity'
import { streakDays, useApp, type StudyTrack } from '../lib/store'
import { combinedScore, forecast, realSkillStats, type RealSkillKey } from '../lib/score'
import { shortDate } from '../lib/format'
import { CloudButton } from '../components/SyncPill'
import { ResultCard } from '../components/ResultCard'
import { createPost, deleteCertificate, issueCertificate, listCertificates, type Certificate } from '../lib/v7'
import { uploadFile, useCloud } from '../lib/api'
import { pick, useUiLang } from '../lib/i18n'
import type { StepRoute } from '../lib/plans'
import { TRACK_META, levelOf, trackPct } from '../data/tracks'
import { HANGUL, HANGUL_TOTAL } from '../data/hangul'
import { MICRO_TRACKS } from '../data/microTracks'

/* ── share drafts & composer ─────────────────────────────────────────────── */

type ShareDraft = {
  /** the draft's caption, the learner edits it before anything is posted */
  body: string
  title: string
  kind: 'result' | 'note' | 'question' | 'tip'
  score_tag?: string
  /** the emblem key (see EMBLEM) shown as the preview inside the composer */
  previewEmblem?: string
  previewLabel?: string
}

const TAG_CHIPS = ['#Iqra', '#KoreysTili', '#KIIP', '#TOPIK', '#Yutuq', '#Streak']

/* ── badges (3D collectible PNGs in /public/badges) ──────────────────────── */

type EmblemSpec = { icon: LucideIcon; from: string; to: string; glow: string }

/**
 * Crisp, edge-less, stage-based emblems: a radial highlight + gradient squircle and one distinct
 * Lucide icon per achievement (no square PNG crop edges, no repeated icons).
 */
const EMBLEM: Record<string, EmblemSpec> = {
  // consistency + ranks
  streak: { icon: Flame, from: '#FDBA74', to: '#EA580C', glow: '#FED7AA' },
  rank1: { icon: Car, from: '#CBD5E1', to: '#475569', glow: '#E2E8F0' },
  rank2: { icon: Plane, from: '#7DD3FC', to: '#0369A1', glow: '#BAE6FD' },
  rank3: { icon: Rocket, from: '#86EFAC', to: '#15803D', glow: '#BBF7D0' },
  rank4: { icon: Trophy, from: '#FDE68A', to: '#B45309', glow: '#FEF08A' },
  rank5: { icon: Crown, from: '#FCD34D', to: '#92400E', glow: '#FDE68A' },
  // General Korean — playful starter set
  starter: { icon: Footprints, from: '#5EEAD4', to: '#0F766E', glow: '#99F6E4' },
  life: { icon: TrainFront, from: '#7DD3FC', to: '#1D4ED8', glow: '#BFDBFE' },
  words: { icon: Layers, from: '#C4B5FD', to: '#6D28D9', glow: '#DDD6FE' },
  speaking: { icon: Mic, from: '#FDA4AF', to: '#BE123C', glow: '#FECDD3' },
  // TOPIK — scholarly set
  'topik-mock': { icon: Trophy, from: '#FDE68A', to: '#B45309', glow: '#FEF08A' },
  'topik-listening': { icon: Headphones, from: '#93C5FD', to: '#1E3A8A', glow: '#BFDBFE' },
  'topik-writing': { icon: PenLine, from: '#C4B5FD', to: '#4C1D95', glow: '#DDD6FE' },
  'topik-vocab': { icon: BookOpen, from: '#6EE7B7', to: '#047857', glow: '#A7F3D0' },
  // KIIP — civic trophies
  'kiip-stage4': { icon: GraduationCap, from: '#5EEAD4', to: '#0E7490', glow: '#99F6E4' },
  'kiip-stage5': { icon: Crown, from: '#FCD34D', to: '#92400E', glow: '#FEF08A' },
  'kiip-100': { icon: Trophy, from: '#67E8F9', to: '#155E75', glow: '#A5F3FC' },
  'kiip-oral': { icon: Mic, from: '#F9A8D4', to: '#9D174D', glow: '#FBCFE8' },
  // result / certificate previews
  result: { icon: Trophy, from: '#FDE68A', to: '#0E7490', glow: '#FEF3C7' },
  cert: { icon: Award, from: '#FDE68A', to: '#0F766E', glow: '#FEF3C7' },
}

type Achievement = {
  key: string
  /** the emblem key (see EMBLEM) — unique per achievement, never a repeated PNG */
  emblem: string
  name: string
  hint: string
  value: number
  goal: number
  earned: boolean
  share: ShareDraft
}

const SKILL_ROWS: { key: RealSkillKey; uz: string; en: string; route: StepRoute }[] = [
  { key: 'soz', uz: 'So‘z', en: 'Words', route: 'sozlar' },
  { key: 'grammatika', uz: 'Grammatika', en: 'Grammar', route: 'grammatika' },
  { key: 'oqish', uz: 'O‘qish', en: 'Reading', route: 'oqish' },
  { key: 'tinglash', uz: 'Tinglash', en: 'Listening', route: 'sinov' },
  { key: 'gapirish', uz: 'Gapirish', en: 'Speaking', route: 'gapirish' },
  { key: 'yozish', uz: 'Yozish', en: 'Writing', route: 'writing' },
]

export function Natija({ open, onOpenSettings }: { open: (r: StepRoute) => void; onOpenSettings?: () => void }) {
  useUiLang()
  const s = useApp()
  const cloud = useCloud()
  const [certs, setCerts] = useState<Certificate[]>([])
  const [certBusy, setCertBusy] = useState(false)
  const [certMsg, setCertMsg] = useState('')
  const [shareDraft, setShareDraft] = useState<ShareDraft | null>(null)
  const [shareKey, setShareKey] = useState('')
  const [shared, setShared] = useState<Record<string, boolean>>({})
  const [tab, setTab] = useState<'overview' | 'badges' | 'certs'>('overview')
  const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)

  const L = (uz: string, en: string) => pick(uz, en)
  const track: StudyTrack = s.track

  useEffect(() => {
    if (!signedIn) return
    void listCertificates().then(setCerts)
  }, [signedIn])

  const fc = forecast(s.responses)
  const last = s.exams[s.exams.length - 1]
  const c = combinedScore(s.exams, s.orals)
  const finalTotal = c.written && c.oral ? c.total : null

  /* ── real-data skills (never model-guessed) ─────────────────────────────── */
  const stats = useMemo(() => realSkillStats(s.responses, s.speaks), [s.responses, s.speaks])
  const realRows = SKILL_ROWS.map((row) => ({ ...row, stat: stats[row.key] }))
  const withData = realRows.filter((r) => r.stat.pct !== null)
  const weakest = withData.length ? [...withData].sort((a, b) => (a.stat.pct ?? 0) - (b.stat.pct ?? 0))[0] : null
  const practiceSkill = weakest ?? SKILL_ROWS[0]
  const totalAnswered = s.responses.length
  const totalWrong = s.responses.filter((r) => !r.correct).length

  const writingRows = s.responses.filter((r) => r.source === 'writing' || r.section === '쓰기')

  // certificates that belong to this track
  const trackCerts =
    track === 'topik'
      ? certs.filter((x) => /topik/i.test(x.examType) || /TOPIK/i.test(x.title))
      : track === 'kiip'
        ? certs.filter((x) => /kiip/i.test(x.examType) || /KIIP/i.test(x.title))
        : certs.filter((x) => !/topik|kiip/i.test(`${x.examType} ${x.title}`))

  /* ── achievements, tailored to the active track, with 3D collectibles ───── */
  const streak = streakDays(s)
  const wordsLearned = Object.values(s.srs ?? {}).filter((card) => Number(card?.reps ?? 0) > 0).length
  const hangulDone = HANGUL.filter((l) => s.hangul[l.id]).length
  const microDone = MICRO_TRACKS.filter((m) => s.micro?.[m.key]).length
  const stage = s.stage ?? 0

  /* ── performance tier / rank from real progress only ────────────────────── */
  const accuracyReal = totalAnswered > 0 ? (s.responses.filter((r) => r.correct).length / totalAnswered) * 100 : 0
  const trackProgressReal = trackPct(track, s.stage, hangulDone, HANGUL_TOTAL, Boolean(s.headStart))
  const hasRealProgress = totalAnswered > 0 || s.speaks.length > 0 || (s.stage ?? 0) > 0 || hangulDone > 0
  const rankScore = hasRealProgress ? Math.round(0.5 * trackProgressReal + 0.5 * accuracyReal) : 0
  const rankN = rankScore >= 80 ? 5 : rankScore >= 60 ? 4 : rankScore >= 40 ? 3 : rankScore >= 20 ? 2 : 1
  const RANKS: { n: number; emblem: string; uz: string; en: string; noteUz: string; noteEn: string }[] = [
    { n: 1, emblem: 'rank1', uz: '1-bosqich · Boshlovchi', en: 'Stage 1 · Starter', noteUz: 'Birinchi qadamlar — davom eting!', noteEn: 'First steps — keep going!' },
    { n: 2, emblem: 'rank2', uz: '2-bosqich · Faol', en: 'Stage 2 · Active', noteUz: 'Muntazam mashq qilyapsiz.', noteEn: 'You are practising steadily.' },
    { n: 3, emblem: 'rank3', uz: '3-bosqich · Tez o‘smoqda', en: 'Stage 3 · Rising fast', noteUz: 'Natijalar tez o‘syapti.', noteEn: 'Your results are climbing fast.' },
    { n: 4, emblem: 'rank4', uz: '4-bosqich · Ustoz', en: 'Stage 4 · Master', noteUz: 'Yuqori daraja — barqaror natija.', noteEn: 'High level — consistent results.' },
    { n: 5, emblem: 'rank5', uz: '5-bosqich · Afsona', en: 'Stage 5 · Legend', noteUz: 'Eng yuqori daraja!', noteEn: 'The highest tier!' },
  ]
  const rank = RANKS[rankN - 1]

  const streakBadge: Achievement = {
    key: 'streak',
    emblem: 'streak',
    name: L('Seriya ustasi', 'Streak Master'),
    hint: L('7 kun ketma-ket o‘qish', 'Study 7 days in a row'),
    value: Math.min(streak, 7),
    goal: 7,
    earned: streak >= 7,
    share: {
      kind: 'result',
      title: L('Seriya ustasi', 'Streak Master'),
      body: L(`Iqra’da ${streak} kun ketma-ket koreys tilini o‘rganyapman!`, `I have studied Korean ${streak} days in a row on Iqra!`),
      score_tag: `${streak} ${L('kun', 'days')}`,
    },
  }

  const achievements: Achievement[] =
    track === 'general'
      ? [
          {
            key: 'hangul',
            emblem: 'starter',
            name: L('Hangul qahramoni', 'Hangul Hero'),
            hint: L('Barcha 0% Hangul darslarini tugatish', 'Finish every 0% Hangul lesson'),
            value: hangulDone,
            goal: HANGUL_TOTAL,
            earned: hangulDone >= HANGUL_TOTAL,
            share: {
              kind: 'result',
              title: L('Hangul qahramoni', 'Hangul Hero'),
              body: L(
                `Hangul asoslarini tugatdim — ${HANGUL_TOTAL}/${HANGUL_TOTAL} dars. Endi koreyscha o‘qiyman!`,
                `I finished the Hangul foundations — ${HANGUL_TOTAL}/${HANGUL_TOTAL} lessons. I can read Korean now!`,
              ),
              score_tag: `Hangul ${HANGUL_TOTAL}/${HANGUL_TOTAL}`,
            },
          },
          {
            key: 'life',
            emblem: 'life',
            name: L('Koreya kashfiyotchisi', 'Korea Explorer'),
            hint: L('4 ta «Hayot Koreyada» mikro-yo‘nalishini tugatish', 'Finish 4 Life in Korea micro-tracks'),
            value: Math.min(microDone, 4),
            goal: 4,
            earned: microDone >= 4,
            share: {
              kind: 'result',
              title: L('Koreya kashfiyotchisi', 'Korea Explorer'),
              body: L(
                `«Hayot Koreyada» bo‘yicha ${microDone} ta vaziyatni o‘rgandim — ish, bank, universitet, viza.`,
                `I learned ${microDone} real-life situations in Life in Korea — job, bank, university, visa.`,
              ),
              score_tag: `Life in Korea ${microDone}/${MICRO_TRACKS.length}`,
            },
          },
          {
            key: 'words',
            emblem: 'words',
            name: L('So‘z ustasi', 'Word Wizard'),
            hint: L('100 so‘zni takrorlashda mustahkamlash', 'Master 100 words in review'),
            value: Math.min(wordsLearned, 100),
            goal: 100,
            earned: wordsLearned >= 100,
            share: {
              kind: 'result',
              title: L('So‘z ustasi', 'Word Wizard'),
              body: L(
                `Iqra’da ${wordsLearned} ta so‘zni mustahkamladim — lug‘atim o‘syapti!`,
                `I have mastered ${wordsLearned} words on Iqra — my vocabulary is growing!`,
              ),
              score_tag: `${Math.min(wordsLearned, 999)} ${L('so‘z', 'words')}`,
            },
          },
          {
            key: 'speaking',
            emblem: 'speaking',
            name: L('Gapirish yulduzi', 'Speaking Star'),
            hint: L('5 ta gapirish mashqi', 'Complete 5 speaking drills'),
            value: Math.min(s.speaks.length, 5),
            goal: 5,
            earned: s.speaks.length >= 5,
            share: {
              kind: 'result',
              title: L('Gapirish yulduzi', 'Speaking Star'),
              body: L(
                `${s.speaks.length} ta gapirish mashqini tugatdim — talaffuzim o‘syapti!`,
                `Completed ${s.speaks.length} speaking drills — my pronunciation is growing!`,
              ),
              score_tag: `${s.speaks.length} ${L('mashq', 'drills')}`,
            },
          },
          streakBadge,
        ]
      : track === 'topik'
        ? [
            {
              key: 'topik-mock',
              emblem: 'topik-mock',
              name: L('TOPIK sinovchisi', 'TOPIK Mock Finisher'),
              hint: L('TOPIK I yoki TOPIK II mockini tugatish', 'Finish a TOPIK I or TOPIK II mock'),
              value: Math.min(trackCerts.length, 1),
              goal: 1,
              earned: trackCerts.length >= 1,
              share: {
                kind: 'result',
                title: L('TOPIK sinovchisi', 'TOPIK Mock Finisher'),
                body: L(
                  'TOPIK mockini tugatdim va sertifikat oldim — maqsadim 4급!',
                  'I finished a TOPIK mock and earned the certificate — aiming for 4급!',
                ),
                score_tag: trackCerts[0] ? `TOPIK ${trackCerts[0].score}/${trackCerts[0].maxScore}` : 'TOPIK Mock',
              },
            },
            {
              key: 'topik-listening',
              emblem: 'topik-listening',
              name: L('Tinglash ustasi', 'Listening Master'),
              hint: L('20 ta tinglash savoliga javob berish', 'Answer 20 listening questions'),
              value: Math.min(stats.tinglash.total, 20),
              goal: 20,
              earned: stats.tinglash.total >= 20,
              share: {
                kind: 'result',
                title: L('Tinglash ustasi', 'Listening Master'),
                body: L(
                  `TOPIK tinglashda ${stats.tinglash.total} ta savolni ishladim — qulog‘im koreys tiliga o‘rganyapti!`,
                  `I have answered ${stats.tinglash.total} TOPIK listening questions — my ear is tuning to Korean!`,
                ),
                score_tag:
                  stats.tinglash.pct !== null
                    ? `듣기 ${stats.tinglash.pct}%`
                    : `듣기 ${stats.tinglash.total} ${L('savol', 'questions')}`,
              },
            },
            {
              key: 'topik-writing',
              emblem: 'topik-writing',
              name: L('Yozuv akademigi', 'Writing Scholar'),
              hint: L('3 ta yozma tekshiruvni bajarish', 'Complete 3 writing corrections'),
              value: Math.min(writingRows.length, 3),
              goal: 3,
              earned: writingRows.length >= 3,
              share: {
                kind: 'result',
                title: L('Yozuv akademigi', 'Writing Scholar'),
                body: L(
                  `TOPIK II yozish bo‘yicha ${writingRows.length} ta matn yozib, AI Ustoz bilan tuzatdim.`,
                  `I wrote and corrected ${writingRows.length} TOPIK II essays with AI Ustoz.`,
                ),
                score_tag: `쓰기 ${writingRows.length} ${L('matn', 'essays')}`,
              },
            },
            {
              key: 'topik-vocab',
              emblem: 'topik-vocab',
              name: L('Lug‘at olimi', 'Vocabulary Scholar'),
              hint: L('100 so‘zni mustahkamlash', 'Master 100 words'),
              value: Math.min(wordsLearned, 100),
              goal: 100,
              earned: wordsLearned >= 100,
              share: {
                kind: 'result',
                title: L('Lug‘at olimi', 'Vocabulary Scholar'),
                body: L(
                  `TOPIK lug‘ati bo‘yicha ${wordsLearned} ta so‘zni mustahkamladim.`,
                  `I have mastered ${wordsLearned} TOPIK vocabulary words.`,
                ),
                score_tag: `${Math.min(wordsLearned, 999)} ${L('so‘z', 'words')}`,
              },
            },
            streakBadge,
          ]
        : [
            {
              key: 'kiip-stage4',
              emblem: 'kiip-stage4',
              name: L('KIIP 4-bosqich · 중급 1', 'KIIP Stage 4 · 중급 1'),
              hint: L('KIIP 4-bosqichga (중급 1) yetish', 'Reach KIIP stage 4 (중급 1)'),
              value: Math.min(4, Math.max(stage, fc.center >= 61 ? 4 : 0)),
              goal: 4,
              earned: stage >= 4 || fc.center >= 61,
              share: {
                kind: 'result',
                title: L('KIIP 4-bosqich · 중급 1', 'KIIP Stage 4 · 중급 1'),
                body: L(
                  'KIIP 4-bosqichga (중급 1) yetdim — Samarqanddan Koreyaga yo‘lim davom etmoqda!',
                  'I have reached KIIP stage 4 (중급 1) — my road from Samarkand to Korea continues!',
                ),
                score_tag: 'KIIP 4 · 중급 1',
              },
            },
            {
              key: 'kiip-stage5',
              emblem: 'kiip-stage5',
              name: L('KIIP 5-bosqich · 한국사회이해', 'KIIP Stage 5 · 한국사회이해'),
              hint: L('KIIP 5-bosqichga (한국사회이해) yetish', 'Reach KIIP stage 5 (한국사회이해)'),
              value: Math.min(5, Math.max(stage, fc.center >= 81 ? 5 : 0)),
              goal: 5,
              earned: stage >= 5 || fc.center >= 81,
              share: {
                kind: 'result',
                title: L('KIIP 5-bosqich · 한국사회이해', 'KIIP Stage 5 · 한국사회이해'),
                body: L(
                  'KIIP 5-bosqich (한국사회이해) darajasiga yetdim — Koreyada uyim endi shu yer!',
                  'I reached KIIP stage 5 (한국사회이해) — Korea is home now!',
                ),
                score_tag: 'KIIP 5 · 한국사회이해',
              },
            },
            {
              key: 'kiip-100',
              emblem: 'kiip-100',
              name: L('100-ballik sinov', '100-Point Mock'),
              hint: L('Yozma (75) + og‘zaki (25) sinovni tugatish', 'Finish the written (75) + oral (25) exam'),
              value: finalTotal !== null ? 1 : 0,
              goal: 1,
              earned: finalTotal !== null,
              share: {
                kind: 'result',
                title: L('KIIP 100-ballik sinov', 'KIIP 100-point mock'),
                body:
                  finalTotal !== null
                    ? L(
                        `KIIP 100 ballik sinovdan ${finalTotal} ball oldim — yozma ${c.written?.score}/75, og‘zaki ${c.oral?.total}/25.`,
                        `I scored ${finalTotal}/100 on the KIIP 100-point mock — written ${c.written?.score}/75, oral ${c.oral?.total}/25.`,
                      )
                    : L('KIIP 100 ballik sinovga tayyorlanyapman.', 'Preparing for the KIIP 100-point mock.'),
                score_tag: finalTotal !== null ? `${finalTotal}/100` : 'KIIP 100',
              },
            },
            {
              key: 'kiip-oral',
              emblem: 'kiip-oral',
              name: L('Og‘zaki suhbat · 25 ball', 'Oral interview · 25 points'),
              hint: L('KIIP og‘zaki suhbatini topshirish', 'Complete a KIIP oral interview'),
              value: Math.min(s.orals.length, 1),
              goal: 1,
              earned: s.orals.length >= 1,
              share: {
                kind: 'result',
                title: L('KIIP og‘zaki suhbat · 25 ball', 'KIIP oral interview · 25 points'),
                body: L(
                  `KIIP og‘zaki suhbatini topshirdim — ${s.orals[s.orals.length - 1]?.total ?? 0}/25 ball.`,
                  `I completed the KIIP oral interview — ${s.orals[s.orals.length - 1]?.total ?? 0}/25 points.`,
                ),
                score_tag: `구술 ${s.orals[s.orals.length - 1]?.total ?? 0}/25`,
              },
            },
            streakBadge,
          ]

  const earnedCount = achievements.filter((a) => a.earned).length

  const openShare = (key: string, draft: ShareDraft) => {
    setShareKey(key)
    setShareDraft(draft)
  }

  const shareCertificate = (cert: Certificate) => {
    openShare(`cert-${cert.id}`, {
      kind: 'result',
      title: cert.title,
      body: L(
        `Iqra’da «${cert.title}» sertifikatini oldim — ${cert.score}/${cert.maxScore} (${cert.levelLabel}). QR kod bilan tekshiriladi.`,
        `I earned the «${cert.title}» certificate on Iqra — ${cert.score}/${cert.maxScore} (${cert.levelLabel}). Verified by QR code.`,
      ),
      score_tag: `${cert.examType} · ${cert.score}/${cert.maxScore}`,
      previewEmblem: 'cert',
      previewLabel: `${cert.title} · ${cert.score}/${cert.maxScore} · ${cert.levelLabel}`,
    })
  }

  /* ── learner summary + real activity stats (header, 2×2 grid, weekly chart) ── */
  const displayName = cloud.name?.trim() || (signedIn ? L('O‘quvchi', 'Learner') : L('Mehmon', 'Guest'))
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => (Array.from(w)[0] ?? '').toUpperCase())
      .join('') || 'I'
  const handleText = cloud.handle ? `@${cloud.handle.replace(/^\./, '')}` : ''
  const best = bestStreak(s)
  const studyParts = studyTimeParts(studyMinutes(s))
  const studyValue = studyParts.value
  const studyUnit = studyParts.unit === 'hour' ? L('soat', 'hr') : L('daq', 'min')

  return (
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
      <Header
        title="Natija"
        sub={
          track === 'kiip' && last
            ? L(
                `${s.exams.length}-sinov · ${shortDate(last.at)} · ${last.correct}/${last.total} to‘g‘ri`,
                `Mock ${s.exams.length} · ${shortDate(last.at)} · ${last.correct}/${last.total} correct`,
              )
            : `${L('prognoz', 'forecast')} · ${fc.n} ${L('javob asosida', 'answers')} · ${pick(TRACK_META[track].uz, TRACK_META[track].en)}`
        }
        right={
          <span className="flex items-center gap-1.5">
            <CloudButton />
            {onOpenSettings && (
              <button
                onClick={onOpenSettings}
                aria-label="Sozlamalar"
                data-testid="natija-settings"
                className="tap grid h-11 w-11 place-items-center rounded-full bg-inset text-ink2"
              >
                <Settings2 size={15} />
              </button>
            )}
          </span>
        }
      />

      {/* ── learner summary header — initials avatar, name, @handle, XP and streak ── */}
      <section className="mt-3 rounded-card border border-hairline bg-card p-4" data-testid="natija-profile">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-[20px] font-extrabold tracking-[-0.02em] text-white shadow-[0_8px_20px_-8px_rgba(30,111,115,.6)]"
            style={{ background: 'linear-gradient(150deg,#1E6F73 0%,#4F9D99 55%,#2F9E97 100%)' }}
          >
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-headline truncate" data-testid="profile-name">{displayName}</p>
            <p className="t-secondary truncate text-ink2" data-testid="profile-handle">
              {handleText || (signedIn ? L('Hisob ulangan', 'Account linked') : L('mehmon rejimi', 'guest mode'))}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2 rounded-[14px] bg-inset px-3 py-2">
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
              <Star size={15} />
            </span>
            <span className="min-w-0">
              <span className="num block text-[17px] font-extrabold leading-none text-ink" data-testid="profile-xp">{s.xp}</span>
              <span className="t-caption mt-0.5 block text-ink3">XP</span>
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-[14px] bg-inset px-3 py-2">
            <span
              aria-hidden
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EA580C]/12 text-[#C2410C] dark:bg-[#FF9E6B]/15 dark:text-[#FF9E6B]"
            >
              <Flame size={15} />
            </span>
            <span className="min-w-0">
              <span className="num block text-[17px] font-extrabold leading-none text-ink" data-testid="profile-streak">{streak}</span>
              <span className="t-caption mt-0.5 block truncate text-ink3">{L('kun ketma-ket', 'day streak')}</span>
            </span>
          </div>
        </div>
      </section>

      {/* ── segmented sub-tabs: Ma’lumot | Nishonlar | Sertifikatlar ─────────── */}
      <div
        className="mt-3 grid grid-cols-3 gap-1 rounded-full border border-hairline bg-inset p-1"
        role="tablist"
        data-testid="natija-tabs"
      >
        {(
          [
            { key: 'overview', uz: 'Ma’lumot', en: 'Overview' },
            { key: 'badges', uz: 'Nishonlar', en: 'Badges' },
            { key: 'certs', uz: 'Sertifikatlar', en: 'Certificates' },
          ] as const
        ).map((t) => {
          const on = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              data-testid={`natija-tab-${t.key}`}
              className={cx(
                'tap h-11 rounded-full text-[13px] font-semibold transition-colors',
                on ? 'bg-card text-ink shadow-[0_1px_2px_rgba(15,23,42,0.10)] ring-1 ring-hairline' : 'text-ink2',
              )}
            >
              {L(t.uz, t.en)}
            </button>
          )
        })}
      </div>

      {/* ── MA’LUMOT / OVERVIEW: 2×2 stat grid · weekly chart · score · skills ── */}
      {tab === 'overview' && (
        <div className="mt-4 space-y-3" data-testid="natija-overview">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-stretch">
            <section className="lg:col-span-6" data-testid="natija-stat-grid" aria-label={L('Statistika', 'Statistics')}>
              <div className="grid grid-cols-2 gap-2">
                <StatCard
                  icon={Clock}
                  tone="bg-[#2563EB]/10 text-[#2563EB] dark:bg-[#7DB3FF]/15 dark:text-[#8CBCFF]"
                  value={studyValue}
                  unit={studyUnit}
                  label={L('O‘qish vaqti', 'Study time')}
                  testId="stat-study-time"
                />
                <StatCard
                  icon={PenLine}
                  tone="bg-[#D97706]/12 text-[#B45309] dark:bg-[#F5B66A]/15 dark:text-[#F5B66A]"
                  value={totalAnswered}
                  label={L('Mashqlar', 'Exercises')}
                  testId="stat-exercises"
                />
                <StatCard
                  icon={Flame}
                  tone="bg-[#EA580C]/12 text-[#C2410C] dark:bg-[#FF9E6B]/15 dark:text-[#FF9E6B]"
                  value={streak}
                  unit={L('kun', 'days')}
                  label={L('Ketma-ketlik', 'Streak')}
                  testId="stat-streak"
                />
                <StatCard
                  icon={Trophy}
                  tone="bg-[#059669]/10 text-[#047857] dark:bg-[#5FD3A0]/15 dark:text-[#5FD3A0]"
                  value={best}
                  unit={L('kun', 'days')}
                  label={L('Rekord', 'Best streak')}
                  testId="stat-best-streak"
                />
              </div>
            </section>
            <div className="lg:col-span-6">
              <WeeklyXpChart />
            </div>
          </div>

          {/* ── compact hero card — score, tier, one slider, one practice CTA ───── */}
          <section
            className="mt-3 rounded-[22px] border border-hairline bg-card p-3.5"
            data-testid="natija-hero"
            data-rank={rankN}
          >
            <div className="flex items-center gap-3">
              <Emblem spec={EMBLEM[rank.emblem]} size={46} float={false} />
              <div className="min-w-0 flex-1">
                <p className="t-micro text-ink3">{L('RANK · DARAJANGIZ', 'RANK · YOUR TIER')}</p>
                <p className="t-headline leading-[21px]" data-testid="hero-tier">{L(rank.uz, rank.en)}</p>
              </div>
              <span className="chip-blue num shrink-0" data-testid="rank-pill" data-rank={rankN}>
                {rankScore}%
              </span>
            </div>

            <div className="mt-3 flex items-end justify-between gap-2">
              <div className="flex items-end gap-1.5">
                <span
                  className="num text-[42px] font-extrabold leading-[40px] tracking-[-0.045em]"
                  data-testid="hero-score"
                >
                  {fc.center}
                </span>
                <span className="t-secondary mb-1 text-ink3">/ 100</span>
              </div>
              <span className="chip-blue num mb-1 shrink-0">
                {L('oraliq', 'range')} {fc.lo}–{fc.hi}
              </span>
            </div>

            <div className="relative mt-3 h-[34px]" data-testid="hero-slider">
              <div className="absolute inset-x-0 top-[8px] h-[9px] rounded-full bg-track" />
              <motion.div
                className="absolute top-[8px] h-[9px] rounded-full bg-accent/30"
                initial={false}
                animate={{ left: `${fc.lo}%`, width: `${Math.max(3, fc.hi - fc.lo)}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 22 }}
              />
              {(track === 'kiip' ? [61, 81] : track === 'topik' ? [50, 70] : [45, 70]).map((t) => (
                <div key={t} className="absolute top-[1px]" style={{ left: `${t}%` }}>
                  <div className="h-[15px] w-px bg-dot" />
                  <span className="num absolute left-1/2 top-[27px] -translate-x-1/2 text-[10px] font-semibold text-ink3">
                    {t}+
                  </span>
                </div>
              ))}
              <motion.div
                className="absolute top-[1px] h-[23px] w-[23px] -translate-x-1/2 rounded-full border-[3px] border-ink bg-card"
                initial={false}
                animate={{ left: `${Math.min(96, Math.max(4, fc.center))}%` }}
                transition={{ type: 'spring', stiffness: 170, damping: 22 }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="t-caption min-w-0 flex-1 leading-[15px] text-ink3" data-testid="hero-note">
                {fc.thin
                  ? L(`${fc.n} javob — oraliq torayib boradi`, `${fc.n} answers — range narrows with practice`)
                  : L('Oraliq — 80% ishonch darajasi', 'Range — 80% confidence level')}
              </p>
              <button
                onClick={() => open(practiceSkill.route)}
                data-testid="hero-practice"
                className="tap inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-accent px-4 text-[12.5px] font-semibold text-white shadow-[0_8px_18px_-10px_rgba(30,111,115,0.9)] active:scale-95"
              >
                {L('Mashq qilish', 'Practice')} · {L(practiceSkill.uz, practiceSkill.en)}
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start">
            <section className="lg:col-span-7" data-testid="natija-skills">
              <div className="flex items-baseline justify-between">
                <p className="t-micro text-ink3">{L('KO‘NIKMALAR', 'SKILLS')}</p>
                <span className="num t-caption text-ink3">
                  {withData.length}/{realRows.length}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {realRows.map(({ key, uz, en, stat }) => {
                  const hasPct = stat.pct !== null
                  const count =
                    stat.kind === 'speaks' || stat.kind === 'writing'
                      ? `${stat.total}`
                      : `${stat.correct}/${stat.total}`
                  return (
                    <div
                      key={key}
                      data-testid={`skill-${key}`}
                      data-has-data={hasPct ? 'true' : 'false'}
                      className="rounded-[16px] border border-hairline bg-card px-3 py-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="min-w-0 text-[13px] font-semibold leading-[17px] text-ink">{L(uz, en)}</span>
                        <span className={cx('num shrink-0 text-[13px] font-extrabold', hasPct ? 'text-ink' : 'text-ink3')}>
                          {hasPct ? `${stat.pct}%` : '—'}
                        </span>
                      </div>
                      <div className="bar mt-1.5 h-[5px]" data-empty={hasPct ? 'false' : 'true'}>
                        <motion.i
                          initial={false}
                          animate={{ width: `${stat.pct ?? 0}%` }}
                          transition={{ type: 'spring', stiffness: 110, damping: 22 }}
                          style={
                            !hasPct
                              ? { background: 'transparent' }
                              : { background: stat.pct! >= 60 ? '#1E6F73' : stat.pct! >= 45 ? '#C77700' : '#D93A3A' }
                          }
                        />
                      </div>
                      <p className="num t-caption mt-1 text-ink3">{count}</p>
                    </div>
                  )
                })}
              </div>
            </section>
            <div className="space-y-3 lg:col-span-5">
              <section
                className="flex items-center justify-center gap-2 rounded-[16px] border border-hairline bg-card px-3 py-2.5"
                data-testid="natija-stats"
              >
                <span className="num text-[13px] font-semibold text-ink">
                  {totalAnswered} <span className="font-normal text-ink3">{L('javob', 'answers')}</span>
                </span>
                <span className="text-ink3" aria-hidden>·</span>
                <span className={cx('num text-[13px] font-semibold', totalWrong > 0 ? 'text-bad' : 'text-good')}>
                  {totalWrong} <span className="font-normal text-ink3">{L('xato', 'wrong')}</span>
                </span>
                <span className="text-ink3" aria-hidden>·</span>
                <span className="num text-[13px] font-semibold text-ink">
                  {s.mistakes.length} <span className="font-normal text-ink3">{L('daftar', 'notebook')}</span>
                </span>
              </section>

              <button
                type="button"
                onClick={() => open('xatolar')}
                data-testid="natija-mistakes-row"
                className="card tap flex w-full items-center gap-3 px-3.5 py-3 text-left"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-inset">
                  <NotebookPen size={16} className="text-ink2" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-headline block">{L('Xatolar daftari', 'Mistake notebook')}</span>
                  <span className="t-caption block text-ink3">
                    {s.mistakes.length > 0
                      ? `${s.mistakes.length} ${L('yozuv', 'entries')}${weakest && weakest.stat.pct !== null ? ` · ${L('eng zaif', 'weakest')}: ${L(weakest.uz, weakest.en)}` : ''}`
                      : L('hali bo‘sh', 'empty for now')}
                  </span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-ink3" />
              </button>

              {weakest && weakest.stat.pct !== null && (
                <section className="flex items-center gap-2.5 rounded-[16px] bg-inset px-3 py-2.5" data-testid="natija-analysis">
                  <span className="min-w-0 flex-1">
                    <span className="t-caption block text-ink3">{L('Eng zaif ko‘nikma', 'Weakest skill')}</span>
                    <span className="t-secondary block font-semibold text-ink">
                      {L(weakest.uz, weakest.en)} · {weakest.stat.pct}% · {weakest.stat.wrong} {L('xato', 'wrong')}
                    </span>
                  </span>
                  <button type="button" onClick={() => open(weakest.route)} className="chip-blue tap shrink-0">
                    {L('Mashq qilish', 'Practice')}
                  </button>
                </section>
              )}
            </div>
          </div>

          <section className="rounded-[18px] border border-hairline bg-card p-3.5" data-testid="natija-roadmap">
            <div className="flex items-center justify-between gap-2">
              <p className="t-micro text-ink3">
                {track === 'kiip'
                  ? L('YO‘L XARITASI · KIIP', 'ROADMAP · KIIP')
                  : track === 'topik'
                    ? L('YO‘L XARITASI · TOPIK', 'ROADMAP · TOPIK')
                    : L('YO‘L XARITASI · UMUMIY', 'ROADMAP · GENERAL')}
              </p>
              <span className="num chip-blue">{fc.center}%</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="num t-caption text-ink3">0%</span>
              <div className="bar flex-1">
                <motion.i
                  initial={false}
                  animate={{ width: `${Math.min(100, Math.max(0, fc.center))}%` }}
                  transition={{ type: 'spring', stiffness: 110, damping: 22 }}
                />
              </div>
              <span className="num t-caption text-ink3">100%</span>
            </div>
            <div className="mt-2.5 overflow-hidden rounded-[14px] border border-hairline">
              {track === 'kiip' ? (
                <KiipRoadmap center={fc.center} stage={s.stage} />
              ) : track === 'topik' ? (
                <TopikRoadmap center={fc.center} />
              ) : (
                <GeneralRoadmap center={fc.center} />
              )}
            </div>
          </section>
        </div>
      )}

      {/* ── NISHONLAR / BADGES: 2-column badge grid ─────────────────────────── */}
      {tab === 'badges' && (
        <div className="mt-4 space-y-3.5" data-testid="natija-trophies">
          <section data-testid="natija-achievements">
            <div className="flex items-baseline justify-between">
              <p className="t-micro text-ink3">
                {track === 'general'
                  ? L('NISHONLAR', 'BADGES')
                  : track === 'topik'
                    ? L('TOPIK NISHONLARI', 'TOPIK BADGES')
                    : L('KIIP NISHONLARI', 'KIIP BADGES')}
              </p>
              <span className="num t-caption text-ink3">
                {earnedCount} / {achievements.length}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {achievements.map((a, idx) => {
                const pctA = Math.round((Math.min(a.value, a.goal) / Math.max(1, a.goal)) * 100)
                const isShared = Boolean(shared[`badge-${a.key}`])
                const wide = achievements.length % 2 === 1 && idx === achievements.length - 1
                const shareBtn = a.earned ? (
                  <button
                    type="button"
                    disabled={!signedIn}
                    aria-label={L(`${a.name} ni Jamoa’ga ulashish`, `Share ${a.name} to Jamoa`)}
                    onClick={() =>
                      openShare(`badge-${a.key}`, {
                        ...a.share,
                        previewEmblem: a.emblem,
                        previewLabel: a.name,
                      })
                    }
                    data-testid={`badge-share-${a.key}`}
                    className={cx(
                      'tap grid h-7 w-7 shrink-0 place-items-center rounded-full transition disabled:opacity-50',
                      isShared ? 'bg-goodSoft text-good' : 'bg-accent text-white',
                    )}
                  >
                    {isShared ? <Check size={12} /> : <Share2 size={12} />}
                  </button>
                ) : null
                return (
                  <div
                    key={a.key}
                    data-testid={`badge-${a.key}`}
                    data-earned={a.earned ? 'true' : 'false'}
                    className={cx(
                      'min-w-0 rounded-[18px] border p-2',
                      wide && 'col-span-2',
                      a.earned ? 'border-[#C9A227]/55 bg-accentSoft/40' : 'border-hairline bg-inset/60',
                    )}
                  >
                    {wide ? (
                      <div className="flex items-center gap-2">
                        <Badge3D emblem={a.emblem} earned={a.earned} pct={pctA} compact />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className={cx('truncate text-[12px] font-bold leading-[15px]', a.earned ? 'text-ink' : 'text-ink2')}>
                              {a.name}
                            </p>
                            <span className="num t-caption shrink-0 text-ink3">
                              {Math.min(a.value, a.goal)}/{a.goal}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <div className="bar h-[5px] flex-1">
                              <i style={{ width: `${pctA}%`, background: a.earned ? '#C9A227' : 'rgb(var(--c-dot))' }} />
                            </div>
                            {shareBtn}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <Badge3D emblem={a.emblem} earned={a.earned} pct={pctA} compact />
                          <div className="min-w-0 flex-1">
                            <p className={cx('text-[12px] font-bold leading-[15px]', a.earned ? 'text-ink' : 'text-ink2')}>
                              {a.name}
                            </p>
                            <p className="num t-caption mt-1 text-ink3">
                              {Math.min(a.value, a.goal)}/{a.goal}
                            </p>
                          </div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <div className="bar h-[5px] flex-1">
                            <i
                              style={{
                                width: `${pctA}%`,
                                background: a.earned ? '#C9A227' : 'rgb(var(--c-dot))',
                              }}
                            />
                          </div>
                          {shareBtn}
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}

      {/* ── SERTIFIKATLAR / CERTIFICATES: QR certificates + KIIP 100-pt breakdown ── */}
      {tab === 'certs' && (
        <div className="mt-4 space-y-3.5" data-testid="natija-certs-tab">
          <section className="rounded-[18px] border border-hairline bg-card p-3" data-testid="natija-certificates">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft">
                <Award size={16} className="text-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-headline block">{L('Sertifikatlar', 'Certificates')}</p>
                <p className="t-caption block text-ink3">
                  {signedIn ? `${certs.length} ${L('ta sertifikat', 'certificates')}` : L('hisobga bog‘lanadi', 'tied to your account')}
                </p>
              </div>
              <span className="chip-grey shrink-0">QR Verified</span>
            </div>

            {!signedIn ? (
              <p className="t-caption mt-2 text-ink2">
                {L(
                  'Sertifikat hisobingizga bog‘lanadi — QR kod orqali istalgan brauzerda tekshiriladi.',
                  'A certificate is tied to your account — verified by QR in any browser.',
                )}
                {cloud.status === 'guest'
                  ? L(' Mehmon rejimida sertifikat berilmaydi.', ' No certificates in guest mode.')
                  : L(' Kirganingizdan keyin shu yerda chiqadi.', ' It will appear here after you sign in.')}
              </p>
            ) : (
              <>
                {certs.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {certs.map((cert) => (
                      <div key={cert.id} className="flex items-center gap-1.5 rounded-[12px] bg-inset px-2.5 py-2" data-testid={`cert-row-${cert.id}`}>
                        <div className="min-w-0 flex-1">
                          <p className="t-caption truncate font-semibold text-ink">{cert.title}</p>
                          <p className="num t-caption text-ink3">
                            {cert.score}/{cert.maxScore} · {cert.levelLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => shareCertificate(cert)}
                          data-testid={`cert-share-${cert.id}`}
                          aria-label={L('Jamoaga ulashish', 'Share to Jamoa')}
                          className={cx(
                            'tap grid h-8 w-8 shrink-0 place-items-center rounded-full',
                            shared[`cert-${cert.id}`] ? 'bg-goodSoft text-good' : 'bg-accent text-white',
                          )}
                        >
                          {shared[`cert-${cert.id}`] ? <Check size={13} /> : <Share2 size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteCertificate(cert.id).then(() => setCerts((all) => all.filter((x) => x.id !== cert.id)))
                          }}
                          aria-label={L('Sertifikatni o‘chirish', 'Delete the certificate')}
                          className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card text-ink3"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {certs.length === 0 && !certMsg && (
                  <p className="t-caption mt-2 text-ink3">{L('Hozircha sertifikat yo‘q.', 'No certificates yet.')}</p>
                )}

                {track === 'kiip' ? (
                  finalTotal !== null ? (
                    <button
                      type="button"
                      disabled={certBusy}
                      onClick={() => {
                        setCertBusy(true)
                        setCertMsg('')
                        void issueCertificate({
                          examType: 'KIIP',
                          title: 'KIIP 100 ballik sinov · yozma + og‘zaki',
                          score: finalTotal,
                          maxScore: 100,
                          levelLabel: finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2',
                        })
                          .then((res) => setCerts((all) => [res.certificate, ...all]))
                          .catch((e) => setCertMsg(e instanceof Error ? e.message : L('Sertifikat berilmadi.', 'The certificate was not issued.')))
                          .finally(() => setCertBusy(false))
                      }}
                      className="btn-quiet tap mt-2 w-full"
                      data-testid="issue-kiip-cert"
                    >
                      {certBusy ? <Loader2 size={15} className="animate-spin" /> : <Award size={16} className="text-accent" />}
                      {L(`${finalTotal} ball uchun sertifikat olish`, `Get the certificate for ${finalTotal} points`)}
                    </button>
                  ) : (
                    <p className="t-caption mt-2 text-ink3">
                      {L(
                        'Sertifikat yozma (75) va og‘zaki (25) qism tugagach beriladi.',
                        'The certificate is issued once the written (75) and oral (25) parts are done.',
                      )}
                    </p>
                  )
                ) : null}
                {certMsg && <p className="t-caption mt-2 text-bad">{certMsg}</p>}
              </>
            )}
          </section>

          {track === 'kiip' && (
            <>
              <section className="rounded-[18px] border border-hairline bg-card p-3.5" data-testid="kiip-score-card">
                <div className="flex items-center justify-between gap-2">
                  <p className="t-micro text-ink3">{L('SINOV · 100 BALL', 'EXAM · 100 POINTS')}</p>
                  <button onClick={() => open('sinov')} className="t-caption font-semibold text-accent">
                    {L('Sinovga →', 'To the exam →')}
                  </button>
                </div>
                <div className="mt-2 flex items-end justify-between">
                  <div>
                    <p className={cx('num text-[30px] font-extrabold leading-none tracking-[-0.03em]', c.total === null && 'text-ink3')}>
                      {c.total !== null ? c.total : '—'}
                    </p>
                    <p className="t-caption mt-1 text-ink3">/ 100 · {L('yozma + og‘zaki', 'written + oral')}</p>
                  </div>
                  <span className={cx('num chip', c.total !== null ? 'chip-blue' : 'chip-grey')}>
                    {c.total !== null ? `${Math.round(c.total)}%` : L('to‘liq emas', 'incomplete')}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="t-secondary text-ink2">{L('Yozma · 75', 'Written · 75')}</span>
                  <span className={cx('num t-body font-semibold', c.written ? '' : 'text-ink3')}>
                    {c.written ? `${c.written.score} / 75` : '— / 75'}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="t-secondary text-ink2">{L('Og‘zaki · 25', 'Oral · 25')}</span>
                  <span className={cx('num t-body font-semibold', c.oral ? '' : 'text-ink3')}>
                    {c.oral ? `${c.oral.total} / 25` : '— / 25'}
                  </span>
                </div>
                <div className="bar mt-2.5">
                  <i style={{ width: `${c.total ?? 0}%` }} />
                </div>
              </section>

              <section className="rounded-[18px] border border-hairline bg-card p-3" data-testid="kiip-result-card">
                <div className="flex items-baseline justify-between">
                  <p className="t-micro text-ink3">{L('NATIJA KARTASI', 'RESULT CARD')}</p>
                  <span className="t-caption text-ink3">PNG · 1080×1350</span>
                </div>
                {finalTotal !== null && c.written && c.oral ? (
                  <div className="mt-2">
                    <ResultCard
                      total={finalTotal}
                      written={c.written.score}
                      oral={c.oral.total}
                      date={shortDate(Date.now())}
                      level={finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2'}
                    />
                    <button
                      type="button"
                      disabled={!signedIn}
                      data-testid="result-share-jamoa"
                      onClick={() =>
                        openShare('result', {
                          kind: 'result',
                          title: L(`KIIP sinovi natijasi · ${finalTotal}/100`, `KIIP mock result · ${finalTotal}/100`),
                          body: L(
                            `Yozma ${c.written!.score}/75 · Og‘zaki ${c.oral!.total}/25 — KIIP 100 ballik sinovdan ${finalTotal} ball (${finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2'}).`,
                            `Written ${c.written!.score}/75 · Oral ${c.oral!.total}/25 — ${finalTotal}/100 on the KIIP 100-point mock (${finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2'}).`,
                          ),
                          score_tag: `${finalTotal}/100 · ${finalTotal >= 81 ? '한국사회이해' : finalTotal >= 61 ? '중급 1' : '초급 2'}`,
                          previewEmblem: 'result',
                          previewLabel: `KIIP · ${finalTotal}/100`,
                        })
                      }
                      className={cx(
                        'tap mt-2.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-bold transition',
                        shared.result ? 'bg-goodSoft text-good' : 'bg-accent text-white disabled:opacity-50',
                      )}
                    >
                      {shared.result ? <Check size={15} /> : <Share2 size={15} />}
                      {shared.result ? L('Ulashildi ✓', 'Shared ✓') : L('Jamoaga ulashish', 'Share to Jamoa')}
                    </button>
                  </div>
                ) : (
                  <p className="t-caption mt-2 text-ink3">
                    {L(
                      'Yozma (75) va og‘zaki (25) qism tugagach, 100 ballik natija kartasi shu yerda yasaladi.',
                      'The 100-point result card is made here once the written (75) and oral (25) parts are done.',
                    )}
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* ── editable Share to Jamoa composer — never auto-posted ─────────── */}
      {shareDraft && (
        <ShareComposer
          key={shareKey}
          draft={shareDraft}
          signedIn={signedIn}
          onClose={() => setShareDraft(null)}
          onPosted={() => {
            setShared((m) => ({ ...m, [shareKey]: true }))
          }}
        />
      )}
    </div>
  )
}

/* ── 2×2 stat card — colorful circular icon badge, bold number, clean label ── */

function StatCard({
  icon: Icon,
  tone,
  value,
  unit,
  label,
  testId,
}: {
  icon: LucideIcon
  tone: string
  value: number | string
  unit?: string
  label: string
  testId: string
}) {
  return (
    <div
      className="flex min-w-0 items-center gap-2.5 rounded-[18px] border border-hairline bg-card px-3 py-3"
      data-testid={testId}
    >
      <span aria-hidden className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full', tone)}>
        <Icon size={17} strokeWidth={2.1} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="num block truncate text-[20px] font-extrabold leading-[24px] tracking-[-0.02em] text-ink">
          {value}
          {unit ? <span className="ml-1 text-[12px] font-semibold tracking-normal text-ink2">{unit}</span> : null}
        </span>
        <span className="t-caption block truncate text-ink3">{label}</span>
      </span>
    </div>
  )
}

/* ── 3D collectible badge ─────────────────────────────────────────────────── */

function Emblem({
  spec,
  earned = true,
  size = 56,
  float = true,
}: {
  spec: EmblemSpec
  earned?: boolean
  size?: number
  float?: boolean
}) {
  const Icon = spec.icon
  return (
    <span
      data-testid="emblem"
      className={cx(
        'relative grid shrink-0 place-items-center overflow-hidden',
        earned && float && 'badge-float',
      )}
      style={{
        width: size,
        height: size,
        borderRadius: size <= 36 ? 12 : 20,
        background: earned
          ? `radial-gradient(circle at 30% 24%, rgba(255,255,255,.60) 0%, rgba(255,255,255,0) 46%), linear-gradient(145deg, ${spec.from}, ${spec.to})`
          : `radial-gradient(circle at 30% 24%, rgba(255,255,255,.45) 0%, rgba(255,255,255,0) 46%), linear-gradient(145deg, ${spec.from}66, ${spec.to}77)`,
        boxShadow: earned
          ? `inset 0 2px 5px rgba(255,255,255,.5), inset 0 -4px 8px rgba(0,0,0,.22), 0 10px 18px -8px ${spec.glow}`
          : 'inset 0 2px 4px rgba(255,255,255,.4), inset 0 -3px 6px rgba(0,0,0,.16)',
      }}
    >
      <Icon
        size={Math.round(size * 0.48)}
        strokeWidth={2.1}
        className={cx('relative z-10 text-white drop-shadow-[0_2px_3px_rgba(0,0,0,.32)]', !earned && 'opacity-65')}
      />
      {earned && <span className="badge-sheen pointer-events-none absolute inset-0" />}
    </span>
  )
}

function Badge3D({ emblem, earned, pct, compact = false }: { emblem: string; earned: boolean; pct: number; compact?: boolean }) {
  const clamped = Math.max(0, Math.min(100, pct))
  const spec = EMBLEM[emblem] ?? EMBLEM.result
  if (compact) {
    const rc = 18
    const cc = 2 * Math.PI * rc
    return (
      <span className="relative grid h-11 w-11 shrink-0 place-items-center" aria-hidden>
        <svg width="44" height="44" viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
          <circle cx="22" cy="22" r={rc} fill="none" stroke="rgb(var(--c-track))" strokeWidth="3" />
          <motion.circle
            cx="22"
            cy="22"
            r={rc}
            fill="none"
            stroke={earned ? '#C9A227' : 'rgb(var(--c-dot))'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={cc}
            initial={false}
            animate={{ strokeDashoffset: cc - (clamped / 100) * cc }}
            transition={{ type: 'spring', stiffness: 90, damping: 20 }}
          />
        </svg>
        <Emblem spec={spec} earned={earned} size={32} float={false} />
        {!earned && (
          <span className="absolute bottom-0 right-0 grid h-[15px] w-[15px] place-items-center rounded-full border border-hairline bg-card/95 text-ink3 shadow-sm">
            <Lock size={8} />
          </span>
        )}
      </span>
    )
  }
  const r = 32
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid h-[76px] w-[76px] shrink-0 place-items-center" aria-hidden>
      {/* frosted progress ring — a soft track when locked, gold when earned */}
      <svg width="76" height="76" viewBox="0 0 76 76" className="absolute inset-0 -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="rgb(var(--c-track))" strokeWidth="3.5" />
        <motion.circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke={earned ? '#C9A227' : 'rgb(var(--c-dot))'}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c - (clamped / 100) * c }}
          transition={{ type: 'spring', stiffness: 90, damping: 20 }}
        />
      </svg>
      <Emblem spec={spec} earned={earned} size={56} />
      {!earned && (
        <span className="absolute bottom-0 right-0 grid h-[20px] w-[20px] place-items-center rounded-full border border-hairline bg-card/95 text-ink3 shadow-sm backdrop-blur">
          <Lock size={10} />
        </span>
      )}
    </span>
  )
}

/* ── track roadmaps ───────────────────────────────────────────────────────── */

function Row({
  n,
  name,
  state,
  threshold,
  ko,
}: {
  n: string
  name: string
  state: 'done' | 'now' | 'next' | 'locked'
  threshold?: string
  ko?: boolean
}) {
  return (
    <div className={cx('row', state === 'locked' && 'opacity-55')}>
      <span className={cx('num w-6 shrink-0 text-center text-[13px] font-semibold', state === 'now' ? 'text-accent' : 'text-ink3')}>{n}</span>
      <span className={cx('flex-1', state === 'now' ? 't-headline font-bold' : 't-body', state === 'locked' && 'text-ink3')} lang={ko ? 'ko' : undefined}>
        {name}
      </span>
      {state === 'done' && <Check size={17} className="text-good" strokeWidth={2.6} />}
      {state === 'now' && <span className="chip-blue">{pick('hozir', 'now')}</span>}
      {state === 'next' && <span className="num t-secondary text-ink2">{threshold}</span>}
      {state === 'locked' && <Lock size={15} className="text-ink3" />}
    </div>
  )
}

function KiipRoadmap({ center, stage }: { center: number; stage: number | null }) {
  const now = center >= 81 || (stage ?? 0) >= 5 ? 5 : center >= 61 || (stage ?? 0) >= 4 ? 4 : Math.max(1, Math.min(3, stage ?? 1))
  const rows: { n: string; name: string; threshold?: string; ko?: boolean }[] = [
    { n: '0', name: '사전평가', ko: true },
    { n: '1', name: 'Boshlang‘ich' },
    { n: '2', name: '초급 1', ko: true },
    { n: '3', name: '초급 2', ko: true },
    { n: '4', name: '중급 1', threshold: '61+', ko: true },
    { n: '5', name: '한국사회이해', threshold: '81+', ko: true },
  ]
  return (
    <>
      {rows.map((row, i) => {
        const n = Number(row.n)
        const state: 'done' | 'now' | 'next' | 'locked' =
          n === 0
            ? stage !== null
              ? 'done'
              : 'locked'
            : n < now
              ? 'done'
              : n === now
                ? 'now'
                : n === now + 1
                  ? 'next'
                  : 'locked'
        return (
          <div key={row.n} className={cx(i > 0 && 'border-t border-hairline')}>
            <Row n={row.n} name={row.name} state={state} threshold={row.threshold} ko={row.ko} />
          </div>
        )
      })}
    </>
  )
}

function TopikRoadmap({ center }: { center: number }) {
  const levels: [number, number][] = [
    [1, 30],
    [2, 40],
    [3, 50],
    [4, 60],
    [5, 70],
    [6, 80],
  ]
  const reached = Math.max(0, ...levels.filter(([, th]) => center >= th).map(([n]) => n))
  return (
    <>
      {levels.map(([n, th], i) => {
        const state: 'done' | 'now' | 'next' | 'locked' =
          n <= reached ? (n === reached ? 'now' : 'done') : n === reached + 1 ? 'next' : 'locked'
        return (
          <div key={n} className={cx(i > 0 && 'border-t border-hairline')}>
            <Row n={String(n)} name={`${n}급`} state={state} threshold={`${th}%+`} ko />
          </div>
        )
      })}
    </>
  )
}

function GeneralRoadmap({ center }: { center: number }) {
  const meta = TRACK_META.general
  const current = levelOf('general', center)
  return (
    <>
      {meta.levels.map((l, i) => {
        const reached = center >= l.pct
        const isNow = l === current
        const state: 'done' | 'now' | 'next' | 'locked' = isNow ? 'now' : reached ? 'done' : i === meta.levels.findIndex((x) => x === current) + 1 ? 'next' : 'locked'
        return (
          <div key={l.pct} className={cx(i > 0 && 'border-t border-hairline')}>
            {/* step number in the left column — the milestone label already carries its own 0–100% */}
            <Row n={String(i + 1)} name={pick(l.uz, l.en)} state={state} />
          </div>
        )
      })}
    </>
  )
}

/* ── editable Share to Jamoa composer modal ──────────────────────────────── */

function ShareComposer({
  draft,
  signedIn,
  onClose,
  onPosted,
}: {
  draft: ShareDraft
  signedIn: boolean
  onClose: () => void
  onPosted: () => void
}) {
  const L = (uz: string, en: string) => pick(uz, en)
  const [caption, setCaption] = useState(draft.body)
  const [customTags, setCustomTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [photo, setPhoto] = useState<{ url: string; name: string; id?: string; busy: boolean; error: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [posted, setPosted] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const hasTag = (tag: string) => new RegExp(`(^|\\s)${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`).test(caption)

  const toggleTag = (tag: string) => {
    setCaption((c) => {
      if (hasTag(tag)) {
        return c
          .replace(new RegExp(`\\s?${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'g'), '')
          .replace(/\s{2,}/g, ' ')
          .trim()
      }
      return `${c.trim()} ${tag}`.trim()
    })
  }

  const addCustomTag = () => {
    const raw = tagDraft.trim().replace(/\s+/g, '').replace(/^#+/, '')
    if (!raw) return
    const tag = `#${raw}`
    if (!customTags.includes(tag)) setCustomTags((list) => [...list, tag])
    if (!hasTag(tag)) setCaption((c) => `${c.trim()} ${tag}`.trim())
    setTagDraft('')
  }

  const pickPhoto = async (file: File | undefined | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setPhoto(null)
      return
    }
    if (photo?.url.startsWith('blob:')) URL.revokeObjectURL(photo.url)
    const url = URL.createObjectURL(file)
    setPhoto({ url, name: file.name, busy: true, error: '' })
    try {
      const saved = await uploadFile(file, file.name, 'upload')
      setPhoto({ url, name: saved.name || file.name, id: saved.id, busy: false, error: '' })
    } catch (e) {
      setPhoto({ url, name: file.name, busy: false, error: e instanceof Error ? e.message : L('Rasm yuklanmadi.', 'The photo was not uploaded.') })
    }
  }

  const removePhoto = () => {
    if (photo?.url.startsWith('blob:')) URL.revokeObjectURL(photo.url)
    setPhoto(null)
  }

  const submit = async () => {
    const body = caption.trim()
    if (body.length < 4 || busy || !signedIn) return
    if (photo && photo.busy) return
    setBusy(true)
    setError('')
    try {
      await createPost({
        kind: draft.kind,
        title: draft.title.slice(0, 120),
        body,
        score_tag: (draft.score_tag ?? '').slice(0, 40),
        photo_file: photo?.id,
      })
      setPosted(true)
      onPosted()
    } catch (e) {
      setError(e instanceof Error ? e.message : L('Jamoaga joylanmadi — qayta urinib ko‘ring.', 'Could not post to Jamoa — please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={L('Jamoaga ulashish', 'Share to Jamoa')}
      data-testid="share-composer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex max-h-[92dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[24px] border border-hairline bg-canvas shadow-hero sm:rounded-[24px]"
      >
        <div className="flex items-center gap-2 border-b border-hairline px-4 py-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
            <Share2 size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-headline truncate">{L('Jamoaga ulashish', 'Share to Jamoa')}</p>
            <p className="t-caption truncate text-ink3">{L('Matnni tahrirlang — siz tasdiqlamaguncha hech narsa joylanmaydi.', 'Edit the caption — nothing is posted until you confirm.')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={L('Yopish', 'Close')}
            data-testid="share-close"
            className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
          >
            <X size={18} />
          </button>
        </div>

        {posted ? (
          <div className="flex flex-col items-center gap-3 px-4 py-8 text-center" data-testid="share-posted">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-good text-white">
              <Check size={28} strokeWidth={3} />
            </span>
            <p className="t-headline">{L('Jamoaga joylandi ✓', 'Posted to Jamoa ✓')}</p>
            <p className="t-caption max-w-[320px] text-ink2">
              {L('Postingizni Jamoa bo‘limida ko‘rishingiz mumkin.', 'You can see your post in the Jamoa tab.')}
            </p>
            <button type="button" onClick={onClose} className="btn-primary tap mt-2 w-full max-w-[240px]">
              {L('Yopish', 'Close')}
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {/* preview of the attached badge / result */}
            {(draft.previewEmblem || draft.previewLabel) && (
              <div className="flex items-center gap-3 rounded-[16px] border border-hairline bg-card p-3" data-testid="share-preview">
                <Emblem spec={EMBLEM[draft.previewEmblem ?? 'result'] ?? EMBLEM.result} size={52} />
                <span className="min-w-0 flex-1">
                  <span className="t-caption block text-ink3">{L('Biriktirilgan yutuq', 'Attached achievement')}</span>
                  <span className="t-secondary block truncate font-semibold text-ink">{draft.previewLabel || draft.title}</span>
                  {draft.score_tag && <span className="chip-grey num mt-1 inline-flex">{draft.score_tag}</span>}
                </span>
              </div>
            )}

            <label className="t-caption mt-3 block font-semibold text-ink2" htmlFor="share-caption">
              {L('Matn', 'Caption')}
            </label>
            <textarea
              id="share-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, 2000))}
              rows={4}
              data-testid="share-caption"
              className="t-body mt-1 w-full resize-none rounded-[14px] border border-hairline bg-card px-3.5 py-2.5 text-ink placeholder:text-ink3 focus:border-accent"
              placeholder={L('Yutuqingiz haqida yozing…', 'Write about your achievement…')}
            />
            <div className="mt-1 flex items-center justify-between">
              <span className="t-caption text-ink3">{L('Xeshteglar matn oxiriga qo‘shiladi', 'Hashtags are added to the caption')}</span>
              <span className="num t-caption text-ink3">{caption.length}/2000</span>
            </div>

            {/* quick-tap hashtag chips */}
            <div className="mt-2 flex flex-wrap gap-1.5" data-testid="share-tags">
              {[...TAG_CHIPS, ...customTags].map((tag) => {
                const on = hasTag(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={on}
                    data-testid={`share-tag-${tag.replace(/^#/, '')}`}
                    className={cx(
                      'tap inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition',
                      on ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                    )}
                  >
                    <Hash size={10} />
                    {tag.replace(/^#/, '')}
                  </button>
                )
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value.replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 24))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addCustomTag()
                  }
                }}
                placeholder={L('o‘z xeshtegingiz', 'your own hashtag')}
                aria-label={L('O‘z xeshteg', 'Custom hashtag')}
                data-testid="share-custom-tag"
                className="t-secondary h-9 min-w-0 flex-1 rounded-full border border-hairline bg-card px-3 text-ink placeholder:text-ink3 focus:border-accent"
              />
              <button
                type="button"
                onClick={addCustomTag}
                disabled={!tagDraft.trim()}
                data-testid="share-add-tag"
                className="tap h-9 shrink-0 rounded-full border border-hairline bg-card px-3 text-[12px] font-semibold text-accent disabled:opacity-40"
              >
                {L('Qo‘shish', 'Add')}
              </button>
            </div>

            {/* attach a photo */}
            <div className="mt-3 rounded-[16px] border border-dashed border-hairline bg-card/60 p-3">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft text-accent">
                  <ImagePlus size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-secondary font-semibold text-ink">{L('Rasm biriktirish', 'Attach a photo')}</p>
                  <p className="t-caption text-ink3">{L('Ixtiyoriy — JPG yoki PNG, 1 GB xotirangizga yuklanadi.', 'Optional — JPG or PNG, uploaded to your 1 GB storage.')}</p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  data-testid="share-photo-input"
                  onChange={(e) => void pickPhoto(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  data-testid="share-photo-pick"
                  className="btn-quiet tap h-9 min-h-0 shrink-0 px-3 text-[12px]"
                >
                  <Camera size={14} className="text-accent" />
                  {L('Rasm tanlash', 'Choose photo')}
                </button>
              </div>
              {photo && (
                <div className="mt-2.5 flex items-center gap-2.5 rounded-[12px] bg-inset p-2" data-testid="share-photo-preview">
                  <img src={photo.url} alt="" width={56} height={56} loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-[10px] object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="t-caption truncate font-semibold text-ink">{photo.name}</p>
                    {photo.busy ? (
                      <p className="t-caption flex items-center gap-1 text-ink3">
                        <Loader2 size={11} className="animate-spin" /> {L('Yuklanmoqda…', 'Uploading…')}
                      </p>
                    ) : photo.error ? (
                      <p className="t-caption text-bad">{photo.error}</p>
                    ) : photo.id ? (
                      <p className="t-caption flex items-center gap-1 text-good">
                        <Check size={11} /> {L('R2 xotirada saqlandi', 'Saved to R2 storage')}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={removePhoto}
                    aria-label={L('Rasmni olib tashlash', 'Remove photo')}
                    data-testid="share-photo-remove"
                    className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink3"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
            </div>

            {!signedIn && (
              <p className="t-caption mt-2 text-warn">{L('Jamoaga joylash uchun hisobingizga kiring.', 'Sign in to post to Jamoa.')}</p>
            )}
            {error && (
              <p className="t-caption mt-2 rounded-[10px] bg-badSoft px-3 py-2 text-bad" role="status" data-testid="share-error">
                {error}
              </p>
            )}
          </div>
        )}

        {!posted && (
          <div className="flex gap-2 border-t border-hairline px-4 py-3">
            <button type="button" onClick={onClose} disabled={busy} data-testid="share-cancel" className="btn-quiet tap h-11 flex-1">
              {L('Bekor qilish', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!signedIn || busy || caption.trim().length < 4 || Boolean(photo?.busy)}
              data-testid="share-post"
              className="btn-primary tap h-11 min-h-0 flex-1"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
              {busy ? L('Joylanmoqda…', 'Posting…') : L('Jamoaga joylash', 'Post to Jamoa')}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  )
}
