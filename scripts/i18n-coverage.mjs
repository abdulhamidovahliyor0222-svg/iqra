/**
 * How much of the interface the English dictionary actually covers.
 *
 *   node scripts/i18n-coverage.mjs           # summary + the missing strings
 *   node scripts/i18n-coverage.mjs --json    # machine-readable
 *
 * It runs the same extractor as the dictionary work over `src/`, then asks `translateText` for every
 * string. Anything the UI can render and the dictionary does not know is listed, grouped by file, so
 * the gap is a list of work rather than a guess.
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collect } from './i18n-extract.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const out = buildSync({
  stdin: {
    contents: `export { translateText } from './src/lib/i18n.ts'\nexport { EN_PHRASES } from './src/data/en.ts'\n`,
    resolveDir: root,
    loader: 'ts',
    sourcefile: 'i18n-coverage-entry.ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const dir = mkdtempSync(join(tmpdir(), 'iqra-i18n-'))
const file = join(dir, 'bundle.mjs')
writeFileSync(file, out.outputFiles[0].text)
const mod = await import(`file://${file}`)
const { translateText } = mod

const { rows } = collect()
const missing = []
let covered = 0
for (const r of rows) {
  if (translateText(r.s)) covered += 1
  else missing.push(r)
}

const byArea = {}
for (const r of missing) {
  const area = r.files[0]?.split('/').slice(0, 2).join('/') ?? 'other'
  ;(byArea[area] ||= []).push(r.s)
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ total: rows.length, covered, missing: missing.map((r) => ({ s: r.s, files: r.files })) }, null, 1))
} else {
  console.log(`source strings ${rows.length} · translated ${covered} · missing ${missing.length}`)
  for (const [area, list] of Object.entries(byArea).sort((a, b) => b[1].length - a[1].length)) {
    console.log(`\n## ${area} (${list.length})`)
    for (const s of list.slice(0, 400)) console.log(`- ${s}`)
  }
}
