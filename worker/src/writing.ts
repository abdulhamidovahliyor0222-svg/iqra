/**
 * TOPIK Writing Correction — one signed-in AI Ustoz turn that reads a learner's Korean writing
 * (everyday note, TOPIK II 쓰기 51–54 practice, KIIP writing) and returns inline corrections and
 * a more natural phrasing, as strict JSON the app can render as chips.
 */
import type { Env } from './lib'
import { str } from './lib'
import { chatJson } from './ai'
import { fail, readJson, reply } from './http'
import { sessionUser } from './auth'
import { creditsExhaustedBody, spendAiTurn } from './v7'

export const WRITING_SYSTEM = `You are "AI Ustoz", the Korean writing coach inside Iqra, a Korean-learning platform for Uzbek speakers. You correct one short piece of Korean writing (TOPIK II 쓰기 practice, KIIP writing or an everyday note).

Return EXACTLY one JSON object, no markdown, no code fences:
{"corrected_ko":"...","natural_ko":"...","score":0-100,"corrections":[{"from_ko":"...","to_ko":"...","why_uz":"...","why_en":"..."}],"feedback_uz":"...","feedback_en":"..."}

Rules
- corrected_ko: the learner's text with only necessary grammar, particle and spacing fixes. Korean only, Hangul, no romanisation.
- natural_ko: how a Korean would say the same thing naturally at the learner's level; may equal corrected_ko.
- corrections: up to 5 items; each from_ko is a snippet from the learner's text (or the wrong form) and to_ko the fix. why_uz in Latin-script Uzbek (one short sentence), why_en one short English sentence. If the text has no errors, return an empty list.
- score: 0-100 estimate of TOPIK II intermediate writing quality (task, grammar, vocabulary, coherence). Never claim it is an official score.
- feedback_uz / feedback_en: one or two encouraging, specific sentences; name the single next thing to improve.
- Never invent grammar rules; if unsure, keep the learner's original form.`

export const WRITING_MAX_CHARS = 1000

export interface WritingCorrection {
  from_ko: string
  to_ko: string
  why_uz: string
  why_en: string
}

export interface WritingResult {
  corrected_ko: string
  natural_ko: string
  score: number
  corrections: WritingCorrection[]
  feedback_uz: string
  feedback_en: string
}

/** Validate and trim the model's answer. Exported for tests. */
export function normaliseWriting(data: any, original: string): WritingResult | null {
  if (!data || typeof data !== 'object') return null
  const corrected = str(data.corrected_ko ?? data.corrected ?? '', 1600) || original
  const natural = str(data.natural_ko ?? data.natural ?? '', 1600) || corrected
  const rawScore = Number(data.score)
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 0
  const list = Array.isArray(data.corrections) ? data.corrections.slice(0, 5) : []
  const corrections: WritingCorrection[] = list
    .map((c: any) => ({
      from_ko: str(c?.from_ko ?? c?.from ?? '', 220),
      to_ko: str(c?.to_ko ?? c?.to ?? '', 220),
      why_uz: str(c?.why_uz ?? '', 260),
      why_en: str(c?.why_en ?? '', 260),
    }))
    .filter((c: WritingCorrection) => c.from_ko && c.to_ko)
  const feedback_uz = str(data.feedback_uz ?? '', 400)
  const feedback_en = str(data.feedback_en ?? '', 400)
  if (!corrected && corrections.length === 0 && !feedback_uz && !feedback_en) return null
  return { corrected_ko: corrected, natural_ko: natural, score, corrections, feedback_uz, feedback_en }
}

export async function apiWriting(request: Request, env: Env): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return fail(401, 'unauthorized', 'Yozma tekshiruv uchun hisobingizga kiring.', request)
  const body = await readJson(request)
  const text = str(body?.text, WRITING_MAX_CHARS)
  const topic = str(body?.topic, 200)
  const level = ['topik1', 'topik2', 'kiip', 'general'].includes(String(body?.level)) ? String(body.level) : 'topik2'
  if (text.length < 8) return fail(400, 'too_short', 'Kamida 8 belgi koreyscha yozing.', request)

  const spend = await spendAiTurn(env, user)
  if (!spend.ok) return reply(creditsExhaustedBody(spend.state), 402, request)

  let lastFailure = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await chatJson(env, {
        system: WRITING_SYSTEM,
        prompt: `level: ${level}\ntopic: ${topic || '(free write)'}\nlearner text:\n${text}\n\nAnswer as the JSON object specified.`,
        maxTokens: 1100,
        engine: 'auto',
      })
      const clean = normaliseWriting(out.data, text)
      if (clean) return reply({ ok: true, ...clean, model: out.model, engine: out.provider, credits: spend.state }, 200, request)
      lastFailure = 'missing corrected_ko and feedback'
    } catch (error) {
      lastFailure = String(error).slice(0, 160)
      break
    }
  }
  return reply({ ok: false, error: 'ai_unavailable', message: 'AI Ustoz hozir javob bera olmadi.', detail: lastFailure }, 502, request)
}
