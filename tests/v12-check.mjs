#!/usr/bin/env node
/**
 * v12 checks — the Maslahat (hint) economy and the fresh-question rotation rules.
 *
 *   node tests/v12-check.mjs
 *
 * 1. KST date key + daily reset: the 3 free hints roll over at Seoul midnight, bonus carries.
 * 2. Spending takes the daily allowance first, then bonus; an empty pool returns null.
 * 3. High-score rewards: ≥80% → +1, ≥90% → +2, below 80% → 0.
 * 4. Store integration: spend / empty event / score reward / quest reward / 100% daily goal reward
 *    (each paid once), and an old day's saved hints roll to 3 next to the carried bonus.
 * 5. Placement & test rotation: the bank is large, a sample is one-per-skill and different seeds
 *    draw different papers and different option orders.
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const entry = `
export * from './src/lib/hints.ts'
export * from './src/lib/store.ts'
export * from './src/data/placement.ts'
export * from './src/lib/shuffle.ts'
export * from './src/data/exam.ts'
`
const out = buildSync({
  stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: 'v12-entry.ts' },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const dir = mkdtempSync(join(tmpdir(), 'iqra-v12-'))
const file = join(dir, 'bundle.mjs')
writeFileSync(file, out.outputFiles[0].text)
const mod = await import(`file://${file}`)

const {
  DAILY_HINTS,
  HINT_EMPTY_MSG,
  kstDayKey,
  freshHints,
  rollHints,
  spendHint,
  totalHints,
  hintsForScore,
  addBonus,
  subscribeHintEvents,
  actions,
  getState,
  hintsOf,
  PLACEMENT,
  PLACEMENT_KINDS,
  samplePlacement,
  shuffleFor,
  seededShuffle,
  seedFor,
  EXAM,
  newAttempt,
} = mod

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

console.log('\n1. KST day key & daily reset')
{
  ok('before Seoul midnight is still the same day', kstDayKey(new Date('2026-12-18T14:59:59Z')) === '2026-12-18')
  ok('at Seoul midnight the day rolls', kstDayKey(new Date('2026-12-18T15:00:00Z')) === '2026-12-19')
  ok('a fresh state is 3 daily + 0 bonus', freshHints('2026-12-18').daily === DAILY_HINTS && freshHints('2026-12-18').bonus === 0)
  const sameDay = rollHints({ key: '2026-12-18', daily: 1, bonus: 4 }, new Date('2026-12-18T10:00:00Z'))
  ok('same day keeps the remaining daily hints', sameDay.daily === 1 && sameDay.bonus === 4, JSON.stringify(sameDay))
  const nextDay = rollHints({ key: '2026-12-18', daily: 0, bonus: 4 }, new Date('2026-12-18T15:01:00Z'))
  ok('new KST day restores 3 daily and carries bonus', nextDay.key === '2026-12-19' && nextDay.daily === 3 && nextDay.bonus === 4, JSON.stringify(nextDay))
  ok('missing state starts fresh', rollHints(undefined).daily === 3)
  ok('daily never goes above 3 or below 0', rollHints({ key: kstDayKey(), daily: 9, bonus: -3 }).daily === 3 && rollHints({ key: kstDayKey(), daily: -2, bonus: 2 }).daily === 0)
}

console.log('\n2. Spending a hint')
{
  const a = { key: '2026-12-18', daily: 2, bonus: 5 }
  const b = spendHint(a)
  ok('daily is spent first', b && b.from === 'daily' && b.state.daily === 1 && b.state.bonus === 5)
  ok('the input state is untouched', a.daily === 2 && a.bonus === 5)
  const c = spendHint({ key: 'x', daily: 0, bonus: 2 })
  ok('then bonus is spent', c && c.from === 'bonus' && c.state.bonus === 1 && c.state.daily === 0)
  ok('an empty pool returns null', spendHint({ key: 'x', daily: 0, bonus: 0 }) === null)
  ok('total is daily + bonus', totalHints({ key: 'x', daily: 2, bonus: 3 }) === 5)
  ok('empty message tells how to earn hints', /≥80%/.test(HINT_EMPTY_MSG) && /maslahat/.test(HINT_EMPTY_MSG))
}

console.log('\n3. High-score rewards')
{
  ok('79% earns nothing', hintsForScore(79) === 0)
  ok('80% earns +1', hintsForScore(80) === 1)
  ok('89% earns +1', hintsForScore(89) === 1)
  ok('90% earns +2', hintsForScore(90) === 2)
  ok('100% earns +2', hintsForScore(100) === 2)
  ok('NaN earns nothing', hintsForScore(NaN) === 0)
  ok('addBonus ignores non-positive amounts', addBonus({ key: 'x', daily: 1, bonus: 2 }, 0).bonus === 2 && addBonus({ key: 'x', daily: 1, bonus: 2 }, -4).bonus === 2)
  ok('addBonus adds to the carried pool', addBonus({ key: 'x', daily: 1, bonus: 2 }, 2).bonus === 4)
}

console.log('\n4. Store: spend, earn and pay-once rules')
{
  const events = []
  const unsub = subscribeHintEvents((e) => events.push(e))

  actions.reset()
  ok('new store starts at 3 daily hints', getState().hints.daily === 3 && getState().hints.bonus === 0)

  ok('spend 1 succeeds', actions.spendHint() === true && getState().hints.daily === 2)
  ok('spend 2 succeeds', actions.spendHint() === true && getState().hints.daily === 1)
  ok('spend 3 succeeds', actions.spendHint() === true && getState().hints.daily === 0)
  ok('spend 4 fails when empty', actions.spendHint() === false)
  const emptyEv = events.find((e) => e.kind === 'empty')
  ok('an empty spend raises the encouraging toast', Boolean(emptyEv) && emptyEv.text === HINT_EMPTY_MSG, emptyEv?.text)

  events.length = 0
  ok('80% awards +1 bonus', actions.awardHintsForScore(80, 'test') === 1 && getState().hints.bonus === 1)
  ok('90% awards +2 bonus', actions.awardHintsForScore(95, 'test') === 2 && getState().hints.bonus === 3)
  ok('70% awards nothing', actions.awardHintsForScore(70, 'test') === 0 && getState().hints.bonus === 3)
  ok('the award raises an earned toast', events.some((e) => e.kind === 'earned' && e.amount === 1) && events.some((e) => e.kind === 'earned' && e.amount === 2))
  ok('spending now takes the bonus pool', actions.spendHint() === true && getState().hints.bonus === 2 && getState().hints.daily === 0)

  // Daily quest: 20 cards fills the «cards» quest → +1 bonus hint, once.
  actions.reset()
  events.length = 0
  const award = actions.award({ cards: 20, xp: 20 })
  ok('a completed daily quest pays 1 hint', award.quests.includes('cards') && award.hints === 1 && getState().hints.bonus === 1, JSON.stringify(award))
  const again = actions.award({ cards: 1, xp: 5 })
  ok('the same quest never pays a second hint', again.hints === 0 && getState().hints.bonus === 1)

  // 100% daily goal in Bugun: all steps of the core plan → +1 bonus hint, once.
  actions.reset()
  events.length = 0
  actions.setTier('core')
  for (const step of ['takrorlash', 'yangi', 'grammatika']) actions.completeStep(step, 45)
  ok('partial daily goal pays nothing', getState().hints.bonus === 0)
  actions.completeStep('yozma', 45)
  ok('100% daily goal pays +1 hint', getState().hints.bonus === 1, `bonus=${getState().hints.bonus}`)
  actions.toggleStep('yozma', 45)
  actions.toggleStep('yozma', 45)
  ok('re-ticking the goal does not pay twice', getState().hints.bonus === 1)

  // Adopting an old-day state rolls the daily allowance and keeps the earned bonus.
  actions.replaceState({ hints: { key: '2000-01-01', daily: 0, bonus: 4 } })
  const rolled = hintsOf(getState())
  ok('adopting an old-day state resets daily to 3 and keeps bonus', rolled.daily === 3 && rolled.bonus === 4 && rolled.key === kstDayKey(), JSON.stringify(rolled))

  unsub()
}

console.log('\n5. Placement & test rotation')
{
  ok('bank holds 25 questions', PLACEMENT.length >= 20, `${PLACEMENT.length}`)
  ok('all five skills are represented', PLACEMENT_KINDS.every((k) => PLACEMENT.filter((q) => q.kind === k).length >= 5))
  const p1 = samplePlacement(111)
  const p2 = samplePlacement(222)
  ok('each paper has 5 distinct questions, one per skill', p1.length === 5 && new Set(p1.map((q) => q.id)).size === 5 && PLACEMENT_KINDS.every((k) => p1.filter((q) => q.kind === k).length === 1))
  ok('different seeds draw different question sets/orders', p1.map((q) => q.id).join() !== p2.map((q) => q.id).join())
  const papers = new Set(Array.from({ length: 60 }, (_, i) => samplePlacement(100 + i * 131).map((q) => q.id).join(',')))
  ok('60 seeds produce many different papers', papers.size >= 40, `${papers.size}/60`)
  const q = p1[0]
  const o1 = shuffleFor(q.options, q.answer, seedFor(q.id, 111), q.id)
  const o2 = shuffleFor(q.options, q.answer, seedFor(q.id, 222), q.id)
  const o3 = shuffleFor(q.options, q.answer, seedFor(q.id, 333), q.id)
  ok('option order varies across attempts', new Set([o1.options.join(), o2.options.join(), o3.options.join()]).size >= 2)
  ok('the shuffled key still points at the authored answer', [o1, o2, o3].every((o) => o.options[o.answer] === q.options[q.answer]))
  const examIds = EXAM.filter((i) => i.options && i.options.length > 1).map((i) => i.id)
  const ordA = seededShuffle(examIds, seedFor('exam-order', 12345))
  const ordB = seededShuffle(examIds, seedFor('exam-order', 54321))
  ok('a new exam attempt gets a different question order', ordA.join() !== ordB.join())
  ok('shuffling keeps every question exactly once', ordA.length === examIds.length && new Set(ordA).size === ordA.length)
  ok('newAttempt() gives fresh seeds', newAttempt() !== newAttempt())
}

console.log(failures === 0 ? '\nAll v12 checks passed' : `\n${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
