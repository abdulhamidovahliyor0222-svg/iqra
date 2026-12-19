/**
 * GET /api/tts — real Korean audio for every word and sentence in the app.
 *
 * Browser `speechSynthesis` is silent on iPhone Safari, on a Mac without a Korean voice and in
 * headless Chromium, which is exactly where a learner taps the speaker. This route turns the text into
 * an MP3 that any `<audio>` element can play:
 *
 *   text  (required, ≤ 200 characters)  — the Korean to speak
 *   lang  (optional, default ko)        — ko | en | uz | ru
 *   rate  (optional, accepted only)     — playback speed is applied by the browser, not the encoder
 *
 * Uzbek is not a voice in Google's translate-tts endpoint. Uzbek Latin is read with the closest
 * supported voice — Turkish — after a small letter mapping (o‘→ö, g‘→ğ, sh→ş, ch→ç, j→c, x→h,
 * q→k, w→v). Uzbek is phonetic, so a Turkish voice pronounces the Uzbek words naturally while the
 * cache key and response header still record the requested language (`uz`).
 *
 * The answer is cached in Cloudflare's edge cache under a private key, so a word spoken twice by
 * anybody is fetched from Google once. A failed upstream is a JSON 502, never a silent empty body: the
 * client can then fall back to the device voice and say so.
 */
import { type Env } from './lib'

const MAX_TEXT = 200
const LANGS = new Set(['ko', 'en', 'uz', 'ru'])
const TTS_CACHE_TTL = 60 * 60 * 24 * 7

const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

export interface TtsRequest {
  text: string
  lang: string
}

/** Uzbek Latin → Turkish letters for the TTS voice (exported for unit tests). */
export function uzToTurkish(text: string): string {
  return text
    .replace(/o[‘’'ʻ`]/g, 'ö')
    .replace(/O[‘’'ʻ`]/g, 'Ö')
    .replace(/g[‘’'ʻ`]/g, 'ğ')
    .replace(/G[‘’'ʻ`]/g, 'Ğ')
    .replace(/[‘’'ʻ`]/g, '')
    .replace(/sh/g, 'ş')
    .replace(/SH/g, 'Ş')
    .replace(/Sh/g, 'Ş')
    .replace(/ch/g, 'ç')
    .replace(/CH/g, 'Ç')
    .replace(/Ch/g, 'Ç')
    .replace(/j/g, 'c')
    .replace(/J/g, 'C')
    .replace(/x/g, 'h')
    .replace(/X/g, 'H')
    .replace(/q/g, 'k')
    .replace(/Q/g, 'K')
    .replace(/w/g, 'v')
    .replace(/W/g, 'V')
}

/** Which upstream voice and text the translate-tts call should use. Pure, for unit tests. */
export function ttsUpstream(req: TtsRequest): { lang: string; text: string } {
  if (req.lang === 'uz') return { lang: 'tr', text: uzToTurkish(req.text) }
  return { lang: req.lang, text: req.text }
}

export function parseTts(url: URL): { ok: true; req: TtsRequest } | { ok: false; code: string; message: string } {
  const raw = (url.searchParams.get('text') ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return { ok: false, code: 'text_required', message: 'text is required' }
  if (raw.length > MAX_TEXT) return { ok: false, code: 'text_too_long', message: `text must be ${MAX_TEXT} characters or fewer` }
  const lang = (url.searchParams.get('lang') ?? 'ko').toLowerCase().slice(0, 2)
  return { ok: true, req: { text: raw, lang: LANGS.has(lang) ? lang : 'ko' } }
}

/**
 * One MP3 for one short text. `cache` is passed in so the caller owns the ExecutionContext and can
 * extend the response lifetime with `waitUntil`.
 */
export async function synthesize(req: TtsRequest, cache?: Cache): Promise<Response> {
  const up = ttsUpstream(req)
  const upstreamUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${up.lang}&ttsspeed=1&total=1&idx=0&textlen=${up.text.length}&q=${encodeURIComponent(up.text)}`
  const cacheKey = new Request(`https://kiip-tts.internal/v1/${req.lang}/${encodeURIComponent(req.text)}`)

  const hit = cache ? await cache.match(cacheKey).catch(() => undefined) : undefined
  if (hit) {
    const body = await hit.arrayBuffer()
    return new Response(body, { status: 200, headers: hit.headers })
  }

  let upstream: Response
  try {
    upstream = await fetch(upstreamUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Referer: 'https://translate.google.com/',
        Accept: 'audio/mpeg,*/*',
      },
    })
  } catch {
    return json({ ok: false, error: 'tts_upstream_unreachable' }, 502)
  }
  if (!upstream.ok) return json({ ok: false, error: 'tts_upstream_failed', status: upstream.status }, 502)

  const bytes = await upstream.arrayBuffer()
  if (bytes.byteLength < 128) return json({ ok: false, error: 'tts_empty_audio' }, 502)

  const headers: Record<string, string> = {
    'content-type': 'audio/mpeg',
    'content-length': String(bytes.byteLength),
    'cache-control': `public, max-age=${TTS_CACHE_TTL}`,
    // The audio element does not read this, but a fetch-based player can.
    'access-control-allow-origin': '*',
    'x-tts-lang': req.lang,
  }
  if (cache) {
    const forCache = new Response(bytes.slice(0), { headers })
    await cache.put(cacheKey, forCache).catch(() => undefined)
  }
  return new Response(bytes, { status: 200, headers })
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } })
}
