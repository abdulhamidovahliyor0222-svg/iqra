import { useMemo, useState } from 'react'
import { Calculator, ShieldAlert, Trophy } from 'lucide-react'
import { cx } from './ui'
import { pick } from '../lib/i18n'
import { KIIP_GAP, gapReport } from '../lib/kiipScore'

/**
 * The 81 / 85 Level-5 gap calculator + the oral < 3 override.
 *
 * Learners lose Level 5 by a handful of oral points without ever seeing the maths: drag the two
 * sliders (or start from your last mock scores) and read exactly how many written questions or
 * oral tasks stand between you and 81 (Level 5) or 85 (skip the Level 5 class).
 */
export function GapCalculator({
  initialWritten = null,
  initialOral = null,
}: {
  initialWritten?: number | null
  initialOral?: number | null
}) {
  const [written, setWritten] = useState<number>(() => (typeof initialWritten === 'number' ? initialWritten : 60))
  const [oral, setOral] = useState<number>(() => (typeof initialOral === 'number' ? initialOral : 15))
  const r = useMemo(() => gapReport(written, oral), [written, oral])

  const tone =
    r.status === 'override'
      ? 'bad'
      : r.status === 'exempt' || r.status === 'level5'
        ? 'good'
        : r.status === 'close'
          ? 'warn'
          : 'grey'

  return (
    <section className="card con-outer p-2" style={{ ['--con-pad' as string]: '8px' }} data-testid="gap-calculator">
      <div className="con-inner bg-inset/70 p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-accent text-white">
            <Calculator size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-ink3">{pick('81 / 85 GAP KALKULYATOR', '81 / 85 GAP CALCULATOR')}</p>
            <p className="t-headline mt-0.5">{pick('5-darajaga qancha ball yetmaydi?', 'How far are you from Level 5?')}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block rounded-[13px] bg-card px-3.5 py-3">
            <span className="t-caption flex items-baseline justify-between font-semibold text-ink2">
              {pick('Yozma', 'Written')} · 75
              <span className="num t-body font-bold text-ink" data-testid="gap-written-value">
                {r.written}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={KIIP_GAP.WRITTEN_MAX}
              step={1}
              value={written}
              onChange={(e) => setWritten(Number(e.target.value))}
              aria-label={pick('Yozma ball (0–75)', 'Written score (0–75)')}
              data-testid="gap-written"
              className="mt-2 h-11 w-full accent-[rgb(var(--c-accent))]"
            />
          </label>
          <label className="block rounded-[13px] bg-card px-3.5 py-3">
            <span className="t-caption flex items-baseline justify-between font-semibold text-ink2">
              {pick('Og‘zaki', 'Oral')} · 25
              <span className="num t-body font-bold text-ink" data-testid="gap-oral-value">
                {r.oral}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={KIIP_GAP.ORAL_MAX}
              step={1}
              value={oral}
              onChange={(e) => setOral(Number(e.target.value))}
              aria-label={pick('Og‘zaki ball (0–25)', 'Oral score (0–25)')}
              data-testid="gap-oral"
              className="mt-2 h-11 w-full accent-[rgb(var(--c-accent))]"
            />
          </label>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-[13px] bg-card px-4 py-3">
          <div className="min-w-0">
            <p className="t-caption text-ink3">{pick('Jami · 100', 'Total · 100')}</p>
            <p className="num text-[32px] font-extrabold leading-none tracking-[-0.03em]" data-testid="gap-total">
              {r.total}
              <span className="text-[16px] font-semibold text-ink3"> / 100</span>
            </p>
          </div>
          <span
            data-testid="gap-status"
            className={cx(
              'num chip ml-auto shrink-0',
              tone === 'bad' && 'chip-bad',
              tone === 'good' && 'chip-good',
              tone === 'warn' && 'chip-warn',
              tone === 'grey' && 'chip-grey',
            )}
          >
            {r.status === 'override'
              ? pick('0-daraja (override)', 'Level 0 (override)')
              : r.status === 'exempt'
                ? pick('85+ · 5-ni o‘tkazish', '85+ · skip L5')
                : r.status === 'level5'
                  ? pick('5-daraja ✓', 'Level 5 ✓')
                  : pick(`81 gacha −${r.pointsTo81}`, `${r.pointsTo81} to 81`)}
          </span>
        </div>

        {/* two threshold bars: 81 (Level 5) and 85 (skip the Level 5 class) */}
        <div className="mt-3 space-y-2.5">
          {[
            { key: '81', at: 81, label: pick('81 · 5-daraja', '81 · Level 5'), hit: r.reachedL5, left: r.pointsTo81 },
            { key: '85', at: 85, label: pick('85 · 5-daraja darsini o‘tkazish', '85 · skip the Level 5 class'), hit: r.reachedExempt, left: r.pointsTo85 },
          ].map((t) => (
            <div key={t.key} data-testid={`gap-${t.key}`}>
              <div className="t-caption flex items-baseline justify-between text-ink2">
                <span>{t.label}</span>
                <span className={cx('num font-semibold', t.hit ? 'text-good' : 'text-ink3')}>
                  {t.hit ? pick('yetdi ✓', 'reached ✓') : `−${t.left}`}
                </span>
              </div>
              <div className="relative mt-1.5 h-[8px] w-full overflow-hidden rounded-full bg-track">
                <i
                  className={cx('absolute inset-y-0 left-0 rounded-full', t.hit ? 'bg-good' : 'bg-accent')}
                  style={{ width: `${Math.min(100, r.total)}%` }}
                />
                <span
                  aria-hidden
                  className="absolute inset-y-0 w-[2px] rounded-full bg-ink/40"
                  style={{ left: `calc(${t.at}% - 1px)` }}
                />
              </div>
            </div>
          ))}
        </div>

        {r.status === 'override' ? (
          <div
            data-testid="gap-override"
            className="mt-3 flex items-start gap-2 rounded-[13px] border border-bad/40 bg-badSoft px-3.5 py-2.5"
          >
            <ShieldAlert size={15} className="mt-[2px] shrink-0 text-bad" />
            <p className="t-caption text-bad">
              {pick(
                'Og‘zaki < 3 ball → avtomatik 0-daraja. Yozma 75/75 bo‘lsa ham daraja berilmaydi.',
                'Oral < 3 points → automatic Level 0. Even 75/75 written does not give a level.',
              )}
            </p>
          </div>
        ) : null}

        <p className="t-secondary mt-3 text-ink2" data-testid="gap-message">
          {pick(r.message_uz, r.message_en)}
        </p>

        {!r.override && !r.reachedExempt ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-[13px] bg-card px-3 py-2.5">
              <p className="t-caption text-ink3">{pick('81 gacha yozma savol', 'Written questions to 81')}</p>
              <p className="num t-headline mt-0.5">
                {r.reachedL5 ? '✓' : `+${r.questionsTo81}`}
                <span className="t-caption font-normal text-ink3"> × 1.5</span>
              </p>
            </div>
            <div className="rounded-[13px] bg-card px-3 py-2.5">
              <p className="t-caption text-ink3">{pick('81 gacha og‘zaki topshiriq', 'Oral tasks to 81')}</p>
              <p className="num t-headline mt-0.5">
                {r.reachedL5 ? '✓' : `+${r.oralTasksTo81}`}
                <span className="t-caption font-normal text-ink3"> × 5</span>
              </p>
            </div>
          </div>
        ) : r.reachedExempt ? (
          <p className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-good">
            <Trophy size={14} /> {pick('85 dan yuqori — 영주용 종합평가ga to‘g‘ridan-to‘g‘ri yozilishingiz mumkin.', 'Above 85 — you can register directly for 영주용 종합평가.')}
          </p>
        ) : null}
      </div>
    </section>
  )
}
