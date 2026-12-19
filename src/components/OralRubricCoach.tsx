import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, GraduationCap, Volume2 } from 'lucide-react'
import { cx, Segmented } from './ui'
import { pick } from '../lib/i18n'
import { speak } from '../lib/speech'
import { ORAL_SETS } from '../data/oral'
import { ORAL_RUBRIC, RUBRIC_BANDS, readRubricOf, rubricOf, type RubricBand } from '../data/oralRubric'

type Band = '3' | '5'

/**
 * One prompt's rubric: what 3/5 (adequate) sounds like next to 5/5 (near-native 간접화법), with the
 * checklist that lifts one to the other. `taskId` is a task id («a2» … «b5») or «read:oralA».
 */
export function RubricCompare({
  taskId,
  showGloss = true,
  testId,
}: {
  taskId: string
  showGloss?: boolean
  testId?: string
}) {
  const band: RubricBand | null = taskId.startsWith('read:')
    ? readRubricOf(taskId.slice(5) as 'oralA' | 'oralB')
    : rubricOf(taskId)
  const [which, setWhich] = useState<Band>('3')
  if (!band) return null
  const adequate = which === '3'
  const ko = adequate ? band.adequate_ko : band.native_ko
  const uz = adequate ? band.adequate_uz : band.native_uz
  const en = adequate ? band.adequate_en : band.native_en
  return (
    <div data-testid={testId ?? `rubric-${taskId}`}>
      <Segmented
        id={`rubric-${taskId}`}
        size="sm"
        value={which}
        onChange={setWhich}
        items={[
          { key: '3', label: pick('3/5 · yetarli', '3/5 · adequate') },
          { key: '5', label: pick('5/5 · tabiiy (간접화법)', '5/5 · near-native (간접화법)') },
        ]}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={which}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={{ duration: 0.16 }}
          className={cx(
            'mt-2.5 rounded-[13px] border p-3.5',
            adequate ? 'border-hairline bg-card' : 'border-accentEdge bg-accentSoft/60',
          )}
        >
          <div className="flex items-center gap-1.5">
            <span
              className={cx(
                'num grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white',
                adequate ? 'bg-ink3' : 'bg-accent',
              )}
            >
              {which}
            </span>
            <p className="t-caption font-semibold text-ink2">
              {adequate ? pick('Yetarli javob — odatdagi 3 ball', 'Adequate answer — the usual 3') : pick('Tabiiy javob — 5 ball', 'Near-native answer — a 5')}
            </p>
            {ko ? (
              <button
                type="button"
                onClick={() => speak(ko, { rate: 0.9 })}
                aria-label={pick('Namunani eshitish', 'Play the model answer')}
                className="tap ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-accent"
              >
                <Volume2 size={14} />
              </button>
            ) : null}
          </div>
          {ko ? (
            <p className="mt-2 text-[15px] leading-[27px] text-ink" lang="ko">
              {ko}
            </p>
          ) : null}
          {showGloss ? <p className="t-secondary mt-2 text-ink2">{pick(uz, en)}</p> : null}
        </motion.div>
      </AnimatePresence>
      <ul className="mt-2.5 space-y-1.5">
        {band.checklist.map((c, i) => (
          <li key={i} className="flex items-start gap-2">
            <Check size={13} className="mt-1 shrink-0 text-accent" />
            <span className="t-caption text-ink2">{pick(c.uz, c.en)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The KIIP Oral Rubric Coach card: pick one of the five real task types (or the read-aloud) and
 * compare 3/5 vs 5/5. Shown in Sinov (KIIP · Og‘zaki) and in Mashq (KIIP).
 */
export function OralRubricCoach({ testId = 'oral-rubric-coach' }: { testId?: string }) {
  const setA = ORAL_SETS[0]
  const tabs = [
    { key: 'read:oralA', label: pick('1 · O‘qish', '1 · Read aloud') },
    ...setA.tasks.map((t, i) => ({ key: t.id, label: `${i + 2} · ${pick(t.label_uz, t.label_ko)}` })),
  ].filter((t) => Boolean(ORAL_RUBRIC[t.key]))
  const [tab, setTab] = useState(tabs[0]?.key ?? 'a2')

  return (
    <section className="card con-outer p-2" style={{ ['--con-pad' as string]: '8px' }} data-testid={testId}>
      <div className="con-inner bg-inset/70 p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-ink text-canvas">
            <GraduationCap size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-micro text-ink3">{pick('KIIP OG‘ZAKI · RUBRIKA MURABBIYSI', 'KIIP ORAL · RUBRIC COACH')}</p>
            <p className="t-headline mt-0.5">{pick('3/5 va 5/5 javobni yonma-yon ko‘ring', 'See a 3/5 and a 5/5 side by side')}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {RUBRIC_BANDS.map((b) => (
            <div key={b.score} className="rounded-[13px] bg-card px-3 py-2.5">
              <p className="t-caption font-bold text-ink">{pick(b.label_uz, b.label_en)}</p>
              <p className="t-caption mt-1 text-ink3">{pick(b.note_uz, b.note_en)}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto scrollbar-none pb-1">
          {tabs.map((t) => {
            const on = t.key === tab
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                data-testid={`rubric-tab-${t.key.replace(':', '-')}`}
                aria-pressed={on}
                className={cx(
                  'tap min-h-[44px] shrink-0 rounded-full px-3.5 py-2 text-[11.5px] font-semibold transition-colors',
                  on ? 'bg-accent text-white' : 'bg-card text-ink2',
                )}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        <div className="mt-3 rounded-[13px] bg-card p-3.5">
          <RubricCompare key={tab} taskId={tab} testId="oral-rubric-compare" />
        </div>
      </div>
    </section>
  )
}
