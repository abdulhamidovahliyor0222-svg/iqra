import { useState } from 'react'
import { ChevronRight, Clock, FileText, Play, Target, Zap } from 'lucide-react'
import { Header, Row, Segmented, cx } from '../components/ui'
import { HintPill } from '../components/Hint'
import { useApp } from '../lib/store'
import { combinedScore } from '../lib/score'
import { shortDate } from '../lib/format'
import { ORAL_SETS, oralOf } from '../data/oral'
import type { StepRoute } from '../lib/plans'
import { setOf } from '../data/examSets'
import { WRITING_PROMPTS, trackItems, trackOf, type TrackId } from '../data/topik'
import { pick } from '../lib/i18n'
import { TrackExam } from '../components/TrackExam'
import { RegistrarCard } from '../components/RegistrarCard'
import { KiipDdayBanner } from '../components/KiipDdayBanner'
import { GapCalculator } from '../components/GapCalculator'
import { OralRubricCoach } from '../components/OralRubricCoach'
import { WrittenExam } from './WrittenExam'
import { OralExam } from './OralExam'

type Mode = 'yozma' | 'ogzaki'
type Pair = 'set1' | 'set2'

function HundredCard({ pair }: { pair: Pair }) {
  const s = useApp()
  const c = combinedScore(s.exams, s.orals)
  const written = [...s.exams].reverse().find((e) => (e.setId ?? 'set1') === pair) ?? null
  const oral = [...s.orals].reverse().find((o) => o.pair === pair) ?? null
  const total = written && oral ? Math.round((written.score + oral.total) * 10) / 10 : null
  return (
    <div className="card mt-6 p-4">
      <div className="flex items-baseline justify-between">
        <p className="t-micro text-ink3">100 BALLIK IMTIHON</p>
        <span className={cx('num chip', total !== null ? 'chip-blue' : 'chip-grey')}>
          {total !== null ? `${total} / 100` : 'to‘liq emas'}
        </span>
      </div>
      <div className="mt-3 space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="t-secondary text-ink2">Yozma · 75</span>
          <span className={cx('num t-body font-semibold', written ? '' : 'text-ink3')}>
            {written ? `${Math.round(written.score * 10) / 10} / 75` : '— / 75'}
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="t-secondary text-ink2">Og‘zaki · 25</span>
          <span className={cx('num t-body font-semibold', oral ? '' : 'text-ink3')}>
            {oral ? `${oral.total} / 25` : '— / 25'}
          </span>
        </div>
      </div>
      {total !== null ? (
        <div className="bar mt-3">
          <i style={{ width: `${total}%` }} />
        </div>
      ) : (
        <p className="t-caption mt-3 text-ink3">
          {c.written
            ? 'Ikki qismni topshirsangiz, 100 ballik yakuniy natija shu yerda chiqadi.'
            : 'Yozma (75) va og‘zaki (25) qismni topshiring — jami 100 ball.'}
        </p>
      )}
    </div>
  )
}

/** Everything the TOPIK / general tracks need: a timed mock, a quick drill, and TOPIK II writing. */
function TrackPanel({ track, onStart }: { track: TrackId; onStart: (mode: 'mock' | 'drill') => void }) {
  const meta = trackOf(track)
  const items = trackItems(track)
  const sections = [...new Set(items.map((i) => i.section))]
  const general = track === 'general'

  return (
    <>
      <section className="hero mt-4 p-5">
        <p className="t-micro text-accent" lang={general ? undefined : 'ko'}>
          {general ? pick('UMUMIY DARAJA SINOVI', 'GENERAL LEVEL CHECK') : meta.ko}
        </p>
        <h2 className="mt-2 text-[26px] font-extrabold leading-[31px] tracking-[-0.03em]" lang={general ? undefined : 'ko'}>
          {general ? pick('Umumiy koreys tili', 'General Korean') : meta.name}
        </h2>
        <p className="t-body mt-1 text-ink2">{general ? pick(meta.blurb_uz, 'Everyday life: bank, hospital, work, shops, 주민센터 — real phrases for living in Korea, not an exam.') : pick(meta.blurb_uz, meta.blurb_uz)}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            [`${items.length}`, pick('savol', 'questions')],
            [`${meta.minutes}`, pick('daqiqa', 'minutes')],
            [meta.level, pick('daraja', 'level')],
          ].map(([n, l]) => (
            <div key={l} className="rounded-[8px] bg-card/70 py-2.5">
              <div className="num text-[17px] font-bold leading-none" lang="ko">{n}</div>
              <div className="t-caption mt-1 text-ink3">{l}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {sections.map((sec) => (
            <span key={sec} className="chip-grey" lang="ko">{sec}</span>
          ))}
        </div>
      </section>

      <div className="mt-5 grid grid-cols-1 gap-2 md:grid-cols-2">
        <button
          onClick={() => onStart('mock')}
          className="tap flex items-center gap-3 rounded-[16px] bg-ink px-4 py-4 text-left text-canvas"
          data-testid="track-mock"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15">
            <Clock size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-headline block">To‘liq mock</span>
            <span className="t-caption block text-canvas/70">
              {items.length} savol · {meta.minutes} daqiqa · oxirida sertifikat
            </span>
          </span>
          <Play size={17} className="shrink-0" />
        </button>

        <button
          onClick={() => onStart('drill')}
          className="tap flex items-center gap-3 rounded-[16px] border border-hairline bg-card px-4 py-4 text-left"
          data-testid="track-drill"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
            <Zap size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-headline block">Tezkor mashq</span>
            <span className="t-caption block text-ink2">6 tasodifiy savol · darhol izoh</span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-ink3" />
        </button>
      </div>

      <p className="t-caption mt-3 flex items-start gap-1.5 text-ink3">
        <Target size={12} className="mt-[1px] shrink-0" /> {meta.note_uz}
      </p>

      {track === 'topik2' && (
        <section className="mt-6">
          <p className="t-micro text-ink3">TOPIK II · 쓰기 51–54</p>
          <div className="card mt-2.5 overflow-hidden">
            {WRITING_PROMPTS.map((w, i) => (
              <details key={w.id} className={cx('px-4 py-3', i > 0 && 'border-t border-hairline')}>
                <summary className="tap cursor-pointer list-none">
                  <span className="t-secondary block font-semibold text-ink" lang="ko">{w.title_ko}</span>
                  <span className="t-caption mt-0.5 block text-ink2">{w.task_ko}</span>
                </summary>
                <p className="t-caption mt-2 text-ink2">{w.guide_uz}</p>
                <p className="t-secondary mt-2 rounded-[10px] bg-inset px-3 py-2 leading-[21px]" lang="ko">
                  {w.model_ko}
                </p>
              </details>
            ))}
          </div>
          <p className="t-caption mt-2 text-ink3">
            Namuna javoblar shu ilova uchun yozilgan. Yozma qismni AI Ustozga yuborib tekshirtirsangiz ham bo‘ladi.
          </p>
        </section>
      )}

    </>
  )
}

export function Sinov({ onDone, onReview }: { onDone: () => void; onReview?: (r: StepRoute) => void }) {
  const s = useApp()
  // Strict single-track: Sinov leads directly with the active track's own exam — no track switcher.
  const [topikLevel, setTopikLevel] = useState<'topik1' | 'topik2'>('topik1')
  const track: TrackId = s.track === 'topik' ? topikLevel : s.track
  const [run, setRun] = useState<{ track: TrackId; mode: 'mock' | 'drill' } | null>(null)
  const [mode, setMode] = useState<Mode>('yozma')
  const [pair, setPair] = useState<Pair>('set1')
  const [oralId, setOralId] = useState<'oralA' | 'oralB' | null>(null)
  const sub =
    s.track === 'kiip'
      ? 'KIIP · yozma 75 + og‘zaki 25'
      : s.track === 'topik'
        ? 'TOPIK I · TOPIK II mocklari'
        : pick('Umumiy daraja sinovi · kundalik koreys tili', 'General level check · everyday Korean')

  const goOral = (p: Pair) => {
    setPair(p)
    setMode('ogzaki')
    setOralId(p === 'set2' ? 'oralB' : 'oralA')
  }

  if (run) {
    return (
      <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
        <TrackExam track={run.track} mode={run.mode} onExit={() => setRun(null)} />
      </div>
    )
  }

  if (oralId) {
    const oral = oralOf(oralId)
    return (
      <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
        <OralExam
          set={oral}
          pair={oral.pair}
          onExit={() => setOralId(null)}
          onDone={onDone}
        />
      </div>
    )
  }

  return (
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
      <Header title="Sinov" sub={sub} right={<HintPill />} />

      {s.track === 'topik' && (
        <div className="mt-5">
          <Segmented
            items={[
              { key: 'topik1', label: 'TOPIK I' },
              { key: 'topik2', label: 'TOPIK II' },
            ]}
            value={topikLevel}
            onChange={(v) => setTopikLevel(v)}
            id="sinov-topik-level"
          />
        </div>
      )}

      {track === 'kiip' ? (
        <>
          <KiipDdayBanner variant="compact" />
          <div className="mt-4">
            <Segmented
              items={[
                { key: 'yozma', label: 'Yozma 75' },
                { key: 'ogzaki', label: 'Og‘zaki 25' },
              ]}
              value={mode}
              onChange={(m) => setMode(m)}
              id="sinov-mode"
            />
          </div>

          {mode === 'yozma' ? (
            <div className="mt-4">
              <WrittenExam
                setId={pair}
                onSetId={setPair}
                onDone={onDone}
                onGoOral={goOral}
                onReview={onReview}
              />
            </div>
          ) : (
            <>
              <section className="hero mt-4 p-5">
                <p className="t-micro text-accent">구술시험 · IMTIHONCHI BILAN SUHBAT</p>
                <h2 className="mt-2 text-[26px] font-extrabold leading-[31px] tracking-[-0.03em]" lang="ko">
                  구술 25점
                </h2>
                <p className="t-body mt-1 text-ink2">
                  Besh topshiriq: matnni o‘qish, matnli savol-javob, o‘zim haqimda, rasmni tasvirlash va
                  madaniyat kartasi. Mikrofon, namuna ovoz va o‘z baholash.
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[
                    ['5', pick('topshiriq', 'tasks')],
                    ['45 s', pick('o‘qish', 'reading')],
                    ['25', pick('ball', 'points')],
                  ].map(([n, l]) => (
                    <div key={l} className="rounded-[8px] bg-card/70 py-2.5">
                      <div className="num text-[19px] font-bold leading-none">{n}</div>
                      <div className="t-caption mt-1 text-ink3">{l}</div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="mt-6">
                <p className="t-micro text-ink3">SUHBATNI TANLANG</p>
                <div className="card mt-3 overflow-hidden">
                  {ORAL_SETS.map((o, i) => {
                    const last = [...s.orals].reverse().find((r) => r.setId === o.id)
                    return (
                      <div key={o.id} className={i > 0 ? 'border-t border-hairline' : undefined}>
                        <Row onClick={() => setOralId(o.id)} label={`Og‘zaki suhbat: ${o.label_uz}`}>
                          <span className="min-w-0 flex-1">
                            <span className="t-headline block">{o.label_uz}</span>
                            <span className="t-secondary mt-0.5 block text-ink2">{o.topic_uz}</span>
                            {last ? (
                              <span className="t-caption mt-1 block text-ink3">
                                Oxirgi: {last.total}/25 · {shortDate(last.at)} ·{' '}
                                {setOf(o.pair).label_uz}
                              </span>
                            ) : null}
                          </span>
                          <span className="num chip-grey">25</span>
                          <ChevronRight size={17} className="shrink-0 text-ink3" />
                        </Row>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* v16 · 81/85 Level-5 gap calculator + the oral < 3 override */}
              <div className="mt-6" data-testid="sinov-gap-wrap">
                <GapCalculator
                  key={pair}
                  initialWritten={[...s.exams].reverse().find((e) => (e.setId ?? 'set1') === pair)?.score ?? null}
                  initialOral={[...s.orals].reverse().find((o) => o.pair === pair)?.total ?? null}
                />
              </div>

              {/* v16 · KIIP Oral Rubric Coach — 3/5 adequate vs 5/5 near-native (간접화법) */}
              <div className="mt-4" data-testid="sinov-rubric-wrap">
                <OralRubricCoach />
              </div>

              <p className="t-caption mt-4 text-ink3">
                Baho o‘z baholashingiz asosida — imtihonda imtihonchi jonli baholaydi. Yozuvlar qurilmangizda
                qoladi, serverga yuborilmaydi.
              </p>

              <HundredCard pair={pair} />
            </>
          )}
        </>
      ) : (
        <TrackPanel track={track} onStart={(m) => setRun({ track, mode: m })} />
      )}

      {s.track !== 'general' && (
        <div className="mt-7">
          <RegistrarCard site={track === 'kiip' ? 'kiip' : 'topik'} />
        </div>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-[12px] bg-inset px-3 py-2.5">
        <FileText size={13} className="mt-0.5 shrink-0 text-ink3" />
        <p className="t-caption text-ink3">
          Natijalar qurilmada saqlanadi va Natija bo‘limidagi prognozga qo‘shiladi. Sertifikat faqat
          to‘liq mock tugagach, hisobingizga bog‘lanib beriladi.
        </p>
      </div>
    </div>
  )
}
