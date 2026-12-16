/**
 * KIIP Uzbek Prep — Cloudflare Worker API (v5)
 *
 *   1. accounts and sessions: email+password, Google OAuth, 6-digit email code, HMAC session ids
 *   2. cross-device state sync in D1 (user_state) and the placement result (placements)
 *   3. GET /api/tts — real Korean MP3 audio, edge-cached, for every word and sentence
 *   4. the AI Ustoz engine: Gemini 2.5 Flash (images + PDFs) → OpenRouter → Workers AI
 *   5. the BYOK key vault: AES-256-GCM, tested against the provider before it is stored
 *
 * Bindings: DB (D1), AI (Workers AI). Secrets: SESSION_SECRET, KEY_ENCRYPTION_KEY, GEMINI_API_KEY,
 * GOOGLE_CLIENT_ID/SECRET, BREVO_API_KEY/MAIL_FROM — every one of them optional, and the app degrades
 * with a clear answer when one is missing (see GET /api/health and GET /api/auth/config).
 */
import { type Env, normaliseEmail, str } from './lib'
import {
  OAUTH_STATE_COOKIE,
  baseUrlOf,
  buildAuthUrl,
  clientIp,
  endSession,
  exchangeCode,
  googleConfigured,
  issueEmailCode,
  openSession,
  placementOf,
  sessionCookie,
  sessionUser,
  signInWithPassword,
  signUpWithPassword,
  upsertUser,
  verifyEmailCode,
} from './auth'
import { loginCodeEmail, mailConfigured, mailProvider, sendMail } from './mail'
import { parseTts, synthesize } from './tts'
import {
  AGENT_SYSTEM,
  availableEngines,
  chatJson,
  CHECKLIST_STEPS,
  DIALOGUE_SYSTEM,
  ENGINES,
  GUIDE_SYSTEM,
  normaliseActions,
  normaliseDialogue,
  normaliseGuide,
  parseAttachments,
  type Engine,
} from './ai'
import { deleteKey, keyLast4, listKeys, openKey, saveKey, testKey, vaultConfigured } from './vault'
import { parseDocuments, upstageConfigured } from './upstage'

const SESSION_DAYS = 30
const GUIDE_TTL_MS = 45 * 24 * 60 * 60 * 1000
const MAX_BODY = 400_000
const APP_ORIGINS = [/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.pages\.dev$/i, /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i]

interface Ctx {
  waitUntil(promise: Promise<unknown>): void
}

/* ── responses & CORS ────────────────────────────────────────────────────── */

function cors(origin: string | null): Record<string, string> {
  const allow = !!origin && APP_ORIGINS.some((re) => re.test(origin))
  const h: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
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

/** The learner's own keys, so a BYOK user gets their own quota. */
async function byokOf(env: Env, userId: string | null) {
  if (!userId) return {}
  return {
    gemini: await openKey(env, userId, 'gemini'),
    upstage: await openKey(env, userId, 'upstage'),
    openrouter: await openKey(env, userId, 'openrouter'),
  }
}

const engineOf = (raw: unknown): Engine => {
  const v = str(raw, 20)
  return (ENGINES as string[]).includes(v) ? (v as Engine) : 'auto'
}

/* ── auth routes ─────────────────────────────────────────────────────────── */

async function apiAuth(request: Request, env: Env, path: string): Promise<Response> {
  /* Sign up / sign in with a password — always available, needs no provider. */
  if (path === '/api/auth/signup') {
    const body = await readJson(request)
    const email = normaliseEmail(body?.email) ?? ''
    const password = typeof body?.password === 'string' ? body.password : ''
    const name = str(body?.name, 40)
    if (!email) return fail(400, 'bad_email', 'Enter a valid email address.', request)
    if (password.length < 6) return fail(400, 'weak_password', 'Password needs at least 6 characters.', request)
    const res = await signUpWithPassword(env, email, password, name)
    if (!res.ok) return fail(409, 'email_taken', 'That email already has an account.', request)
    const token = await openSession(env, res.user.id)
    return reply({ ok: true, token, user: res.user, placement: null }, 200, request, sessionCookie(token, request))
  }

  if (path === '/api/auth/signin') {
    const body = await readJson(request)
    const email = normaliseEmail(body?.email) ?? ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password) return fail(400, 'bad_request', 'Email and password are required.', request)
    const user = await signInWithPassword(env, email, password)
    if (!user) return fail(401, 'bad_credentials', 'Email or password is wrong.', request)
    const token = await openSession(env, user.id)
    return reply({ ok: true, token, user, placement: await placementOf(env, user.id) }, 200, request, sessionCookie(token, request))
  }

  if (path === '/api/auth/signout') {
    await endSession(request, env)
    return reply({ ok: true }, 200, request, sessionCookie(null, request))
  }

  if (path === '/api/auth/me') {
    const user = await sessionUser(request, env)
    if (!user) return reply({ ok: false, error: 'unauthorized', user: null }, 401, request)
    const state = await env.DB.prepare('SELECT updated_at FROM user_state WHERE user_id = ?1').bind(user.id).first()
    return reply(
      {
        ok: true,
        user: { id: user.id, email: user.email, name: user.name },
        serverUpdatedAt: state ? Number(state.updated_at) : null,
        placement: await placementOf(env, user.id),
        engines: availableEngines(env, await byokOf(env, user.id)),
      },
      200,
      request,
    )
  }

  /* What the login screen may offer, in this deployment, right now. */
  if (path === '/api/auth/config') {
    return reply(
      {
        ok: true,
        password: true,
        google: googleConfigured(env),
        emailCode: mailConfigured(env),
        mailProvider: mailProvider(env),
      },
      200,
      request,
    )
  }

  /* ── Google OAuth (ClassPilot code flow) ── */
  if (path === '/api/auth/google') {
    if (!googleConfigured(env)) {
      return fail(503, 'google_oauth_not_configured', 'Google sign-in is not configured on this server.', request)
    }
    const state = crypto.randomUUID().replace(/-/g, '')
    const secure = new URL(request.url).protocol === 'https:' ? ' Secure' : ''
    return new Response(null, {
      status: 302,
      headers: {
        Location: buildAuthUrl(env.GOOGLE_CLIENT_ID!, baseUrlOf(env, request.url), state),
        'Set-Cookie': `${OAUTH_STATE_COOKIE}=${state}; Path=/api/auth; Max-Age=600; HttpOnly; SameSite=Lax;${secure}`,
        ...cors(request.headers.get('Origin')),
      },
    })
  }

  if (path === '/api/auth/google/callback' || path === '/api/auth/callback/google') {
    if (!googleConfigured(env)) return fail(503, 'google_oauth_not_configured', 'Google sign-in is not configured on this server.', request)
    const url = new URL(request.url)
    const appBase = env.APP_BASE_URL || request.headers.get('Origin') || 'https://kiip-uzbek-prep.pages.dev'
    const back = (reason?: string) => {
      const to = new URL('/' + (reason ? `?auth=${encodeURIComponent(reason)}` : '?auth=ok'), appBase)
      return new Response(null, { status: 302, headers: { Location: to.toString() } })
    }
    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state')
    const cookie = (request.headers.get('Cookie') || '')
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${OAUTH_STATE_COOKIE}=`))
    const savedState = cookie ? cookie.slice(OAUTH_STATE_COOKIE.length + 1) : ''
    if (url.searchParams.get('error')) return back('denied')
    if (!code || !state || !savedState || state !== savedState) return back('state')
    try {
      const id = await exchangeCode({ code, clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, baseUrl: baseUrlOf(env, request.url) })
      const { user } = await upsertUser(env, id.email, id.name)
      const token = await openSession(env, user.id)
      // The token goes back in the query string as well: the app stores it in localStorage and the
      // cookie is only a convenience on the API origin.
      const to = new URL(`/?auth=ok&token=${encodeURIComponent(token)}`, appBase)
      return new Response(null, {
        status: 302,
        headers: {
          Location: to.toString(),
          'Set-Cookie': `${OAUTH_STATE_COOKIE}=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Lax`,
        },
      })
    } catch {
      return back('exchange')
    }
  }

  /* ── 6-digit email code ── */
  if (path === '/api/auth/email/start') {
    const body = await readJson(request)
    const email = normaliseEmail(body?.email)
    if (!email) return fail(400, 'bad_email', 'Enter a valid email address.', request)
    if (!mailConfigured(env)) {
      return fail(
        503,
        'mail_not_configured',
        'Email codes are not configured on this server yet. Sign in with your password instead.',
        request,
      )
    }
    const issued = await issueEmailCode(env, { email, ip: clientIp(request), browser: str(body?.browser, 80) })
    if (!issued.ok) {
      return reply({ ok: false, error: 'rate_limited', retryAfterMs: issued.retryAfterMs }, 429, request)
    }
    const mail = await sendMail(env, { to: email, ...loginCodeEmail(issued.code) })
    if (!mail.ok) return fail(500, mail.reason, 'The code could not be sent. Try the password form.', request)
    return reply({ ok: true, via: mail.via, ttlMinutes: 10 }, 200, request)
  }

  if (path === '/api/auth/email/verify') {
    const body = await readJson(request)
    const email = normaliseEmail(body?.email)
    const code = str(body?.code, 8)
    if (!email || !/^\d{6}$/.test(code)) return fail(400, 'invalid_code', 'Enter the 6-digit code.', request)
    const outcome = await verifyEmailCode(env, { email, code, browser: str(body?.browser, 80) })
    if (outcome === 'wrong_browser') {
      return fail(401, 'wrong_browser', 'This code was requested from another browser.', request)
    }
    if (outcome !== 'ok') {
      return fail(401, outcome === 'expired' ? 'code_expired' : 'invalid_code', 'That code is wrong or has expired.', request)
    }
    const { user } = await upsertUser(env, email, str(body?.name, 40))
    const token = await openSession(env, user.id)
    return reply({ ok: true, token, user, placement: await placementOf(env, user.id) }, 200, request, sessionCookie(token, request))
  }

  return fail(404, 'not_found', 'Unknown auth route.', request)
}

/* ── placement ───────────────────────────────────────────────────────────── */

async function apiPlacement(request: Request, env: Env): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return reply({ ok: false, error: 'unauthorized' }, 401, request)
  if (request.method === 'GET') return reply({ ok: true, placement: await placementOf(env, user.id) }, 200, request)

  const body = await readJson(request)
  const score = Math.max(0, Math.min(5, Math.round(Number(body?.score) || 0)))
  const stage = Math.max(0, Math.min(5, Math.round(Number(body?.stage ?? score) || 0)))
  const tier = ['core', 'standard', 'full'].includes(String(body?.tier)) ? String(body.tier) : 'core'
  const answers = Array.isArray(body?.answers) ? body.answers.slice(0, 5).map((a: unknown) => (a === true ? 1 : 0)) : []
  const now = Date.now()
  await env.DB.prepare(
    `INSERT INTO placements (user_id, stage, score, tier, answers_json, updated_at) VALUES (?1,?2,?3,?4,?5,?6)
     ON CONFLICT(user_id) DO UPDATE SET stage=excluded.stage, score=excluded.score, tier=excluded.tier,
       answers_json=excluded.answers_json, updated_at=excluded.updated_at`,
  )
    .bind(user.id, stage, score, tier, JSON.stringify(answers), now)
    .run()
  return reply({ ok: true, placement: { stage, score, tier, updatedAt: now } }, 200, request)
}

/* ── BYOK keys ───────────────────────────────────────────────────────────── */

async function apiVault(request: Request, env: Env, path: string): Promise<Response> {
  const user = await sessionUser(request, env)
  if (!user) return reply({ ok: false, error: 'unauthorized' }, 401, request)
  if (!vaultConfigured(env)) {
    return fail(503, 'key_encryption_not_configured', 'The key vault is not configured on this server.', request)
  }

  if (path === '/api/vault/keys' && request.method === 'GET') {
    return reply({ ok: true, keys: await listKeys(env, user.id) }, 200, request)
  }

  if (path === '/api/vault/key' && request.method === 'POST') {
    const body = await readJson(request)
    const provider = str(body?.provider, 20)
    const key = typeof body?.key === 'string' ? body.key.trim() : ''
    if (!['gemini', 'upstage', 'openrouter'].includes(provider)) return fail(400, 'bad_provider', 'Unknown provider.', request)
    if (key.length < 12 || key.length > 300) return fail(400, 'bad_key', 'That does not look like an API key.', request)
    const tested = await testKey(provider, key)
    if (!tested.ok) {
      return reply({ ok: false, error: tested.code, message: 'The provider refused this key.' }, 400, request)
    }
    await saveKey(env, user.id, provider, key)
    return reply({ ok: true, provider, last4: keyLast4(key), models: tested.models.slice(0, 8) }, 200, request)
  }

  if (path === '/api/vault/key' && request.method === 'DELETE') {
    const body = await readJson(request)
    const provider = str(body?.provider, 20)
    if (!['gemini', 'upstage', 'openrouter'].includes(provider)) return fail(400, 'bad_provider', 'Unknown provider.', request)
    await deleteKey(env, user.id, provider)
    return reply({ ok: true }, 200, request)
  }

  return fail(404, 'not_found', 'Unknown vault route.', request)
}

/* ── sync ────────────────────────────────────────────────────────────────── */

async function apiSync(request: Request, env: Env): Promise<Response> {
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

/* ── video companion ─────────────────────────────────────────────────────── */

async function apiVideoAi(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request)
  const videoId = str(body?.videoId, 40)
  const title = str(body?.title, 200)
  const unit = str(body?.unit, 20)
  const level = str(body?.level, 40) || '초급2 → 중급1'
  if (!videoId) return fail(400, 'bad_request', 'videoId is required', request)
  if (!title) return fail(400, 'bad_request', 'title is required', request)

  const cached = await env.DB.prepare('SELECT guide_json, model, updated_at FROM video_guides WHERE video_id = ?1')
    .bind(videoId)
    .first()
  if (cached && Number(cached.updated_at) > Date.now() - GUIDE_TTL_MS) {
    try {
      const guide = JSON.parse(cached.guide_json)
      if (guide && Array.isArray(guide.flashcards) && guide.flashcards.length > 0) {
        return reply({ ok: true, cached: true, guide, model: cached.model, engine: 'cache' }, 200, request)
      }
    } catch {
      /* regenerate below */
    }
  }

  const user = await sessionUser(request, env).catch(() => null)
  const prompt = `Unit: ${unit || 'KIIP 초급'}\nKorean title: ${title}\nLearner stage: ${level}\nWrite the companion as the JSON object specified.`
  let guide: any = null
  let lastFailure = ''
  let provider = ''
  let model = ''

  for (let attempt = 0; attempt < 2; attempt++) {
    const ask =
      attempt === 0
        ? prompt
        : `${prompt}\n\nYour previous answer was unusable: ${lastFailure}. Return the COMPLETE JSON object again: 3 sections written as full sentences, exactly 6 expressions, exactly 5 flashcards, and exactly 4 quiz questions whose 4 options are all different.`
    try {
      const out = await chatJson(env, {
        system: GUIDE_SYSTEM,
        prompt: ask,
        maxTokens: 3000,
        engine: engineOf(body?.engine),
        byok: await byokOf(env, user?.id ?? null),
      })
      provider = out.provider
      model = out.model
      const strict = normaliseGuide(out.data, title)
      if (strict) {
        guide = strict
        break
      }
      lastFailure = 'missing summary, fewer than 3 flashcards, or fewer than 2 questions with different options'
      // Last try: accept a thinner guide rather than show the learner an error.
      if (attempt === 1) {
        guide = normaliseGuide(out.data, title, true)
        if (guide) break
      }
    } catch (error) {
      lastFailure = `no JSON (${String(error).slice(0, 160)})`
      if (attempt === 1) break
    }
  }

  if (!guide) {
    return reply({ ok: false, error: 'ai_bad_output', message: 'The model returned an unusable guide.', detail: lastFailure }, 502, request)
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

  return reply({ ok: true, cached: false, guide, model, engine: provider }, 200, request)
}

/* ── the connected agent ─────────────────────────────────────────────────── */

async function apiAgent(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request)
  const message = str(body?.message, 1200)
  const parsed = parseAttachments(body?.attachments)
  if (!parsed.ok) {
    const messages: Record<string, string> = {
      too_many_files: 'At most 4 files at a time.',
      file_too_large: 'Each file must be 4 MB or smaller.',
      unsupported_type: 'Only PNG/JPG/WebP images, PDF, TXT and MD files are supported.',
      invalid_file: 'That file could not be read.',
    }
    return fail(400, parsed.error, messages[parsed.error] ?? 'That file could not be read.', request)
  }
  const attachments = parsed.value
  if (!message && attachments.names.length === 0) return fail(400, 'bad_request', 'message is required', request)

  const appContext = body?.appContext && typeof body.appContext === 'object' ? body.appContext : {}
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : []
  const user = await sessionUser(request, env).catch(() => null)
  const byok = await byokOf(env, user?.id ?? null)
  const engine = engineOf(body?.engine)

  /*
   * A Korean workbook page or a test sheet is usually a scan: Upstage Document Parse turns it into clean
   * text (tables included) before any model answers. PDFs always go through it when a key exists; photos
   * only when the answering engine cannot see images, so the Gemini vision path stays fast.
   */
  let parsedNote = ''
  if (upstageConfigured(env, byok.upstage) && (attachments.media.length > 0 || attachments.names.length > 0)) {
    const wanted = attachments.media.filter((m) => m.mime === 'application/pdf' || engine !== 'gemini' || engine === 'auto')
    const key = byok.upstage || env.UPSTAGE_API_KEY!
    const parsed = await parseDocuments(key, wanted)
    if (parsed.length > 0) {
      for (const doc of parsed) attachments.texts.push(`Attached file (${doc.name}) — text read by Upstage Document Parse:\n${doc.text}`)
      parsedNote = `document-parse: ${parsed.length}/${wanted.length}`
    }
  }

  const contextJson = JSON.stringify(appContext).slice(0, 6000)
  const recent = history
    .map((h: any) => `${h?.role === 'agent' ? 'AI' : 'learner'}: ${str(h?.content, 400)}`)
    .filter((line: string) => line.length > 12)
    .join('\n')
  const attachedLine = attachments.names.length
    ? `\nattached: ${attachments.names.map((n, i) => `${n} (${attachments.media[i]?.mime ?? 'text'})`).join(', ')}\n`
    : ''

  const prompt = `appContext: ${contextJson}${attachedLine}${recent ? `\nrecent turns:\n${recent}\n` : ''}\nlearner: ${message || '(sent files only)'}\n\nAnswer as the JSON object specified.`


  let out: Awaited<ReturnType<typeof chatJson>>
  try {
    out = await chatJson(env, {
      system: AGENT_SYSTEM,
      prompt,
      attachments,
      maxTokens: 1200,
      engine,
      byok,
    })
  } catch (error) {
    return reply(
      { ok: false, error: 'ai_unavailable', message: 'AI Ustoz is not answering right now.', detail: String(error).slice(0, 200) },
      502,
      request,
    )
  }

  const text = str(out.data?.reply ?? out.data?.answer ?? out.data?.message, 1400)
  if (!text) return reply({ ok: false, error: 'ai_bad_output', message: 'Empty answer.' }, 502, request)
  const actions = normaliseActions(out.data?.actions)

  if (user) {
    try {
      const now = Date.now()
      await env.DB.batch([
        env.DB.prepare('INSERT INTO agent_history (user_id, role, content, actions_json, created_at) VALUES (?1,?2,?3,?4,?5)').bind(
          user.id,
          'user',
          message || `📎 ${attachments.names.join(', ')}`,
          '[]',
          now,
        ),
        env.DB.prepare('INSERT INTO agent_history (user_id, role, content, actions_json, created_at) VALUES (?1,?2,?3,?4,?5)').bind(
          user.id,
          'agent',
          text,
          JSON.stringify(actions),
          now + 1,
        ),
      ])
    } catch {
      /* history is a nice-to-have; never fail the answer over it */
    }
  }

  return reply(
    {
      ok: true,
      reply: text,
      actions,
      model: out.model,
      engine: out.provider,
      vision: attachments.media.length > 0 && out.provider === 'gemini',
      documentParse: parsedNote || null,
      signedIn: Boolean(user),
    },
    200,
    request,
  )
}

/* ── dialogue coach ──────────────────────────────────────────────────────── */

async function apiDialogue(request: Request, env: Env): Promise<Response> {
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

  const user = await sessionUser(request, env).catch(() => null)
  const prompt = `scene: ${scene}\nlevel: ${level}\n${transcript ? `recent turns:\n${transcript}\n` : ''}learner reply: ${learnerReply}\n\nAnswer as the JSON object specified.`
  let lastFailure = ''

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await chatJson(env, {
        system: DIALOGUE_SYSTEM,
        prompt: attempt === 0 ? prompt : `${prompt}\n\nYour previous answer was unusable: ${lastFailure}. Return the complete JSON object again with every field filled.`,
        maxTokens: 1000,
        engine: engineOf(body?.engine),
        byok: await byokOf(env, user?.id ?? null),
      })
      const clean = normaliseDialogue(out.data)
      if (clean) return reply({ ok: true, ...clean, model: out.model, engine: out.provider }, 200, request)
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

/* ── health ──────────────────────────────────────────────────────────────── */

async function health(request: Request, env: Env): Promise<Response> {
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
      version: '5.0.0',
      time: new Date().toISOString(),
      db,
      ai: env.AI ? 'bound' : 'missing',
      model: env.AI_MODEL ?? null,
      gemini: env.GEMINI_API_KEY ? 'configured' : 'missing',
      upstage: env.UPSTAGE_API_KEY ? 'configured' : 'missing',
      documentParse: env.UPSTAGE_API_KEY ? 'upstage' : 'missing',
      gmail: 'n/a',
      googleSignIn: googleConfigured(env) ? 'configured' : 'missing',
      mail: mailConfigured(env) ? `configured (${mailProvider(env)})` : 'missing',
      sessionSecret: env.SESSION_SECRET ? 'configured' : 'missing',
      keyVault: vaultConfigured(env) ? 'configured' : 'missing',
      tts: 'google-translate-proxy',
    },
    200,
    request,
  )
}

/* ── router ──────────────────────────────────────────────────────────────── */

const ROUTES = [
  'GET /api/health',
  'GET /api/auth/config',
  'POST /api/auth/signup',
  'POST /api/auth/signin',
  'POST /api/auth/signout',
  'GET /api/auth/me',
  'GET /api/auth/google',
  'GET /api/auth/google/callback',
  'POST /api/auth/email/start',
  'POST /api/auth/email/verify',
  'GET /api/placement',
  'POST /api/placement',
  'GET /api/vault/keys',
  'POST /api/vault/key',
  'DELETE /api/vault/key',
  'GET /api/tts?text=안녕&lang=ko',
  'GET /api/sync',
  'POST /api/sync',
  'POST /api/video-ai',
  'POST /api/agent/chat',
  'POST /api/agent/dialogue',
]

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/+$/, '') || '/'

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request.headers.get('Origin')) })

    try {
      if (path === '/' || path === '/api') {
        return reply({ ok: true, service: 'KIIP Uzbek Prep API', version: '5.0.0', routes: ROUTES }, 200, request)
      }
      if (path === '/api/health' && request.method === 'GET') return await health(request, env)
      if (path === '/api/tts' && request.method === 'GET') {
        const parsed = parseTts(url)
        if (!parsed.ok) return reply({ ok: false, error: parsed.code, message: parsed.message }, 400, request)
        const cache = typeof caches !== 'undefined' ? (caches as any).default : undefined
        const audio = await synthesize(parsed.req, cache)
        for (const [k, v] of Object.entries(cors(request.headers.get('Origin')))) audio.headers.set(k, v)
        return audio
      }
      if (path.startsWith('/api/auth/')) return await apiAuth(request, env, path)
      if (path === '/api/placement') return await apiPlacement(request, env)
      if (path.startsWith('/api/vault/')) return await apiVault(request, env, path)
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

export { SESSION_DAYS, CHECKLIST_STEPS }
