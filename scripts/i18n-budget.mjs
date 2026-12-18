import { readFileSync, statSync } from 'node:fs'
import { execSync } from 'node:child_process'

const rows = JSON.parse(readFileSync('scripts/.strings.json', 'utf8'))
const byFile = new Map()
for (const r of rows) {
  for (const f of r.files) {
    const cur = byFile.get(f) || { n: 0, chars: 0 }
    cur.n += 1
    cur.chars += r.s.length
    byFile.set(f, cur)
  }
}
const dirs = new Map()
for (const [f, v] of byFile) {
  const d = f.split('/').slice(0, 2).join('/')
  const cur = dirs.get(d) || { n: 0, chars: 0, files: 0 }
  cur.n += v.n
  cur.chars += v.chars
  cur.files += 1
  dirs.set(d, cur)
}
console.log([...dirs.entries()].sort((a, b) => b[1].chars - a[1].chars).map(([d, v]) => `${d}\tfiles ${v.files}\tstrings ${v.n}\tchars ${v.chars}`).join('\n'))
console.log('--- largest files')
console.log([...byFile.entries()].sort((a, b) => b[1].chars - a[1].chars).slice(0, 25).map(([f, v]) => `${f}\t${v.n}\t${v.chars}`).join('\n'))
