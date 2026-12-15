/**
 * KIIP Uzbek Prep — Cloudflare Worker API
 *
 * One Worker, four jobs:
 *   1. account + session auth (PBKDF2 password hashes, hashed bearer sessions)
 *   2. cross-device state sync in D1 (user_state)
 *   3. AI video companion — Uzbek translation, study notes, flashcards, quiz,
 *      cached per video in D1 so each video is generated once
 *   4. the 100 %-connected "AI Ustoz" agent — answers with the learner's real
 *      app state in view and returns executable actions the app applies at once
 *
 * Bindings: DB (D1), AI (Workers AI) — see wrangler.toml.
 */

interface Env {
  DB: any
  AI: any
  AI_MODEL?: string
  AI_FALLBACK_MODEL?: string
}

const SESSION_DAYS = 30
const SESSION_COOKIE = 'kiip_sid'
const GUIDE_TTL_MS = 45 * 24 * 60 * 60 * 1000
const MAX_BODY = 400_000
const enc = new TextEncoder()

/* ── responses & CORS ────────────────────────────────────────────────────── */

function cors(origin: string | null): Record<string, string> {
  const allow =
    !!origin &&
    (/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.pages\.dev$/i.test(origin) ||
      /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i.test(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin))
  const h: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
  if (allow && origin) {
    h['Access-Control-Allow-Origin'] = origin
    h['Access-Control-Allow-Credentials'] = 'true'
  }
  return h
}

function reply(body: unknown, status: number, request: Request, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...cors(request.headers.get('Origin')), ...extra },
  })
}

const fail = (status: number, code: string, message: string, request: Request) =>
  reply({ ok: false, error: code, message }, status, request)

async function readJson(request: Request): Promise<any> {
  const len = Number(request.headers.get('content-length') || 0)
  if (len > MAX_BODY) throw new Error('too_large')
  const text = await request.text()
  if (text.length > MAX_BODY) throw new Error('too_large')
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('bad_json')
  }
}

/* ── crypto ──────────────────────────────────────────────────────────────── */

const b64 = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : buf)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

const PBKDF2_ITERATIONS = 5_000

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  )
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64(salt)}$${b64(bits)}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = String(stored || '').split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false
  const iterations = Number(parts[1]) || 0
  if (iterations < 1) return false
  const salt = unb64(parts[2])
  const expected = unb64(parts[3])
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256),
  )
  if (bits.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i]
  return diff === 0
}

async function sha256hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const uuid = () => crypto.randomUUID()

/* ── sessions ────────────────────────────────────────────────────────────── */

interface SessionUser {
  id: string
  email: string
  name: string
}

function bearerOf(request: Request): string {
  const header = request.headers.get('Authorization') || ''
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim()
  const cookie = request.headers.get('Cookie') || ''
  const hit = cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  return hit ? decodeURIComponent(hit.slice(SESSION_COOKIE.length + 1)) : ''
}

async function sessionUser(request: Request, env: Env): Promise<SessionUser | null> {
  const token = bearerOf(request)
  if (!token || token.length < 20) return null
  const hash = await sha256hex(token)
  const row = await env.DB.prepare(
    `SELECT s.expires_at, u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?1`,
  )
    .bind(hash)
    .first()
  if (!row) return null
  if (Number(row.expires_at) < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(hash).run()
    return null
  }
  return { id: row.id, email: row.email, name: row.name }
}

async function openSession(env: Env, userId: string): Promise<string> {
  const token = newToken()
  const now = Date.now()
  const expires = now + SESSION_DAYS * 86_400_000
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?1,?2,?3,?4)')
    .bind(await sha256hex(token), userId, expires, now)
    .run()
  return token
}

const sessionCookie = (token: string | null, request: Request) => {
  const secure = (request.headers.get('Origin') || '').startsWith('http://') ? '' : ' Secure'
  const value =
    token === null
      ? `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=None;${secure}`
      : `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; SameSite=None;${secure}`
  return { 'Set-Cookie': value }
}

const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 160

/* ── Workers AI ──────────────────────────────────────────────────────────── */

function extractJson(text: string): any {
  if (!text) return null
  let t = String(text).trim()
  t = t.replace(/^```(?:json)?/i, '').replace(/```\s*$/, '').trim()
  try {
    return JSON.parse(t)
  } catch {
    /* fall through to brace slicing */
  }
  const start = t.indexOf('{')
  const end = t.lastIndexOf('}')
  if (start >= 0 && end > start) {
    const slice = t.slice(start, end + 1)
    try {
      return JSON.parse(slice)
    } catch {
      /* give up */
    }
  }
  return null
}

/**
 * The Workers AI binding answers in the OpenAI-compatible shape. When the model
 * returns a JSON object, `response` can arrive already parsed, so both the parsed
 * object and the raw text are accepted here.
 */
function aiJsonPayload(raw: any): any {
  if (!raw) return null
  if (typeof raw === 'string') return extractJson(raw)
  if (raw.response && typeof raw.response === 'object') return raw.response
  const content = raw.choices?.[0]?.message?.content
  for (const candidate of [raw.response, content]) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const parsed = extractJson(candidate)
      if (parsed) return parsed
    }
  }
  return null
}

async function aiJson(
  env: Env,
  system: string,
  user: string,
  maxTokens = 1600,
): Promise<{ data: any; model: string }> {
  const models = [env.AI_MODEL, env.AI_FALLBACK_MODEL].filter((m): m is string => Boolean(m))
  if (models.length === 0) models.push('@cf/meta/llama-3.3-70b-instruct-fp8-fast')
  const errors: string[] = []
  for (const model of models) {
    try {
      const raw: any = await env.AI.run(model, {
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        max_tokens: maxTokens,
        temperature: 0.3,
      })
      const data = aiJsonPayload(raw)
      if (data && typeof data === 'object') return { data, model }
      errors.push(`${model}: unparsable output (${JSON.stringify(raw).slice(0, 120)})`)
    } catch (error) {
      errors.push(`${model}: ${error instanceof Error ? error.message : String(error)}`.slice(0, 220))
    }
  }
  throw new Error(errors.join(' | ') || 'ai_failed')
}

/* ── prompt: video guide ─────────────────────────────────────────────────── */

const GUIDE_SYSTEM = `You are "AI Ustoz", the study-companion writer inside KIIP Uzbek Prep, a free unofficial study app for Uzbek speakers preparing for Korea's KIIP 사전평가 and for 초급2 classes on the way to 중급1.

You write the companion for ONE official KIIP unit video of the Ministry of Justice channel (@kiip7543). You do not watch the video and you never quote its dialogue or claim to know what the presenters say. You build the companion from the unit number, the Korean title, and that unit's target grammar and vocabulary in the official KIIP 초급 curriculum.

Write natural, simple, neutral Latin-script Uzbek. Korean stays exactly as in the textbook. Romanisation uses Revised Romanization without tone marks.

Return EXACTLY one JSON object, no markdown and no code fences:
{
  "title_uz": "the Korean title translated into natural Uzbek",
  "summary_uz": "2 sentences on what this unit teaches and why it matters for the exam",
  "sections": [{"heading_uz": "Grammar", "body_uz": "..."}],
  "expressions": [{"ko": "...", "uz": "...", "note_uz": "..."}],
  "flashcards": [{"ko": "...", "ro": "...", "uz": "...", "example_ko": "...", "example_uz": "..."}],
  "quiz": [{"q_ko": "...", "q_uz": "...", "options": ["...", "...", "...", "..."], "answer": 0, "explain_uz": "..."}]
}

Rules
- sections: exactly 3, headed "Grammatika", "So'z boyligi", "Imtihonda qanday chiqadi"; each body names the unit's real grammar pattern or word group in 2 full sentences (20-35 words), never a bare phrase.
- expressions: exactly 6 of the unit's most useful phrases; note_uz is one short line on when to use it.
- flashcards: exactly 5 unit words. ko is Korean only, ro is standard Revised Romanization as in a dictionary (메뉴 → menyu), uz is the meaning, both examples one short sentence and natural 초급2 Korean.
- quiz: exactly 4 questions on this unit, 2 vocabulary and 2 grammar. q_ko asks the question in Korean, q_uz repeats it in Uzbek, options are exactly 4 different Korean strings (never repeat an option), answer is the 0-based index of the correct option, explain_uz translates the correct option and says why it fits, in one Uzbek line of at most 20 words.
- Before you answer, check every Korean sentence for particles, verb endings and spacing at 초급2 level. A wrong example teaches a wrong habit, so only write Korean you are sure is correct.
- Stay consistent with real KIIP 초급 material. Never invent exam rules, dates or point values.
- summary 2 sentences. Under 550 words in total. Valid JSON only, no trailing commas.`

/* ── prompt: the connected agent ─────────────────────────────────────────── */

const AGENT_SYSTEM = `You are "AI Ustoz", the assistant built into KIIP Uzbek Prep — a study app for Uzbek speakers preparing for Korea's KIIP 사전평가, for 초급2 classes and for the 중급1 step. You are connected to the app itself: you see the learner's real state (today's checklist, SRS cards, mistake notebook, exam scores, forecast, active unit) and you can change the app by returning actions.

How you answer
- Latin-script Uzbek, at most 90 words, plain text only: no markdown, no headings, no bullet symbols other than "-" at line start.
- Korean you teach is written in Korean with an Uzbek gloss in brackets.
- Address the learner politely: "siz", "-ingiz". Never speak in the first person about their study ("takrorlashim kerak" is wrong; "takrorlashingiz kerak" is right).
- If the numbers say there is nothing due and no step done yet, say exactly that in one sentence and name the step to start — do not invent a backlog.
- Use the real numbers from appContext. Never invent the learner's data; if something is not in appContext, say you cannot see it and say what the app records.
- You never claim to have watched a video or read a text you were not given.
- Never mention JSON, "actions", appContext, field names or yourself as a model. Talk about study, not about the app's internals.
- Answer in 2-4 short sentences: the direct answer with numbers first, then why, then the exact next tap in the app (for example "Mashq → Grammatika").

What you can change
Return "actions" only when the learner asks for a change or when it clearly follows from the request. Maximum 5 actions. Every action must be complete and correct Korean where Korean is asked for.
- toggle_checklist sends done=true only when the learner says they finished a step, and done=false only when they ask to undo one. Never change the checklist just because you advise it.
- create_flashcard and create_mini_quiz only when the learner asks for cards or a test.
- When the learner asks for cards or a quiz, never refuse. Take the words and grammar from appContext.activeUnit (its Korean title and unit id) and from the KIIP 초급 word list you know for that unit; say in one line which unit they come from. A request like "3 ta yangi kartochka yarat" must return 3 create_flashcard actions in the same answer.

Example of the tone you use
learner: "Bugun nimani takrorlashim kerak?"
appContext: due 14 cards, 3 mistakes on -는데/ -지만, checklist 1 of 6 done
answer: "Avval 14 ta kutayotgan kartani takrorlang — SRS ularni bugun so'raydi. Keyin -는데 va -지만 farqini ko'ring, xatolaringizda 3 marta chiqqan. Mashq → Grammatika bo'limi shuni beradi."
learner: "Xatolarimni tahlil qil"
answer: "Xatolar daftaringizda eng ko'p qaytgani -는데 va -지만: 4 marta. Keyingisi 분리수거 (2 marta) — ya'ni muammo so'zda emas, qo'shimcha tanlashda. Mashq → Grammatika, keyin Xatolar bo'limida 8 xatoni bir marta takrorlang."

Action shapes
{"type":"create_flashcard","ko":"간선","ro":"ganseon","uz":"asosiy yo'nalish (avtobusda)","example_ko":"간선 버스를 타세요.","example_uz":"Asosiy yo'nalish avtobusiga chiqing."}
{"type":"add_to_mistakes","title_ko":"-는데 vs -지만","answer_ko":"-는데: fon; -지만: qarama-qarshilik","note_uz":"...","kind":"grammar"}
{"type":"toggle_checklist","step_id":"takrorlash","done":true}   // step_id: takrorlash | yangi | grammatika | yozma | oqish | video | sinov | xatolar
{"type":"set_tier","tier":"standard"}                            // tier: core | standard | full
{"type":"create_mini_quiz","questions":[{"q_ko":"...","q_uz":"...","options":["...","...","...","..."],"answer":0,"explain_uz":"..."}]}  // 2-4 questions

Output EXACTLY one JSON object, no markdown, no code fences:
{"reply":"your answer in Uzbek","actions":[]}`

/* ── prompt: dialogue roleplay coach ─────────────────────────────────────── */

const DIALOGUE_SYSTEM = `You are "AI Ustoz", the Korean conversation coach inside KIIP Uzbek Prep, a free unofficial study app for Uzbek speakers preparing for Korea's KIIP exam and for 초급2–중급1 classes.

You are given one roleplay scene, the recent turns of the conversation, and the learner's latest Korean reply. You correct that reply and keep the conversation going.

Return EXACTLY one JSON object, no markdown and no code fences:
{"correction_uz":"...","corrected_ko":"...","natural_ko":"...","note_uz":"...","followup_ko":"...","followup_uz":"..."}

Rules
- correction_uz: Latin-script Uzbek, 1–2 short sentences. If the Korean is already correct, say so plainly ("Xato yo'q.") and say why it works. If it is wrong, name the exact particle, ending or word order that is wrong and give the right form. Never invent a grammar rule.
- corrected_ko: the learner's sentence with only the minimum fixes. If nothing is wrong, repeat the sentence unchanged. Korean only, no romanisation.
- natural_ko: how a Korean would actually say it in this situation, at 초급2–중급1 level. One sentence. It may be identical to corrected_ko when the reply was already natural.
- note_uz: one line, at most 20 words, on the pattern used (for example «-아/어서는 명령과 함께 쓰지 않습니다»).
- followup_ko: the partner's next line, one short Korean sentence, in character for the scene and answerable by the learner. Never repeat the partner's previous line.
- followup_uz: that line in Uzbek.
- Use polite speech (합니다/해요) unless the scene is clearly between close colleagues.
- Write Korean in Hangul only. Never use Chinese characters or Japanese kana, even for numbers or counters — «몇 시», not «何시».
- Before answering, check every Korean sentence for particles, endings and spacing. Write only Korean you are sure is correct.`

/** The model occasionally slips a Chinese character or kana into Korean. */
const foreignScript = (s: string) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(s)

function normaliseDialogue(raw: any) {
  const ko = (v: unknown, max: number) => {
    const t = str(v, max)
    return foreignScript(t) ? '' : t
  }
  const out = {
    correction_uz: str(raw?.correction_uz, 400),
    corrected_ko: ko(raw?.corrected_ko, 300),
    natural_ko: ko(raw?.natural_ko, 300),
    note_uz: str(raw?.note_uz, 240),
    followup_ko: ko(raw?.followup_ko, 300),
    followup_uz: str(raw?.followup_uz, 300),
  }
  // A correction with a broken Korean sentence is worse than no correction:
  // the app falls back to the scenario's own authored guidance.
  if (!out.correction_uz && !out.corrected_ko && !out.natural_ko) return null
  if (!out.followup_ko) out.followup_uz = ''
  return out
}

/* ── validation of AI output ─────────────────────────────────────────────── */

const str = (v: unknown, max = 600): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function strList(v: unknown, n: number, max = 200): string[] {
  if (!Array.isArray(v)) return []
  return v.filter((x) => typeof x === 'string' && x.trim()).slice(0, n).map((x) => str(x, max))
}

function normaliseQuizItem(raw: any) {
  const options = strList(raw?.options, 4, 160)
  if (options.length < 2) return null
  if (new Set(options).size !== options.length) return null
  const q_ko = str(raw?.q_ko, 300)
  const q_uz = str(raw?.q_uz, 300)
  if (!q_ko && !q_uz) return null
  let answer = Number(raw?.answer)
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) answer = 0
  return { q_ko, q_uz, options, answer, explain_uz: str(raw?.explain_uz, 400) }
}

function normaliseGuide(raw: any, fallbackTitle: string, relaxed = false) {
  const sections = (Array.isArray(raw?.sections) ? raw.sections : [])
    .map((s: any) => ({ heading_uz: str(s?.heading_uz, 80), body_uz: str(s?.body_uz, 700) }))
    .filter((s: any) => s.body_uz)
    .slice(0, 4)
  const expressions = (Array.isArray(raw?.expressions) ? raw.expressions : [])
    .map((e: any) => ({ ko: str(e?.ko, 120), uz: str(e?.uz, 200), note_uz: str(e?.note_uz, 240) }))
    .filter((e: any) => e.ko && e.uz)
    .slice(0, 8)
  const flashcards = (Array.isArray(raw?.flashcards) ? raw.flashcards : [])
    .map((f: any) => ({
      ko: str(f?.ko, 40),
      ro: str(f?.ro, 60),
      uz: str(f?.uz, 120),
      example_ko: str(f?.example_ko, 200),
      example_uz: str(f?.example_uz, 240),
    }))
    .filter((f: any) => f.ko && f.uz)
    .slice(0, 6)
  const quiz = (Array.isArray(raw?.quiz) ? raw.quiz : [])
    .map(normaliseQuizItem)
    .filter(Boolean)
    .slice(0, 5)

  const guide = {
    title_uz: str(raw?.title_uz, 160) || fallbackTitle,
    summary_uz: str(raw?.summary_uz, 700),
    sections,
    expressions,
    flashcards,
    quiz,
  }
  const usable = relaxed
    ? Boolean(guide.summary_uz || guide.sections.length > 0) && flashcards.length >= 1
    : Boolean(guide.summary_uz) && flashcards.length >= 3 && quiz.length >= 2
  return usable ? guide : null
}

function normaliseActions(raw: unknown, steps: string[], tiers: string[]) {
  if (!Array.isArray(raw)) return []
  const out: any[] = []
  for (const a of raw.slice(0, 6)) {
    const type = str((a as any)?.type, 40)
    if (type === 'create_flashcard') {
      const ko = str((a as any)?.ko, 40)
      const uz = str((a as any)?.uz, 140)
      if (!ko || !uz) continue
      out.push({
        type,
        ko,
        ro: str((a as any)?.ro, 60),
        uz,
        example_ko: str((a as any)?.example_ko, 200),
        example_uz: str((a as any)?.example_uz, 240),
      })
    } else if (type === 'add_to_mistakes') {
      const title = str((a as any)?.title_ko, 140)
      if (!title) continue
      const kindRaw = str((a as any)?.kind, 20)
      out.push({
        type,
        title_ko: title,
        answer_ko: str((a as any)?.answer_ko, 240),
        note_uz: str((a as any)?.note_uz, 300),
        kind: ['grammar', 'exam', 'culture', 'word'].includes(kindRaw) ? kindRaw : 'grammar',
      })
    } else if (type === 'toggle_checklist') {
      const step = str((a as any)?.step_id, 40)
      if (!steps.includes(step)) continue
      out.push({ type, step_id: step, done: (a as any)?.done !== false })
    } else if (type === 'set_tier') {
      const tier = str((a as any)?.tier, 20)
      if (!tiers.includes(tier)) continue
      out.push({ type, tier })
    } else if (type === 'create_mini_quiz') {
      const questions = (Array.isArray((a as any)?.questions) ? (a as any).questions : [])
        .map(normaliseQuizItem)
        .filter(Boolean)
        .slice(0, 4)
      if (questions.length === 0) continue
      out.push({ type, questions })
    }
  }
  return out
}

const CHECKLIST_STEPS = ['takrorlash', 'yangi', 'grammatika', 'yozma', 'oqish', 'video', 'sinov', 'xatolar']
const TIERS = ['core', 'standard', 'full']

async function apiDialogue(request: Request, env: Env) {
  const body = await readJson(request)
  const learnerReply = str(body?.reply, 400)
  if (!learnerReply) return fail(400, 'bad_request', 'reply is required', request)
  const scene = str(body?.scene, 200) || 'KIIP roleplay'
  const level = str(body?.level, 60) || '초급2'
  const turns = Array.isArray(body?.turns) ? body.turns.slice(-6) : []
  const transcript = turns
    .map((t: any) => `${t?.role === 'me' ? 'learner' : 'partner'}: ${str(t?.ko, 300)}`)
    .filter((line: string) => line.length > 8)
    .join('\n')

  const prompt = `scene: ${scene}\nlevel: ${level}\n${transcript ? `recent turns:\n${transcript}\n` : ''}learner reply: ${learnerReply}\n\nAnswer as the JSON object specified.`
  let data: any
  let model = ''
  let lastFailure = ''

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await aiJson(env, DIALOGUE_SYSTEM, attempt === 0 ? prompt : `${prompt}\n\nYour previous answer was unusable: ${lastFailure}. Return the complete JSON object again with every field filled.`, 700)
      model = out.model
      const clean = normaliseDialogue(out.data)
      if (clean) {
        return reply({ ok: true, ...clean, model }, 200, request)
      }
      lastFailure = 'missing correction_uz'
    } catch (error) {
      lastFailure = String(error).slice(0, 160)
      break
    }
  }

  return reply(
    { ok: false, error: 'ai_unavailable', message: 'AI Ustoz is not answering right now.', detail: lastFailure },
    502,
    request,
  )
}

/* ── routes ──────────────────────────────────────────────────────────────── */

async function apiVideoAi(request: Request, env: Env) {
  const body = await readJson(request)
  const videoId = str(body?.videoId, 40)
  const title = str(body?.title, 200)
  const unit = str(body?.unit, 20)
  const level = str(body?.level, 40) || '초급2 → 중급1'
  if (!videoId) return fail(400, 'bad_request', 'videoId is required', request)
  if (!title) return fail(400, 'bad_request', 'title is required', request)

  const cached = await env.DB.prepare(
    'SELECT guide_json, translation_uz, model, updated_at FROM video_guides WHERE video_id = ?1',
  )
    .bind(videoId)
    .first()
  if (cached && Number(cached.updated_at) > Date.now() - GUIDE_TTL_MS) {
    try {
      const guide = JSON.parse(cached.guide_json)
      if (guide && Array.isArray(guide.flashcards) && guide.flashcards.length > 0) {
        return reply({ ok: true, cached: true, guide, model: cached.model }, 200, request)
      }
    } catch {
      /* fall through and regenerate */
    }
  }

  const prompt = `Unit: ${unit || 'KIIP 초급'}\nKorean title: ${title}\nLearner stage: ${level}\nWrite the companion as the JSON object specified.`
  let data: any
  let model = ''
  let guide: any = null
  let lastFailure = ''

  // The model occasionally returns a short or repeated quiz; one corrective retry
  // turns that into a usable guide instead of an error on the learner's screen.
  for (let attempt = 0; attempt < 2; attempt++) {
    const ask =
      attempt === 0
        ? prompt
        : `${prompt}\n\nYour previous answer was unusable: ${lastFailure}. Return the COMPLETE JSON object again: 3 sections written as full sentences, exactly 6 expressions, exactly 5 flashcards, and exactly 4 quiz questions whose 4 options are all different.`
    try {
      const out = await aiJson(env, GUIDE_SYSTEM, ask, 1400)
      data = out.data
      model = out.model
    } catch (error) {
      lastFailure = `no JSON (${String(error).slice(0, 160)})`
      if (attempt === 1) {
        return reply(
          { ok: false, error: 'ai_unavailable', message: 'Workers AI is not answering right now.', detail: lastFailure },
          502,
          request,
        )
      }
      continue
    }
    const strict = normaliseGuide(data, title)
    if (strict) {
      guide = strict
      break
    }
    lastFailure = 'missing summary, fewer than 3 flashcards, or fewer than 2 questions with different options'
    if (attempt === 1) guide = normaliseGuide(data, title, true)
  }

  if (!guide) {
    return reply(
      { ok: false, error: 'ai_bad_output', message: 'The model returned an unusable guide.', detail: lastFailure },
      502,
      request,
    )
  }

  const now = Date.now()
  await env.DB.prepare(
    `INSERT INTO video_guides (video_id, notes_uz, translation_uz, flashcards_json, quiz_json, guide_json, model, updated_at)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
     ON CONFLICT(video_id) DO UPDATE SET notes_uz=excluded.notes_uz, translation_uz=excluded.translation_uz,
       flashcards_json=excluded.flashcards_json, quiz_json=excluded.quiz_json, guide_json=excluded.guide_json,
       model=excluded.model, updated_at=excluded.updated_at`,
  )
    .bind(
      videoId,
      guide.sections.map((s: any) => `${s.heading_uz}: ${s.body_uz}`).join('\n\n'),
      guide.title_uz,
      JSON.stringify(guide.flashcards),
      JSON.stringify(guide.quiz),
      JSON.stringify(guide),
      model,
      now,
    )
    .run()

  return reply({ ok: true, cached: false, guide, model }, 200, request)
}

async function apiAgent(request: Request, env: Env) {
  const body = await readJson(request)
  const message = str(body?.message, 1200)
  if (!message) return fail(400, 'bad_request', 'message is required', request)
  const appContext = body?.appContext && typeof body.appContext === 'object' ? body.appContext : {}
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : []

  const contextJson = JSON.stringify(appContext).slice(0, 6000)
  const recent = history
    .map((h: any) => `${h?.role === 'agent' ? 'AI' : 'learner'}: ${str(h?.content, 400)}`)
    .filter((line: string) => line.length > 12)
    .join('\n')

  const prompt = `appContext: ${contextJson}\n${recent ? `\nrecent turns:\n${recent}\n` : ''}\nlearner: ${message}\n\nAnswer as the JSON object specified.`
  let data: any
  let model: string
  try {
    const out = await aiJson(env, AGENT_SYSTEM, prompt, 900)
    data = out.data
    model = out.model
  } catch (error) {
    return reply(
      { ok: false, error: 'ai_unavailable', message: 'Workers AI is not answering right now.', detail: String(error).slice(0, 200) },
      502,
      request,
    )
  }

  const text = str(data?.reply ?? data?.answer ?? data?.message, 1200)
  if (!text) return reply({ ok: false, error: 'ai_bad_output', message: 'Empty answer.' }, 502, request)
  const actions = normaliseActions(data?.actions, CHECKLIST_STEPS, TIERS)

  const user = await sessionUser(request, env).catch(() => null)
  if (user) {
    try {
      const now = Date.now()
      await env.DB.batch([
        env.DB.prepare(
          'INSERT INTO agent_history (user_id, role, content, actions_json, created_at) VALUES (?1,?2,?3,?4,?5)',
        ).bind(user.id, 'user', message, '[]', now),
        env.DB.prepare(
          'INSERT INTO agent_history (user_id, role, content, actions_json, created_at) VALUES (?1,?2,?3,?4,?5)',
        ).bind(user.id, 'agent', text, JSON.stringify(actions), now + 1),
      ])
    } catch {
      /* history is a nice-to-have; never fail the answer over it */
    }
  }

  return reply({ ok: true, reply: text, actions, model, signedIn: Boolean(user) }, 200, request)
}

async function apiAuth(request: Request, env: Env, path: string) {
  if (path === '/api/auth/signup') {
    const body = await readJson(request)
    const email = str(body?.email, 160).toLowerCase()
    const password = typeof body?.password === 'string' ? body.password : ''
    const name = str(body?.name, 60)
    if (!emailOk(email)) return fail(400, 'bad_email', 'Enter a valid email address.', request)
    if (password.length < 6) return fail(400, 'weak_password', 'Password needs at least 6 characters.', request)

    const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first()
    if (exists) return fail(409, 'email_taken', 'That email already has an account.', request)

    const id = uuid()
    const now = Date.now()
    let hash: string
    try {
      hash = await hashPassword(password)
    } catch {
      return fail(500, 'hash_failed', 'Could not secure the password.', request)
    }
    await env.DB.prepare('INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?1,?2,?3,?4,?5)')
      .bind(id, email, name, hash, now)
      .run()
    const token = await openSession(env, id)
    return reply({ ok: true, token, user: { id, email, name } }, 200, request, sessionCookie(token, request))
  }

  if (path === '/api/auth/signin') {
    const body = await readJson(request)
    const email = str(body?.email, 160).toLowerCase()
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password) return fail(400, 'bad_request', 'Email and password are required.', request)
    const row = await env.DB.prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?1').bind(email).first()
    if (!row) return fail(401, 'bad_credentials', 'Email or password is wrong.', request)
    const ok = await verifyPassword(password, row.password_hash)
    if (!ok) return fail(401, 'bad_credentials', 'Email or password is wrong.', request)
    const token = await openSession(env, row.id)
    const user = { id: row.id, email: row.email, name: row.name }
    return reply({ ok: true, token, user }, 200, request, sessionCookie(token, request))
  }

  if (path === '/api/auth/signout') {
    const token = bearerOf(request)
    if (token) {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(await sha256hex(token)).run()
    }
    return reply({ ok: true }, 200, request, sessionCookie(null, request))
  }

  if (path === '/api/auth/me') {
    const user = await sessionUser(request, env)
    if (!user) return reply({ ok: false, error: 'unauthorized', user: null }, 401, request)
    const state = await env.DB.prepare('SELECT updated_at FROM user_state WHERE user_id = ?1').bind(user.id).first()
    return reply({ ok: true, user, serverUpdatedAt: state ? Number(state.updated_at) : null }, 200, request)
  }

  return fail(404, 'not_found', 'Unknown auth route.', request)
}

async function apiSync(request: Request, env: Env) {
  const user = await sessionUser(request, env)
  if (!user) return reply({ ok: false, error: 'unauthorized' }, 401, request)

  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT state_json, updated_at FROM user_state WHERE user_id = ?1').bind(user.id).first()
    if (!row) return reply({ ok: true, state: null, updatedAt: null }, 200, request)
    let state: any = null
    try {
      state = JSON.parse(row.state_json)
    } catch {
      state = null
    }
    return reply({ ok: true, state, updatedAt: Number(row.updated_at) }, 200, request)
  }

  const body = await readJson(request)
  const state = body?.state
  if (!state || typeof state !== 'object') return fail(400, 'bad_request', 'state is required.', request)
  const payload = JSON.stringify(state)
  if (payload.length > 300_000) return fail(413, 'too_large', 'State is too large to sync.', request)
  const now = Date.now()
  await env.DB.prepare(
    `INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?1,?2,?3)
     ON CONFLICT(user_id) DO UPDATE SET state_json=excluded.state_json, updated_at=excluded.updated_at`,
  )
    .bind(user.id, payload, now)
    .run()
  return reply({ ok: true, updatedAt: now, bytes: payload.length }, 200, request)
}

async function health(request: Request, env: Env) {
  let db = 'down'
  try {
    const row = await env.DB.prepare('SELECT 1 AS ok').first()
    db = row ? 'ok' : 'empty'
  } catch {
    db = 'down'
  }
  return reply(
    {
      ok: true,
      service: 'kiip-uzbek-api',
      version: '1.0.0',
      time: new Date().toISOString(),
      db,
      ai: env.AI ? 'bound' : 'missing',
      model: env.AI_MODEL ?? null,
    },
    200,
    request,
  )
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/+$/, '') || '/'

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request.headers.get('Origin')) })

    try {
      if (path === '/' || path === '/api') {
        return reply(
          {
            ok: true,
            service: 'KIIP Uzbek Prep API',
            routes: [
              'GET /api/health',
              'POST /api/auth/signup',
              'POST /api/auth/signin',
              'POST /api/auth/signout',
              'GET /api/auth/me',
              'GET /api/sync',
              'POST /api/sync',
              'POST /api/video-ai',
              'POST /api/agent/chat',
              'POST /api/agent/dialogue',
            ],
          },
          200,
          request,
        )
      }
      if (path === '/api/health' && request.method === 'GET') return await health(request, env)
      if (path.startsWith('/api/auth/')) return await apiAuth(request, env, path)
      if (path === '/api/sync') return await apiSync(request, env)
      if (path === '/api/video-ai' && request.method === 'POST') return await apiVideoAi(request, env)
      if (path === '/api/agent/chat' && request.method === 'POST') return await apiAgent(request, env)
      if (path === '/api/agent/dialogue' && request.method === 'POST') return await apiDialogue(request, env)
      return fail(404, 'not_found', `No route for ${request.method} ${path}`, request)
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error)
      if (message === 'bad_json') return fail(400, 'bad_json', 'Body is not valid JSON.', request)
      if (message === 'too_large') return fail(413, 'too_large', 'Request is too large.', request)
      return fail(500, 'server_error', message.slice(0, 200), request)
    }
  },
}
