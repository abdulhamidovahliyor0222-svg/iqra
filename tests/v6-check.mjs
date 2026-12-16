#!/usr/bin/env node
/**
 * v6 behaviour checks — the daily layer (XP, quests, streak) tested against the real module.
 *
 *   node tests/v6-check.mjs
 *
 * 1. XP is per finished card, and a wrong answer still pays a little.
 * 2. A quest pays exactly once per day, at the moment its bar fills.
 * 3. The three quests clamp at their target and report `paid` separately from `done`.
 * 4. The streak counts consecutive active days and stops at a missed day (today itself may be empty).
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const out = buildSync({
  stdin: { contents: "export * from './src/lib/quests.ts'\n", resolveDir: root, loader: 'ts', sourcefile: 'v6-entry.ts' },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
  logLevel: 'silent',
})
const dir = mkdtempSync(join(tmpdir(), 'kiip-v6-'))
const file = join(dir, 'bundle.mjs')
writeFileSync(file, out.outputFiles[0].text)
const mod = await import(`file://${file}`)
const { QUESTS, XP_PER_CARD, XP_PER_ANSWER, questsWith, newlyPaid, questXp, questValue, streakFrom } = mod

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

console.log('\n1. XP per piece of work')
{
  ok('a known card pays the most', XP_PER_CARD.good === 10, `good=${XP_PER_CARD.good}`)
  ok('a hard card pays less', XP_PER_CARD.hard < XP_PER_CARD.good, `hard=${XP_PER_CARD.hard}`)
  ok('a missed card still pays', XP_PER_CARD.again > 0 && XP_PER_CARD.again < XP_PER_CARD.hard, `again=${XP_PER_CARD.again}`)
  ok('a correct answer pays more than a wrong one', XP_PER_ANSWER.correct > XP_PER_ANSWER.wrong, `${XP_PER_ANSWER.correct}/${XP_PER_ANSWER.wrong}`)
}

console.log('\n2. A quest pays once per day')
{
  const first = newlyPaid({ cards: 20, correct: 0, steps: 0 }, [])
  ok('20 cards reaches the card quest', first.length === 1 && first[0].id === 'cards', JSON.stringify(first.map((q) => q.id)))
  ok('it pays its own XP', questXp(['cards']) === QUESTS.find((q) => q.id === 'cards').xp, `+${questXp(['cards'])}`)
  const again = newlyPaid({ cards: 20, correct: 0, steps: 0 }, ['cards'])
  ok('and never pays twice', again.length === 0)
  const two = newlyPaid({ cards: 20, correct: 10, steps: 3 }, ['cards'])
  ok('two more quests fill together', two.length === 2 && questXp(two.map((q) => q.id)) === 60, `+${questXp(two.map((q) => q.id))}`)
}

console.log('\n3. Quest bars clamp and report state')
{
  const view = questsWith({ cards: 27, correct: 4, steps: 3 }, ['steps'])
  const cards = view.find((q) => q.id === 'cards')
  ok('a bar never runs past its target', cards.value === cards.target && cards.done, `${cards.value}/${cards.target}`)
  ok('done is not the same as paid', view.find((q) => q.id === 'steps').paid && view.find((q) => q.id === 'cards').paid === false)
  ok('value reads from the right counter', questValue('correct', { cards: 9, correct: 7, steps: 2 }) === 7)
  ok('negative counters never show', questsWith({ cards: -5, correct: 0, steps: 0 }, []).find((q) => q.id === 'cards').value === 0)
}

console.log('\n4. The streak')
{
  const day = (offset) => {
    const d = new Date('2026-12-16T10:00:00')
    d.setDate(d.getDate() - offset)
    const off = d.getTime() - d.getTimezoneOffset() * 60000
    return new Date(off).toISOString().slice(0, 10)
  }
  const active = new Set([day(0), day(1), day(2), day(4)])
  const streak = streakFrom((k) => active.has(k), new Date('2026-12-16T10:00:00'))
  ok('three consecutive days ending today', streak === 3, `${streak}`)
  const restToday = streakFrom((k) => new Set([day(1), day(2)]).has(k), new Date('2026-12-16T10:00:00'))
  ok('a rest day today keeps yesterday’s streak', restToday === 2, `${restToday}`)
  const broken = streakFrom((k) => new Set([day(0), day(2)]).has(k), new Date('2026-12-16T10:00:00'))
  ok('a missed day resets it to 1', broken === 1, `${broken}`)
}

console.log(`\n${failures === 0 ? 'all v6 checks passed' : `${failures} check(s) failed`}`)
process.exit(failures === 0 ? 0 : 1)
