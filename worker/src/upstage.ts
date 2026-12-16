/**
 * Upstage: Document Parse for the paperwork, Solar Pro for the answer.
 *
 * A KIIP workbook page or a test sheet photographed with a phone is usually a scan with no text layer,
 * and Korean tables lose their shape in a plain OCR pass. Upstage's `document-digitization` endpoint
 * returns clean text (and a markdown table) from a PDF or an image, so the model answers about the
 * actual questions instead of guessing at pixels. The text then goes to whichever engine answers —
 * Gemini, Solar Pro, or Workers AI.
 *
 * The key and the document bytes are never logged. A failed parse is not a failed upload: the file is
 * still sent as it was, and the answer says the text could not be read.
 */
import { type Env } from './lib'

const PARSE_URL = 'https://api.upstage.ai/v1/document-digitization'
const CHAT_URL = 'https://api.upstage.ai/v1/chat/completions'
const MAX_TEXT_CHARS = 60_000

export const upstageConfigured = (env: Env, byok?: string | null) => Boolean(byok || env.UPSTAGE_API_KEY)

function base64ToBytes(compact: string): Uint8Array {
  const bin = atob(compact)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

/** Plain text from a Document Parse response: content.text, then markdown, then per-element text. */
export function parseText(body: unknown): string | null {
  const j = body as {
    content?: { text?: unknown; markdown?: unknown }
    elements?: { content?: { text?: unknown; markdown?: unknown } }[]
  } | null
  if (!j || typeof j !== 'object') return null
  const content = j.content ?? {}
  for (const v of [content.text, content.markdown]) {
    if (typeof v === 'string' && v.trim()) return v.trim().slice(0, MAX_TEXT_CHARS)
  }
  const parts = (Array.isArray(j.elements) ? j.elements : [])
    .map((e) => {
      const c = e?.content
      if (typeof c?.text === 'string' && c.text.trim()) return c.text
      return typeof c?.markdown === 'string' ? c.markdown : ''
    })
    .filter((s) => s.trim())
  const joined = parts.join('\n').trim()
  return joined ? joined.slice(0, MAX_TEXT_CHARS) : null
}

export interface ParsedDocument {
  name: string
  text: string
}

/**
 * Run Document Parse over each file that benefits from it (PDFs, and photos of paper when the
 * answering engine cannot see images). Returns only the files that produced text.
 */
export async function parseDocuments(
  apiKey: string,
  files: { name: string; mime: string; base64: string }[],
): Promise<ParsedDocument[]> {
  const out: ParsedDocument[] = []
  for (const file of files.slice(0, 3)) {
    try {
      const bytes = base64ToBytes(file.base64)
      const form = new FormData()
      const type = file.mime || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png')
      form.append('document', new Blob([bytes.slice().buffer as ArrayBuffer], { type }), file.name || 'document.pdf')
      form.append('model', 'document-parse')
      form.append('output_formats', "['text','markdown']")
      form.append('ocr', 'auto')
      const res = await fetch(PARSE_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
      })
      if (!res.ok) continue
      const text = parseText(await res.json().catch(() => null))
      if (text) out.push({ name: file.name, text })
    } catch {
      /* network, quota or a bad payload: this file keeps whatever the other engines can see */
    }
  }
  return out
}

/** Solar Pro in OpenAI-compatible JSON mode. */
export async function upstageJson(
  env: Env,
  apiKey: string,
  input: { system: string; user: string; maxTokens: number; temperature?: number },
): Promise<{ data: any; model: string }> {
  // solar-pro2 / solar-pro were retired for this account in late 2026; solar-pro-4 is the live id
  // (`model: "solar-pro4-260806"` in its reply). The older ids stay last in case a key predates it.
  const models = [...new Set([env.UPSTAGE_MODEL || 'solar-pro-4', 'solar-pro2', 'solar-pro'])]
  const errors: string[] = []
  for (const model of models) {
    try {
      const res = await fetch(CHAT_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: input.system },
            { role: 'user', content: input.user },
          ],
          temperature: input.temperature ?? 0.3,
          max_tokens: input.maxTokens,
          response_format: { type: 'json_object' },
        }),
      })
      if (!res.ok) {
        errors.push(`${model}:${res.status}`)
        continue
      }
      const body: any = await res.json()
      const raw = body?.choices?.[0]?.message?.content ?? ''
      const { extractJson } = await import('./lib')
      const data = extractJson(String(raw))
      if (data && typeof data === 'object') return { data, model: String(body?.model ?? model) }
      errors.push(`${model}:unparsable`)
    } catch (e) {
      errors.push(`${model}:${String(e instanceof Error ? e.message : e).slice(0, 80)}`)
    }
  }
  throw new Error(`upstage_failed(${errors.join(',')})`)
}

/** Validate a key with the cheapest possible Solar call (1 token). */
export async function testUpstageKey(apiKey: string): Promise<'ok' | 'invalid_key' | 'rate_limited' | 'upstream_error' | 'network_error'> {
  try {
    const res = await fetch(CHAT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'solar-pro-4',
        messages: [{ role: 'user', content: 'hi' }],
        max_tokens: 1,
      }),
    })
    if (res.status === 400 || res.status === 401 || res.status === 403) return 'invalid_key'
    if (res.status === 429) return 'rate_limited'
    return res.ok ? 'ok' : 'upstream_error'
  } catch {
    return 'network_error'
  }
}
