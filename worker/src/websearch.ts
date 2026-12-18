/**
 * A small, dependency-free web search for AI Ustoz.
 *
 * Two sources, both public and cheap from a Worker:
 *   1. Wikipedia (uz / en) — good for a named thing (a grammar term, a place, an exam).
 *   2. DuckDuckGo's HTML endpoint — for everything else, including forum threads on Reddit and Quora
 *      and official pages on socinet.go.kr / topik.go.kr.
 *
 * The result is a short list of { title, url, snippet } that the model may cite. Nothing is cached and
 * nothing is written to the database; a failed search is reported as an empty list, never as an error,
 * because an answer without the web is still a useful answer.
 */
export interface WebHit {
  title: string
  url: string
  snippet: string
}

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

const decode = (s: string): string =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Parse DuckDuckGo's HTML result page. Exported so the release check can run it on a fixture. */
export function parseDuckDuckGo(html: string, limit: number): WebHit[] {
  const hits: WebHit[] = []
  const blocks = html.split(/<div class="result results_links/).slice(1)
  for (const block of blocks) {
    const link = block.match(/<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!link) continue
    let href = link[1]
    const wrapped = href.match(/[?&]uddg=([^&]+)/)
    if (wrapped) href = decodeURIComponent(wrapped[1])
    if (!/^https?:/.test(href)) continue
    const snippet = block.match(/<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/)
    hits.push({ title: decode(link[2]).slice(0, 160), url: href, snippet: snippet ? decode(snippet[1]).slice(0, 320) : '' })
    if (hits.length >= limit) break
  }
  return hits
}

async function duckduckgo(query: string, limit: number): Promise<WebHit[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=kr-kr`
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' } })
  if (!res.ok) return []
  return parseDuckDuckGo(await res.text(), limit)
}

async function wikipedia(query: string, lang: 'en' | 'uz'): Promise<WebHit[]> {
  const search = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query,
  )}&format=json&srlimit=2&origin=*`
  const res = await fetch(search, { headers: { 'user-agent': UA, accept: 'application/json' } })
  if (!res.ok) return []
  const body: any = await res.json()
  const rows = body?.query?.search ?? []
  return rows.map((r: any) => ({
    title: String(r.title ?? ''),
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(r.title ?? '').replace(/ /g, '_'))}`,
    snippet: decode(String(r.snippet ?? '')).slice(0, 300),
  }))
}

/** Search the public web. Never throws: an unreachable source contributes nothing. */
export async function webSearch(query: string, opts: { limit?: number; lang?: 'en' | 'uz' } = {}): Promise<WebHit[]> {
  const q = query.replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!q) return []
  const limit = Math.min(5, Math.max(1, opts.limit ?? 4))
  const out: WebHit[] = []
  const seen = new Set<string>()
  const push = (hits: WebHit[]) => {
    for (const h of hits) {
      if (!h.url || seen.has(h.url)) continue
      seen.add(h.url)
      out.push(h)
      if (out.length >= limit) return
    }
  }
  try {
    push(await wikipedia(q, opts.lang === 'uz' ? 'uz' : 'en'))
  } catch {
    /* no Wikipedia for this query */
  }
  try {
    push(await duckduckgo(q, limit))
  } catch {
    /* no DuckDuckGo right now */
  }
  return out.slice(0, limit)
}

/** A prompt block that lets the model cite what it was given. */
export function sourcesBlock(hits: WebHit[], lang: 'en' | 'uz'): string {
  if (hits.length === 0) return ''
  const lines = hits.map((h, i) => `[${i + 1}] ${h.title} — ${h.url}\n${h.snippet}`).join('\n')
  return lang === 'en'
    ? `Live web results (retrieved now, cite the ones you use as [1], [2] …):\n${lines}\n\nUse them when they answer the question; say plainly when they do not. Never invent a date, a fee or an exam rule that these results do not state.`
    : `Hozir olingan internet natijalari (foydalanganlarini [1], [2] … ko‘rinishida ko‘rsating):\n${lines}\n\nSavolga javob bersa, shulardan foydalaning; bermasa, ochiq ayting. Bu natijalarda yo‘q sana, to‘lov yoki imtihon qoidasini o‘ylab topmang.`
}
