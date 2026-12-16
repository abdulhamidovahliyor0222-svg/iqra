import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Header, Row, Segmented, cx } from '../components/ui'
import { useApp } from '../lib/store'
import { combinedScore } from '../lib/score'
import { shortDate } from '../lib/format'
import { ORAL_SETS, oralOf } from '../data/oral'
import type { StepRoute } from '../lib/plans'
import { setOf } from '../data/examSets'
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

export function Sinov({ onDone, onReview }: { onDone: () => void; onReview?: (r: StepRoute) => void }) {
  const s = useApp()
  const [mode, setMode] = useState<Mode>('yozma')
  const [pair, setPair] = useState<Pair>('set1')
  const [oralId, setOralId] = useState<'oralA' | 'oralB' | null>(null)

  const goOral = (p: Pair) => {
    setPair(p)
    setMode('ogzaki')
    setOralId(p === 'set2' ? 'oralB' : 'oralA')
  }

  if (oralId) {
    const oral = oralOf(oralId)
    return (
      <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2">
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
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2">
      <Header title="Sinov" sub="100 ballik imtihon · 75 yozma + 25 og‘zaki" />

      <div className="mt-5">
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
        <>
          <div className="mt-4">
            <WrittenExam
              setId={pair}
              onSetId={setPair}
              onDone={onDone}
              onGoOral={goOral}
              onReview={onReview}
            />
          </div>
        </>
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
                ['5', 'topshiriq'],
                ['45 s', 'o‘qish'],
                ['25', 'ball'],
              ].map(([n, l]) => (
                <div key={l} className="rounded-[14px] bg-card/70 py-2.5">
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

          <p className="t-caption mt-4 text-ink3">
            Baho o‘z baholashingiz asosida — imtihonda imtihonchi jonli baholaydi. Yozuvlar qurilmangizda
            qoladi, serverga yuborilmaydi.
          </p>

          <HundredCard pair={pair} />
        </>
      )}
    </div>
  )
}
