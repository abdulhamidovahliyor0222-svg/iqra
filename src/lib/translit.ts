/**
 * Uzbek Latin → Cyrillic, for the reading toggle. Approximate by design: it follows the
 * standard letter mapping (o‘→ў, g‘→ғ, sh→ш, ch→ч, ng→нг, ya/yu/yo→я/ю/ё) and is
 * labelled «taxminiy» in the UI — it is a reading aid, not a transliteration engine.
 */

const PAIRS: [string, string][] = [
  ['o‘', 'ў'],
  ["o'", 'ў'],
  ['oʻ', 'ў'],
  ['g‘', 'ғ'],
  ["g'", 'ғ'],
  ['gʻ', 'ғ'],
  ['sh', 'ш'],
  ['ch', 'ч'],
  ['ng', 'нг'],
  ['ya', 'я'],
  ['yu', 'ю'],
  ['yo', 'ё'],
  ['ye', 'е'],
  ['ts', 'ц'],
]

const SINGLE: Record<string, string> = {
  a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к',
  l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у',
  v: 'в', x: 'х', y: 'й', z: 'з', '’': 'ъ', "'": 'ъ',
}

const isUpper = (ch: string) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()

const cap = (src: string, out: string) => (isUpper(src[0]) ? out[0].toUpperCase() + out.slice(1) : out)

export function toCyrillic(input: string): string {
  let out = ''
  let i = 0
  const lower = input.toLowerCase()
  while (i < input.length) {
    const two = lower.slice(i, i + 2)
    const pair = PAIRS.find(([l]) => l === two)
    if (pair) {
      out += cap(input.slice(i, i + 2), pair[1])
      i += 2
      continue
    }
    const ch = lower[i]
    const single = SINGLE[ch]
    out += single ? cap(input[i], single) : input[i]
    i += 1
  }
  return out
}

/** Uzbek Cyrillic and Latin both read left-to-right; no layout change is needed. */
export const scriptLabel = (s: 'latin' | 'cyrillic') => (s === 'latin' ? 'Lotin' : 'Kirill')
