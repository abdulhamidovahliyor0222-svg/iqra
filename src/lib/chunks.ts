/**
 * Korean text → TTS-sized pieces. Pure, so it can be tested outside the browser.
 */

export const MAX_CHUNK = 180

/**
 * Split Korean text into pieces the TTS route accepts (≤200 characters), on sentence boundaries,
 * then on spaces, then hard. Every character of the input survives in exactly one piece.
 */
export function chunkText(text: string, max = MAX_CHUNK): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  if (clean.length <= max) return [clean]
  const sentences = clean.split(/(?<=[.!?…。？！])\s+/)
  const out: string[] = []
  let current = ''
  const push = () => {
    if (current.trim()) out.push(current.trim())
    current = ''
  }
  for (const sentence of sentences) {
    if (sentence.length > max) {
      push()
      let rest = sentence
      while (rest.length > max) {
        let cut = rest.lastIndexOf(' ', max)
        if (cut < max * 0.5) cut = max
        out.push(rest.slice(0, cut).trim())
        rest = rest.slice(cut).trim()
      }
      if (rest) current = rest
      continue
    }
    if ((current + ' ' + sentence).trim().length > max) push()
    current = current ? `${current} ${sentence}` : sentence
  }
  push()
  return out.filter(Boolean)
}
