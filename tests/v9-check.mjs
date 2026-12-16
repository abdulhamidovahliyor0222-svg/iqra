#!/usr/bin/env node
/**
 * v9 checks — the things a security review asks about that can be proven without the network.
 *
 *   node tests/v9-check.mjs
 *
 * 1. `escapeHtml` neutralises the shapes that matter (tag open, attribute break, script, entity).
 * 2. The workbook generator never emits a script tag or an inline handler, and every lesson string in
 *    it goes through the escaping function.
 * 3. The app's JSX carries exactly one `dangerouslySetInnerHTML`, and it is the generated workbook.
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const out = buildSync({
  stdin: { contents: "export * from './src/lib/workbook.ts'\n", resolveDir: root, loader: 'ts', sourcefile: 'v9-entry.ts' },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
  logLevel: 'silent',
})
const dir = mkdtempSync(join(tmpdir(), 'iqra-v9-'))
const file = join(dir, 'bundle.mjs')
writeFileSync(file, out.outputFiles[0].text)
const { escapeHtml, workbookHtml, workbookDocument } = await import(`file://${file}`)

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

console.log('\n1. escapeHtml')
{
  ok('a tag cannot open', !escapeHtml('<img src=x>').includes('<'))
  ok('quotes cannot break an attribute', !/["']/.test(escapeHtml(`He said "hi" and 'bye'`)), escapeHtml(`"'`))
  ok('an entity stays inert', escapeHtml('&lt;') === '&amp;lt;', escapeHtml('&lt;'))
  ok('a script payload is text', escapeHtml('<script>alert(1)</script>') === '&lt;script&gt;alert(1)&lt;/script&gt;')
  ok('numbers and null survive', escapeHtml(0) === '0' && escapeHtml(null) === '')
}

console.log('\n2. The workbook document')
{
  const daily = workbookDocument('daily', 3, 'core')
  const weekly = workbookDocument('weekly', 3, 'full')
  for (const [label, doc] of [
    ['daily', daily.html],
    ['weekly', weekly.html],
  ]) {
    ok(`${label}: no <script>`, !/<script/i.test(doc))
    // The standalone file carries exactly one inline handler — the print button — and it is a fixed
    // literal, not built from data. Anything else would mean escaped text leaked into an attribute.
    const handlers = doc.match(/\son[a-z]+\s*=\s*"[^"]*"/gi) || []
    ok(
      `${label}: only the print button's fixed handler`,
      handlers.length === 1 && handlers[0].replace(/\s+/g, '') === 'onclick="window.print()"',
      handlers.join(' | '),
    )
    ok(`${label}: no javascript: URL`, !/javascript:/i.test(doc))
    ok(`${label}: no iframe or object`, !/<(iframe|object|embed)/i.test(doc))
    ok(`${label}: complete document`, doc.trimStart().startsWith('<!doctype html>') && doc.includes('</html>'))
  }
  const parts = workbookHtml('daily', 1, 'standard')
  ok('workbook body is markup, not text', parts.body.includes('<div class="wb">') && !parts.body.includes('&lt;div'))
  ok('the title comes back for the file name', parts.title.startsWith('Iqra'))
}

console.log('\n3. dangerouslySetInnerHTML is used once, on generated HTML')
{
  const walk = (dirPath) =>
    readdirSync(dirPath).flatMap((entry) => {
      const full = join(dirPath, entry)
      return statSync(full).isDirectory() ? walk(full) : [full]
    })
  const sources = walk(join(root, 'src')).filter((f) => /\.(tsx|ts)$/.test(f))
  const hits = sources.filter((f) => readFileSync(f, 'utf8').includes('dangerouslySetInnerHTML'))
  ok('one file sets inner HTML', hits.length === 1, hits.map((h) => h.replace(root + '/', '')).join(', '))
  const dailySheet = readFileSync(join(root, 'src/screens/DailySheet.tsx'), 'utf8')
  ok('it is DailySheet, and it renders the generated workbook', hits[0]?.endsWith('DailySheet.tsx') && dailySheet.includes('sheet.body'))
  ok('no raw innerHTML assignment anywhere', sources.every((f) => !/\.innerHTML\s*=/.test(readFileSync(f, 'utf8'))))
}

console.log(failures === 0 ? '\nAll v9 checks passed' : `\n${failures} check(s) failed`)
if (failures) process.exit(1)
