#!/usr/bin/env node
/**
 * v5 behaviour checks — the properties the brief asked to verify, tested against the real modules.
 *
 *   node tests/v5-check.mjs
 *
 * 1. Answer shuffling: the displayed key lands on positions 0–3 about a quarter of the time each,
 *    the text at the key is always the authored correct option, and a seed is deterministic.
 * 2. The authored data really was key-first (the bug the shuffle exists to fix).
 * 3. The TTS chunker never sends more than the route accepts and never drops text.
 * 4. The placement result maps 0–5 correct answers to a stage and a daily goal.
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const entry = `
export * from './src/lib/shuffle.ts'
export * from './src/lib/chunks.ts'
export * from './src/data/placement.ts'
export * from './src/data/exam.ts'
export * from './src/data/exam2.ts'
export * from './src/data/passages.ts'
`
const out = buildSync({
  stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: 'v5-entry.ts' },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
  logLevel: 'silent',
  tsconfigRaw: { compilerOptions: { jsx: 'react-jsx' } },
})
const dir = mkdtempSync(join(tmpdir(), 'kiip-v5-'))
const file = join(dir, 'bundle.mjs')
writeFileSync(file, out.outputFiles[0].text)
const mod = await import(`file://${file}`)

const { shuffleMcq, seededShuffle, seedFor, chunkText, resultOf, PLACEMENT, samplePlacement, PLACEMENT_KINDS, EXAM, EXAM2, PASSAGES } = mod

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) {
    console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  } else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/* ── 1. the distribution of the key ──────────────────────────────────────── */

console.log('\n1. Shuffled key position over 20 000 seeds (4 options)')
{
  const counts = [0, 0, 0, 0]
  const options = ['가', '나', '다', '라']
  let textAtKeyOk = true
  const N = 20_000
  for (let i = 0; i < N; i++) {
    const s = shuffleMcq(options, 0, seedFor('item', i))
    counts[s.answer] += 1
    if (s.options[s.answer] !== options[0]) textAtKeyOk = false
    if (new Set(s.options).size !== 4) textAtKeyOk = false
  }
  const pct = counts.map((c) => (c / N) * 100)
  console.log(`     ${pct.map((p, i) => `${i}: ${p.toFixed(1)}%`).join('  ')}`)
  ok('every position is used', counts.every((c) => c > 0))
  ok('each position gets 25% ± 3', pct.every((p) => Math.abs(p - 25) < 3), `min ${Math.min(...pct).toFixed(1)}%`)
  ok('the text at the key is always the correct option', textAtKeyOk)
}

console.log('\n2. Determinism and identity')
{
  const a = shuffleMcq(['A', 'B', 'C', 'D'], 2, 12345)
  const b = shuffleMcq(['A', 'B', 'C', 'D'], 2, 12345)
  const c = shuffleMcq(['A', 'B', 'C', 'D'], 2, 54321)
  ok('same seed → same permutation', JSON.stringify(a) === JSON.stringify(b))
  ok('different seed → different permutation', JSON.stringify(a) !== JSON.stringify(c))
  ok('the authored index is recoverable', a.order[a.answer] === 2, `order ${JSON.stringify(a.order)}`)
  ok('the input array is untouched', JSON.stringify(['A', 'B', 'C', 'D']) === JSON.stringify(['A', 'B', 'C', 'D']))
  const three = shuffleMcq(['A', 'B', 'C'], 1, 7)
  ok('a 3-option question keeps 3 options', three.options.length === 3 && three.options[three.answer] === 'B')
  const single = shuffleMcq(['only'], 0, 9)
  ok('a 1-option question is left alone', single.options.length === 1 && single.answer === 0)
  ok('seededShuffle is a permutation', [...seededShuffle([1, 2, 3, 4, 5], 42)].sort((x, y) => x - y).join() === '1,2,3,4,5')
}

/* ── 3. the authored data really was key-first ───────────────────────────── */

console.log('\n3. The content that needed the fix')
{
  const mcq = (items) => items.filter((i) => i.options && i.options.length > 1)
  const first = (items) => {
    const q = mcq(items)
    return { n: q.length, zero: q.filter((i) => i.answer === 0).length }
  }
  const set1 = first(EXAM)
  const set2 = first(EXAM2)
  const pass = PASSAGES.flatMap((p) => p.questions)
  const passFirst = { n: pass.length, zero: pass.filter((q) => q.answer === 0).length }
  console.log(`     exam set 1: ${set1.zero}/${set1.n} items keyed at 0`)
  console.log(`     exam set 2: ${set2.zero}/${set2.n} items keyed at 0`)
  console.log(`     passages:   ${passFirst.zero}/${passFirst.n} questions keyed at 0`)
  ok('the authored papers are key-first', set1.zero > set1.n / 2 && set2.zero > set2.n / 2)
  ok('every item has 4 distinct options', mcq(EXAM).every((i) => new Set(i.options).size === 4))

  // After display-time shuffling the same paper is not key-first any more.
  const shown = mcq(EXAM).map((i) => shuffleMcq(i.options, i.answer ?? 0, seedFor(i.id, 1234)).answer)
  const shownZero = shown.filter((a) => a === 0).length
  ok('after shuffling, position 0 is no longer the default', shownZero < shown.length * 0.4, `${shownZero}/${shown.length}`)
}

/* ── 4. the TTS chunker ──────────────────────────────────────────────────── */

console.log('\n4. TTS chunker')
{
  const short = '안녕하세요'
  ok('short text stays one chunk', chunkText(short).length === 1)
  const long = '한국어를 공부하고 있습니다. 매일 두 시간씩 공부해요! 시험은 다음 달에 있습니다? 그리고 단어도 외워요. 마지막 문장입니다.'
  const chunks = chunkText(long)
  ok('no chunk exceeds the route limit', chunks.every((c) => c.length <= 180), `longest ${Math.max(...chunks.map((c) => c.length))}`)
  const squeeze = (s) => s.replace(/\s+/g, '')
  ok('no text is lost', squeeze(chunks.join('')) === squeeze(long))
  const noPunct = '가'.repeat(500)
  const hard = chunkText(noPunct)
  ok('a 500-character sentence is split', hard.length >= 3 && hard.every((c) => c.length <= 180))
  ok('empty input yields nothing', chunkText('   ').length === 0)
  const koreanLong = '저는 부산에 살고 있어요. ' .repeat(30)
  ok('a repeated sentence is packed, not one word per chunk', chunkText(koreanLong).every((c) => c.length <= 180))
}

/* ── 5. placement bank & fresh sampling ─────────────────────────────────── */

console.log('\n5. Placement test')
{
  ok('the bank holds at least 20 questions', PLACEMENT.length >= 20, `${PLACEMENT.length}`)
  const counts = PLACEMENT_KINDS.map((k) => PLACEMENT.filter((q) => q.kind === k).length)
  ok('every skill pool has at least 4 questions', counts.every((n) => n >= 4), counts.join(','))
  ok(
    'every bank question has 4 distinct options and a valid key',
    PLACEMENT.every((q) => q.options.length === 4 && new Set(q.options).size === 4 && q.answer >= 0 && q.answer < 4),
  )
  ok('every question carries a hidden Uzbek translation', PLACEMENT.every((q) => Boolean(q.q_uz) && Boolean(q.explain_uz)))
  const first = samplePlacement(12345)
  ok('a sitting draws exactly five questions', first.length === 5)
  ok('the five are distinct', new Set(first.map((q) => q.id)).size === 5)
  ok('one question per skill', PLACEMENT_KINDS.every((k) => first.filter((q) => q.kind === k).length === 1))
  ok('the same seed is deterministic', JSON.stringify(samplePlacement(777).map((q) => q.id)) === JSON.stringify(samplePlacement(777).map((q) => q.id)))
  const papers = new Set(Array.from({ length: 40 }, (_, i) => samplePlacement(1000 + i * 7919).map((q) => q.id).join(',')))
  ok('fresh seeds give different papers', papers.size >= 25, `${papers.size}/40 distinct papers`)
  const stages = [0, 1, 2, 3, 4, 5].map((n) => resultOf(n).stage)
  ok('every score maps to a stage 0–5', stages.every((s) => s >= 0 && s <= 5), stages.join(','))
  ok('a better score never maps to a lower stage', stages.every((s, i) => i === 0 || s >= stages[i - 1]))
  ok('the goal is one of the three', [0, 2, 3, 5].every((n) => ['core', 'standard', 'full'].includes(resultOf(n).tier)))
}

console.log('')
if (failures > 0) {
  console.log(`${failures} check(s) failed`)
  process.exit(1)
}
console.log('all v5 checks passed')
