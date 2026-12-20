/**
 * GET /api/tts — real spoken audio for every word and sentence in the app.
 *
 * Browser `speechSynthesis` is silent on iPhone Safari, on a Mac without a Korean voice and in
 * headless Chromium, which is exactly where a learner taps the speaker. This route turns the text into
 * an MP3 that any `<audio>` element can play:
 *
 *   text  (required, ≤ 200 characters)  — the Korean to speak
 *   lang  (optional, default ko)        — ko | en | uz | ru
 *   rate  (optional, accepted only)     — playback speed is applied by the browser, not the encoder
 *
 * Voices
 *   uz  Microsoft Edge Read Aloud neural voice `uz-UZ-SardorNeural` (real Uzbek, same engine as
 *       NightOps). There is no Google translate voice for Uzbek and no transliteration hack any more.
 *   ko  Google translate `ko` first (fast), with Edge `ko-KR-SunHiNeural` as the fallback.
 *   en  Google translate `en` first (fast), with Edge `en-US-AriaNeural` as the fallback.
 *   ru  Google translate `ru`.
 *
 * The answer is cached in the Cloudflare edge cache and, when the R2 bucket is bound, in
 * `tts/<lang>/<hash>.mp3`, so a word spoken twice by anybody is fetched once. A failed upstream is a
 * JSON 502, never a silent empty body: the client can then fall back to the device voice and say so.
 */
const MAX_TEXT = 200
const LANGS = new Set(['ko', 'en', 'uz', 'ru'])
const TTS_CACHE_TTL = 60 * 60 * 24 * 7

const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

/* Microsoft Edge Read Aloud (same neural TTS endpoint as NightOps' worker/src/tts.ts). */
const EDGE_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4'
const EDGE_SEC_MS_GEC_VERSION = '1-143.0.3650.75'
const EDGE_WS_BASE = 'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1'
const EDGE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'
const EDGE_ORIGIN = 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold'

/** Clean neural voices: real Uzbek, Korean and English — never a Turkish stand-in. */
export const TTS_VOICES: Record<'uz' | 'ko' | 'en', string> = {
  uz: 'uz-UZ-SardorNeural',
  ko: 'ko-KR-SunHiNeural',
  en: 'en-US-AriaNeural',
}

export interface TtsRequest {
  text: string
  lang: string
}

export interface TtsRoute {
  /** primary upstream for this language */
  engine: 'edge' | 'google'
  /** neural voice used for Edge (and as the clean fallback voice name for ko/en) */
  voice: string | null
  /** Google translate language code, when the primary engine is Google */
  tl: string
}

/** Which upstream each language uses. Pure, for unit tests. */
export function ttsRoute(req: TtsRequest): TtsRoute {
  if (req.lang === 'uz') return { engine: 'edge', voice: TTS_VOICES.uz, tl: 'uz' }
  if (req.lang === 'ko') return { engine: 'google', voice: TTS_VOICES.ko, tl: 'ko' }
  if (req.lang === 'en') return { engine: 'google', voice: TTS_VOICES.en, tl: 'en' }
  return { engine: 'google', voice: null, tl: 'ru' }
}

export function parseTts(url: URL): { ok: true; req: TtsRequest } | { ok: false; code: string; message: string } {
  const raw = (url.searchParams.get('text') ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return { ok: false, code: 'text_required', message: 'text is required' }
  if (raw.length > MAX_TEXT) return { ok: false, code: 'text_too_long', message: `text must be ${MAX_TEXT} characters or fewer` }
  const lang = (url.searchParams.get('lang') ?? 'ko').toLowerCase().slice(0, 2)
  return { ok: true, req: { text: raw, lang: LANGS.has(lang) ? lang : 'ko' } }
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Loose MP3 sniff — ID3 tag or an MPEG audio frame sync (0xFFEx/0xFFFx). */
export function isMp3(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.length < 128) return false
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true // "ID3"
  return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0
}

/**
 * Microsoft Edge Read Aloud neural TTS over the msedgeservices WebSocket (uz-UZ-SardorNeural,
 * ko-KR-SunHiNeural, en-US-AriaNeural). Workers deliver binary audio frames as Blobs, and they may
 * still be converting when `turn.end` arrives, so in-flight Blob conversions are tracked and only
 * resolved once every frame is collected.
 */
export async function synthesizeEdge(text: string, voice: string): Promise<Uint8Array | null> {
  try {
    // Sec-MS-GEC = SHA-256(5-minute-rounded Windows filetime ticks + trusted client token), upper-case hex.
    let ticks = Math.floor(Date.now() / 1000) + 11644473600
    ticks -= ticks % 300
    ticks *= 10_000_000
    const gec = (await sha256Hex(`${ticks}${EDGE_TOKEN}`)).toUpperCase()
    const connectionId = crypto.randomUUID().replace(/-/g, '')
    const url = `${EDGE_WS_BASE}?Ocp-Apim-Subscription-Key=${EDGE_TOKEN}&ConnectionId=${connectionId}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${EDGE_SEC_MS_GEC_VERSION}`

    let ws: any = null
    try {
      // Workers fetch() dials WebSockets with an https:// URL + Upgrade: websocket.
      const resp: any = await fetch(url.replace(/^wss:/, 'https:'), {
        headers: {
          Upgrade: 'websocket',
          'User-Agent': EDGE_UA,
          Origin: EDGE_ORIGIN,
          Pragma: 'no-cache',
          'Cache-Control': 'no-cache',
        },
      })
      ws = resp?.webSocket || null
    } catch {
      /* fall through to the WebSocket constructor */
    }
    if (!ws) {
      try {
        ws = new WebSocket(url)
      } catch {
        return null
      }
    }
    if (typeof ws.accept === 'function') ws.accept()

    return await new Promise<Uint8Array | null>((resolve) => {
      const parts: Uint8Array[] = []
      let total = 0
      let settled = false
      let turnEnded = false
      let pending = 0
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        try {
          ws.close()
        } catch {
          /* ignore */
        }
        if (!ok || total === 0) {
          resolve(null)
          return
        }
        const out = new Uint8Array(total)
        let offset = 0
        for (const p of parts) {
          out.set(p, offset)
          offset += p.length
        }
        resolve(out)
      }
      const maybeFinish = () => {
        if (settled || !turnEnded || pending > 0) return
        // Small grace so frames dispatched right after turn.end are not dropped.
        setTimeout(() => {
          if (!settled && turnEnded && pending === 0) finish(total > 0)
        }, 60)
      }
      const timer = setTimeout(() => finish(false), 12000)

      const addFrame = (buf: Uint8Array) => {
        if (buf.length < 2) return
        // Binary frame: 2-byte big-endian header length, header text, then MP3 bytes.
        const headerLen = (buf[0] << 8) | buf[1]
        if (buf.length <= 2 + headerLen) return
        const body = buf.subarray(2 + headerLen)
        if (body.length) {
          parts.push(body.slice())
          total += body.length
        }
      }

      ws.addEventListener('message', (event: any) => {
        const data = event.data
        if (typeof data === 'string') {
          if (data.includes('Path:turn.end')) {
            turnEnded = true
            maybeFinish()
          }
          return
        }
        if (data instanceof ArrayBuffer) {
          addFrame(new Uint8Array(data))
          return
        }
        if (ArrayBuffer.isView(data)) {
          addFrame(new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
          return
        }
        if (data && typeof data.arrayBuffer === 'function') {
          pending++
          ;(data as Blob)
            .arrayBuffer()
            .then((ab) => addFrame(new Uint8Array(ab)))
            .catch(() => {
              /* ignore malformed frame */
            })
            .finally(() => {
              pending--
              maybeFinish()
            })
          return
        }
        if (data instanceof Array) addFrame(new Uint8Array(data as number[]))
      })
      ws.addEventListener('close', () => {
        if (total > 0) finish(true)
      })
      ws.addEventListener('error', () => finish(false))

      const ts = new Date().toUTCString()
      const config =
        `X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
        `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`
      const requestId = crypto.randomUUID().replace(/-/g, '')
      const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      const ssml =
        `X-RequestId:${requestId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${ts}\r\nPath:ssml\r\n\r\n` +
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
        `<voice name='${voice}'><prosody pitch='+0Hz' rate='-4%' volume='+0%'>${esc}</prosody></voice></speak>`
      const sendInit = () => {
        try {
          ws.send(config)
          ws.send(ssml)
        } catch {
          finish(false)
        }
      }
      if (typeof ws.accept === 'function') sendInit()
      else ws.addEventListener('open', sendInit)
    })
  } catch {
    return null
  }
}

/** Google translate TTS — fast primary for Korean, English and Russian (no Uzbek support). */
async function synthesizeGoogle(text: string, tl: string): Promise<Uint8Array | null> {
  try {
    const upstreamUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${tl}&ttsspeed=1&total=1&idx=0&textlen=${text.length}&q=${encodeURIComponent(text)}`
    const r = await fetch(upstreamUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Referer: 'https://translate.google.com/',
        Accept: 'audio/mpeg,*/*',
      },
    })
    if (!r.ok) return null
    const bytes = new Uint8Array(await r.arrayBuffer())
    return bytes.byteLength >= 128 ? bytes : null
  } catch {
    return null
  }
}

interface R2Like {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>
  put(key: string, value: Uint8Array, opts?: unknown): Promise<unknown>
}

/** Optional abuse brake supplied by the route: called only on a cache miss, right before any
 * upstream synthesis is paid for. Cached words never count against the caller. */
export type TtsGate = () => Promise<{ allowed: boolean; retryAfterMs?: number }>

/**
 * One MP3 for one short text. `cache` is passed in so the caller owns the ExecutionContext and can
 * extend the response lifetime with `waitUntil`; `bucket` (the UPLOADS R2 binding) adds a durable
 * per-language cache beside the edge cache; `gate` rate-limits paid upstream synthesis.
 */
export async function synthesize(req: TtsRequest, cache?: Cache, bucket?: R2Like, gate?: TtsGate): Promise<Response> {
  const route = ttsRoute(req)
  const cacheKey = new Request(`https://kiip-tts.internal/v2/${req.lang}/${encodeURIComponent(req.text)}`)
  const r2Key = route.voice ? `tts/${req.lang}/${await sha256Hex(`${route.voice}|${req.text}`)}.mp3` : ''

  const hit = cache ? await cache.match(cacheKey).catch(() => undefined) : undefined
  if (hit) {
    const body = await hit.arrayBuffer()
    return new Response(body, { status: 200, headers: hit.headers })
  }
  if (bucket && r2Key) {
    try {
      const obj = await bucket.get(r2Key)
      if (obj) {
        const bytes = new Uint8Array(await obj.arrayBuffer())
        if (isMp3(bytes)) {
          const headers = mp3Headers(req, route, bytes.byteLength, 'cache-r2', route.voice ?? '')
          if (cache) await cache.put(cacheKey, new Response(bytes.slice(0), { headers })).catch(() => undefined)
          return new Response(bytes, { status: 200, headers })
        }
      }
    } catch {
      /* cache miss / R2 not bound */
    }
  }

  if (gate) {
    const g = await gate()
    if (!g.allowed) {
      return json(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterMs: g.retryAfterMs ?? 60_000,
          message: 'Too many new audio requests — please try again shortly.',
        },
        429,
      )
    }
  }

  let bytes: Uint8Array | null = null
  let engine = ''
  let voice = route.voice ?? ''
  if (route.engine === 'google') {
    bytes = await synthesizeGoogle(req.text, route.tl)
    if (bytes) engine = 'google-tts'
    if (!bytes && route.voice) {
      bytes = await synthesizeEdge(req.text, route.voice)
      if (bytes) engine = 'edge-tts'
    }
  } else {
    if (route.voice) {
      bytes = await synthesizeEdge(req.text, route.voice)
      if (bytes) engine = 'edge-tts'
    }
  }
  if (!bytes || !isMp3(bytes)) return json({ ok: false, error: 'tts_upstream_failed' }, 502)

  const headers = mp3Headers(req, route, bytes.byteLength, engine, voice)
  if (cache) await cache.put(cacheKey, new Response(bytes.slice(0), { headers })).catch(() => undefined)
  if (bucket && r2Key) {
    try {
      await bucket.put(r2Key, bytes, {
        httpMetadata: { contentType: 'audio/mpeg', cacheControl: `public, max-age=${TTS_CACHE_TTL}` },
      })
    } catch {
      /* best-effort cache write */
    }
  }
  return new Response(bytes, { status: 200, headers })
}

function mp3Headers(req: TtsRequest, route: TtsRoute, length: number, engine: string, voiceName: string): Record<string, string> {
  const headers: Record<string, string> = {
    'content-type': 'audio/mpeg',
    'content-length': String(length),
    'cache-control': `public, max-age=${TTS_CACHE_TTL}`,
    // The audio element does not read this, but a fetch-based player can.
    'access-control-allow-origin': '*',
    'x-tts-lang': req.lang,
    'x-tts-engine': engine,
    'x-tts-voice': voiceName || route.voice || '',
    'x-tts-cache': engine === 'cache-r2' ? 'r2' : 'miss',
  }
  return headers
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' },
  })
}
