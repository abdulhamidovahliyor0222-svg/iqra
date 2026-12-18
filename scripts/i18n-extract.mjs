/**
 * Collect every user-facing string in src/ with Babel's parser, and drop the CSS that shares the
 * same syntax, so the dictionary work is only about sentences a person reads.
 *
 *   node scripts/i18n-extract.mjs                       # summary
 *   node scripts/i18n-extract.mjs --json out.json       # {"rows":[{"s","files"}],"left":[...]}
 *   node scripts/i18n-extract.mjs --group components    # one group, one string per line
 */
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { join, extname, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@babel/parser'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/
const UZ_APOS = /[ʻ‘’ʼ]/
const LETTER = /[A-Za-z]/
const NOT_TEXT = /^(?:https?:|\/|\.\/|#|var\(|@|--|data:)/

/* Tailwind's vocabulary in one set: a string made only of these words is markup, not copy. */
const CSS_TOKENS = new Set(
  (
    'absolute relative fixed sticky static inset inset-x-0 inset-y-0 inset-0 flex inline-flex grid block inline hidden contents ' +
    'items-center items-start items-end items-baseline justify-center justify-between justify-start justify-end justify-around ' +
    'self-center grow shrink-0 flex-1 flex-col flex-wrap flex-none place-items-center place-content-center place-self-center ' +
    'overflow-hidden overflow-y-auto overflow-x-auto overflow-visible truncate pointer-events-none pointer-events-auto ' +
    'text-left text-center text-right text-transparent uppercase capitalize no-underline tabular-nums balance pretty sr-only ' +
    'transition transition-colors transition-transform transition-shadow transition-all animate-pulse cursor-pointer ' +
    'select-none group peer contents isolate touch-none antialiased backdrop-blur backdrop-blur-xl no-print print-hidden ' +
    'tap row card chip chip-blue chip-grey chip-good chip-bad glassbar bar hero appscroll appframe dot num t-micro t-caption ' +
    't-secondary t-body t-headline t-display btn-primary btn-quiet btn-good border border-x border-y border-t border-b ' +
    'border-l border-r shrink grow w-full h-full min-w-0 min-h-0 max-w-full mx-auto shadow-pill shadow-hero shadow-card ' +
    'scrollbar-none whitespace-nowrap whitespace-pre-wrap break-words break-all leading-none tracking-tight tracking-wide ' +
    'not-italic font-normal font-medium font-semibold font-bold font-extrabold italic underline'
  ).split(/\s+/),
)

const CSS_TOKEN = /^[!]?-?(?:[a-z]{2,}:)*[a-z][a-z0-9]*([-_:/][A-Za-z0-9[\]().,%#/_-]+)+$/
const NUMERIC = /^[\d.%×+\-/()·:×∗]+$/

function isCss(t) {
  if (/[{};]|rgba?\(|gradient|calc\(|env\(|var\(|@page|@media|font-family|url\(/.test(t)) return true
  const words = t.split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  let css = 0
  for (const w of words) {
    if (CSS_TOKENS.has(w) || CSS_TOKEN.test(w) || NUMERIC.test(w)) css += 1
  }
  return css === words.length
}

export function looksLikeText(s) {
  const t = s.replace(/\s+/g, ' ').trim()
  if (t.length < 2) return false
  if (!LETTER.test(t)) return false
  if (NOT_TEXT.test(t)) return false
  if (isCss(t)) return false
  if (!/\s/.test(t) && /^[a-z0-9_.:/-]+$/.test(t)) return false
  if (/^(?:[a-z0-9_-]+:)*[a-z0-9_./@-]+$/.test(t)) return false
  // Korean learning content with no Uzbek/English gloss is content, not interface copy
  if (HANGUL.test(t) && !UZ_APOS.test(t) && !/(?:^|\s)[A-Za-z]{3,}/.test(t)) return false
  return true
}

export function collect(dir = resolve(root, 'src')) {
  const files = []
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f)
      // the dictionary itself is English, not something to translate
      if (p.endsWith('/data/en')) continue
      if (statSync(p).isDirectory()) walk(p)
      else if (['.ts', '.tsx'].includes(extname(p))) files.push(p)
    }
  }
  walk(dir)

  const byString = new Map()
  const add = (s, f) => {
    if (!looksLikeText(s)) return
    const t = s.replace(/\s+/g, ' ').trim()
    const cur = byString.get(t) || new Set()
    cur.add(f.replace(root + '/', ''))
    byString.set(t, cur)
  }

  for (const f of files) {
    const src = readFileSync(f, 'utf8')
    let ast
    try {
      ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'], errorRecovery: true })
    } catch {
      continue
    }
    const visit = (node) => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach(visit)
        return
      }
      if (node.type === 'StringLiteral' && typeof node.value === 'string') add(node.value, f)
      if (node.type === 'TemplateElement' && typeof node.value?.cooked === 'string') add(node.value.cooked, f)
      if (node.type === 'JSXText' && typeof node.value === 'string') add(node.value, f)
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments') continue
        const child = node[key]
        if (child && typeof child === 'object') visit(child)
      }
    }
    visit(ast.program)
  }

  const rows = [...byString.entries()]
    .map(([s, files]) => ({ s, files: [...files].sort() }))
    .sort((a, b) => b.s.length - a.s.length || a.s.localeCompare(b.s))
  return { files: files.length, rows }
}

export function group(rows) {
  const out = {}
  for (const r of rows) {
    const area = r.files.every((f) => f.startsWith('src/components'))
      ? 'components'
      : r.files.every((f) => f.startsWith('src/data'))
        ? 'data'
        : r.files.every((f) => f.startsWith('src/screens'))
          ? 'screens'
          : 'other'
    ;(out[area] ||= []).push(r)
  }
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { files, rows } = collect()
  const jsonAt = process.argv.indexOf('--json')
  if (jsonAt > 0) writeFileSync(process.argv[jsonAt + 1], JSON.stringify({ rows }, null, 1))
  console.log(`files ${files} · strings ${rows.length} · chars ${rows.reduce((a, r) => a + r.s.length, 0)}`)
  const groups = group(rows)
  for (const [k, v] of Object.entries(groups)) {
    console.log(`${k}: ${v.length} strings · ${v.reduce((a, r) => a + r.s.length, 0)} chars`)
  }
  const want = process.argv[process.argv.indexOf('--group') + 1]
  if (process.argv.includes('--group')) {
    for (const r of groups[want] ?? []) console.log(r.s)
  }
}
