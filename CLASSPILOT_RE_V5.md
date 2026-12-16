# ClassPilot → KIIP Uzbek Prep v5 — what was read, and how each pattern is reused

This is the reverse-engineering record for the v5 upgrade. The source is **`work/classpilot-re`**,
Akhliyor's own ClassPilot project (his repository, used here with his explicit approval). Nothing is
copied file-for-file: every pattern below is re-expressed in this app's own code, its own Uzbek copy,
its own D1 schema and its own Worker. Where ClassPilot depends on a package or a service this app does
not need, the note says what was dropped and why.

The output of the reading is the v5 Worker (`worker/src/*`) and the new UI (`src/screens/Auth.tsx`,
`src/screens/Onboarding.tsx`, `src/screens/Settings.tsx`, `src/lib/audio.ts`, `src/lib/shuffle.ts`,
`src/components/CodeBoxes.tsx`, `src/lib/theme.ts`).

---

## 1. Authentication

### 1.1 `worker/auth/session.ts` — sessions as HMAC ids, never the raw token

ClassPilot's rule, in its own words: *"Session ids stored in D1 are HMAC(secret, token), so a DB leak
cannot be replayed as a cookie."*

```ts
export async function sessionIdFor(secret, token) {
  const key = await crypto.subtle.importKey("raw", enc(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc(token));
  return hex(sig);
}
export async function createSession(db, secret, professorId, now = Date.now()) {
  const token = randomToken();                       // 32 random bytes, base64url
  const id = await sessionIdFor(secret, token);
  await db.prepare("INSERT INTO sessions (id, professor_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(id, professorId, now + SESSION_TTL_MS, now).run();
  await db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now).run();   // opportunistic GC
  return { token, expiresAt: now + SESSION_TTL_MS };
}
```

Other details worth keeping:

- `randomToken(bytes = 32)` — `crypto.getRandomValues` → base64url (`+`→`-`, `/`→`_`, no padding).
- Cookies: `serializeCookie()` sets `Path`, `Max-Age`, `HttpOnly`, `SameSite=Lax`, and `Secure` on
  anything that is not plain-http localhost (`isSecureRequest`).
- `parseCookies(header)` is a 10-line splitter; no cookie library.
- Profile reads always go through a display-name sanitiser (`sanitizeDisplayName(name, email)`) so a
  Google display name can never contain control characters, and an empty name never falls back to the
  email local part.
- Preferences are stored with a `*_set_at` timestamp per field (`locale_set_at`, `theme_set_at`), so
  "never chose" is distinguishable from "chose the default" — the client's own choice then wins on the
  device, and the account's choice only fills in when the device has none.

**In v5** (`worker/src/auth.ts`): the same HMAC idea, with one addition for continuity —
`SESSION_SECRET` is a Worker secret; if it is missing, the id falls back to SHA-256 of the token (the
v4 scheme), and lookup tries HMAC first, then SHA-256, so accounts signed in under v4 keep working.
Session rows keep the `sessions` table and 30-day TTL; expired rows are deleted on every sign-in.

### 1.2 `worker/auth/google.ts` — OAuth code flow without an SDK

```ts
export const GOOGLE_AUTH_URL  = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_SCOPES = ["openid", "email", "profile"];

buildAuthUrl(clientId, baseUrl, state)  // client_id, redirect_uri, response_type=code, scope, state, prompt=select_account
exchangeCode({ code, clientId, clientSecret, baseUrl }) // POST form-encoded, grant_type=authorization_code
decodeIdToken(idToken, clientId)        // base64url payload; checks aud, iss, exp, sub, email, email_verified
```

Two decisions that matter more than the code:

1. **The `id_token` is not signature-verified**, and the comment explains why: it came straight from
   Google's token endpoint over TLS in the same request. Claims (`aud`, `iss`, `exp`) are still checked.
2. **An unverified Google email is refused** (`email_verified !== true` → throw), so a Google account
   can never be auto-linked to an existing email-code account by address.

**In v5** (`worker/src/auth.ts`): same three functions, adapted to this app's `users` table. The
`state` is a random 24-byte token kept in an HttpOnly `kiip_oauth_state` cookie for 10 minutes and
compared on the callback. `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are not set on this Worker yet,
so `GET /api/auth/google` answers `503 {error:"google_oauth_not_configured"}` and `GET
/api/auth/config` tells the login screen to grey the button out — it never crashes the app.

### 1.3 `worker/auth/email.ts` — 6-digit code, and the rate limits that make it safe

The file is 243 lines and most of it is abuse control. Reusable rules:

| Rule | Why |
|---|---|
| `CODE_TTL_MS = 10 * 60_000` | code dies after ten minutes |
| `generateCode()` rejection-samples `crypto.getRandomValues` against `0x1_0000_0000 % 1_000_000` | no modulo bias in a 6-digit code |
| `hashCode(secret, email, code) = SHA-256("${secret}:email-login:${email}:${code}")` | the DB never holds a usable code |
| `codesEqual()` — length-independent compare, loop over the longer string | constant-time-ish compare |
| codes are **browser-bound**: only SHA-256 of an HttpOnly nonce in the requesting browser can verify them | a stranger cannot burn the attempts of the code in your inbox |
| start limits: 1/min + 5/h per email+IP, 20/h per email, 20/h per IP, 60/h global | mailbombing and quota exhaustion |
| verify limits: 30 wrong codes/h per IP | guessing |
| `UPDATE ... SET attempts = attempts + 1 WHERE attempts < ?` before comparing | attempts are reserved atomically, parallel guesses cannot exceed the cap |
| `UPDATE ... SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL` — `meta.changes !== 1` loses | single use |
| several live codes are checked (`LIVE_CODES_CHECKED = 3`) | a later "resend" never voids the code already in the inbox |

**In v5** (`worker/src/auth.ts`, table `email_codes`): the same code generation, hashing, 10-minute
TTL, 5-attempt cap, single-use consumption and a per-email+IP 60-second resend gap plus hourly caps,
in about 90 lines. Browser binding is kept in the simple form: the code row stores the SHA-256 of a
`kiip_login_browser` cookie and verification compares it.

### 1.4 `worker/mail/brevo.ts`, `send.ts`, `template.ts` — one mail path, honest failure

- `sendViaBrevo` posts to `https://api.brevo.com/v3/smtp/email` with `api-key`, `sender {name, email:
  MAIL_FROM}`, `htmlContent` **and** `textContent`. On failure it throws `mail_send_failed` and never
  surfaces the provider body (*"it can echo recipient data"*).
- `sendMail()` tries Gmail SMTP (`GMAIL_APP_PASSWORD`) → Brevo → dev log, and throws
  `mail_not_configured` when nothing is set. The caller turns that into a 500 with a code the UI can
  explain.
- `loginCodeEmail(code)` returns `{subject, html, text}`: a table-based HTML mail (no external CSS),
  the code as 34px letter-spaced monospace on a tinted panel, both languages side by side, plus a
  plain-text alternative with identical content.

**In v5** (`worker/src/mail.ts`): Brevo first, Resend (`RESEND_API_KEY`) second, and — the important
part for this Worker — **no silent success**. Neither key is set on `kiip-uzbek-api` today, so
`POST /api/auth/email/start` answers `503 {error:"mail_not_configured"}` and the login screen says so
in Uzbek and points at the password form. Nobody is locked out, and the app never pretends an email
was sent. The template is rewritten for this app (Korean + Uzbek, 「가」 mark, no ClassPilot branding).

### 1.5 `src/pages/Login.tsx` + `src/components/CodeBoxes.tsx` — the gate

`Login.tsx` (528 lines) is a two-panel page: brand hero on the left at `lg`, the form card on the
right; on a phone the hero collapses above the form. Three methods live in one card and the code step
replaces the email step in place (no route change). `dev-status` is fetched first, so a Google button
is only rendered as enabled when `googleConfigured` is true.

`CodeBoxes.tsx` is the reusable part:

```tsx
const CODE_LENGTH = 6;
// six <input maxLength=1 inputMode="numeric"> with refs
handleChange(index, raw)  // keeps digits only, writes from index, focuses the next box
handleKeyDown             // Backspace clears this box or the previous one; ←/→ move
handlePaste(index, e)     // a 6-digit paste fills every box at once
commit(next)              // onChange(next); onComplete(join) once every box has a digit
autoComplete={index === 0 ? "one-time-code" : "off"}   // iOS offers the SMS/mail code
```

**In v5** (`src/components/CodeBoxes.tsx`, `src/screens/Auth.tsx`): the box component is ported with
this app's tokens (`card`, `hairline`, `ink`, `accent`) and Uzbek labels ("Kod 3"), and the login
screen is a single-column sheet that works at 390px: Google, then *Kod bilan kirish*, then *Parol
bilan*, with the code step taking over the card. `GET /api/auth/config` is fetched on mount; the
Google row renders "Hozircha sozlanmagan" when the Worker has no OAuth client, and the code row
renders "Email yuborish sozlanmagan — parol bilan kiring" when the Worker has no mail key.

---

## 2. The BYOK key vault and provider routing

### 2.1 `worker/vault/crypto.ts` — AES-256-GCM, AAD-bound rows, versioned key ring

```ts
const IV_BYTES = 12;
parseMasterKey(raw)   // 64 hex chars, or base64/base64url decoding to exactly 32 bytes
encryptSecret(masterKey, plaintext, ownerId, purpose):
  iv = random 12 bytes
  ct = AES-GCM.encrypt({ iv, additionalData: `${purpose}:${ownerId}` }, key, plaintext)
  → { ciphertext, iv, keyVersion, last4 }
decryptSecret(masterKey, rec, ownerId, purpose):  // AAD must match, so rows cannot be swapped between users
```

- The AAD binds every row to `purpose:ownerId`; moving a ciphertext to another account makes GCM fail
  rather than decrypt.
- `last4Of(secret)` is stored beside the ciphertext so the UI can say "…a1b2" without decrypting.
- `KeyRing { current, keys: {version: key} }` allows rotation: each row records its `key_version`,
  encrypt always uses `current`. A plain string secret is treated as a one-entry ring, so no extra
  secret is needed.
- `fromBlob` / `toBlob` normalise D1's BLOB representation (`number[]`, `ArrayBuffer`, `Uint8Array`).

**In v5** (`worker/src/vault.ts`): the same construction, scoped to `byok:{userId}:{provider}` rows in
`vault_keys`. `KEY_ENCRYPTION_KEY` is a Worker secret (32 bytes, hex); without it, `POST
/api/vault/key` answers `503 key_encryption_not_configured` instead of storing anything in the clear.

### 2.2 `worker/vault/providers.ts` — validate a key before saving it

`testProviderKey(provider, key)` calls the provider's model-list endpoint (`/v1/models`,
`/v1beta/models`, `x-api-key` for Anthropic, `/v1/key` first for OpenRouter) and classifies the
result: `invalid_key` (401/403), `rate_limited` (429), `upstream_error`, `network_error`,
`blocked_url`, `bad_response`. Secrets only ever go in headers, never in a URL. `FALLBACK_MODELS`
supplies a documented list when the catalogue call returns nothing usable. `MODEL_RE` and
`validateModelSelection` keep a stored model id syntactically clean and same-provider.

**In v5** (`worker/src/vault.ts: testKey`): Gemini (`GET /v1beta/models` with `x-goog-api-key`),
OpenRouter (`GET /api/v1/key`), Workers AI (always valid, it is our own binding). A key that fails the
test is never stored — the UI shows the classified reason ("Kalit qabul qilinmadi", "Limit tugagan",
"Tarmoq xatosi").

### 2.3 Engine order

ClassPilot's `worker/ai/classpilot.ts` picks an ordered `upstreams[]` list, tries each, and returns
`{ text, provider, model, attempts }`; a failure logs `classpilot.fallback` and moves on, an aborted
request stops, and a partially delivered stream is never replayed.

**In v5** (`worker/src/ai.ts`): `engineOrder(env, user)` returns
`["gemini", "openrouter", "workers_ai"]` filtered by what is configured, with the user's own BYOK key
substituted for the server key when present. The user's Settings choice (`auto` / `gemini` /
`openrouter` / `workers_ai`) narrows that list. Every AI route returns the engine and model it actually
used, and the UI prints it — no pretending.

---

## 3. Attachments: images and documents into the model

### 3.1 `worker/assistant/attachments.ts` — validate, then route by kind

- Size and count caps come from `@shared/attachments` (`ATTACH_MAX_FILES`, `ATTACH_MAX_BYTES`,
  `ATTACH_MAX_TOTAL_BYTES`), checked **before** decoding: `base64Info()` reads the length, not the bytes.
- Only the first 64 base64 chars are decoded for images (`decodeBase64Head`) — a signature check, not a
  4 MB `atob` in the isolate.
- `contentMatches(name, mime, bytes)` sniffs magic bytes; the **sniffed** MIME is what reaches the
  model (`sniffedImageMime`), never the client-supplied one.
- Office documents are parsed in-Worker (`extractOfficeText` → docx/pptx/text), PDFs via `unpdf`
  (`extractPdfText`, static import so the Wrangler bundle always contains it), and the extracted text
  is merged into the turn's message (`mergeAttachmentText`, `attachedOnlyPrompt`).
- A PDF whose text layer cannot be read is **not** a failed upload: the bytes still go to the model as
  media, and the turn records the name under `pdfsWithoutText`.
- What is stored in history is the typed text, one `📎 name (type, size)` line per file and the capped
  extracted text — never bytes (`storedUserContent`).
- Errors are a small closed set the UI can translate: `too_many_files`, `file_too_large`,
  `unsupported_type`, `invalid_file`, `legacy_office`, `hwp_unsupported`, `parse_failed`.

### 3.2 `file-text.ts` / `pdf-text.ts`

`extractOfficeText(filename, mime, bytes)` dispatches on extension/MIME: `.docx` → `extractDocxText`,
`.pptx` → `extractPptxText`, `.txt`/`.md`/`text/*` → `TextDecoder('utf-8')`. `extractPdfText(bytes)`
uses unpdf's `getDocumentProxy(..., { useSystemFonts:false, useWorkerFetch:false })` +
`extractText(pdf, { mergePages: true })`, cleans the blank runs PDF.js leaves behind, returns `null`
on any throw (encrypted, scanned, broken) and always destroys the document proxy.

### 3.3 `src/components/ComposerAttach.tsx` — the picker

A `+` button opens a four-item menu (**Upload · Camera · Photo library · Google Drive**), backed by
three off-screen `<input type=file>` elements that stay mounted. The comment explains the subtlety:
`click()` is called synchronously inside the menu item's handler — no `await`, no `setOpen(false)`
first — so Chromium still counts it as a user gesture. Chips above the input show a thumbnail for
images (`URL.createObjectURL`) or a file card with name/size, each with a remove button; drag-and-drop
works on desktop; the same `filesToAttachments()` helper enforces the caps and maps each rejection to
an i18n key.

### 3.4 In v5

`src/components/ComposerAttach.tsx` (new, ~150 lines) keeps the four-item menu, the always-mounted
inputs and the chip row, with these deliberate reductions:

- **No R2, no Google Drive picker, no docx/pptx/unpdf.** This Worker has no R2 bucket and the brief
  asks for images, PDF, TXT and MD only; Gemini reads a PDF itself (`inlineData`, `application/pdf`),
  so shipping a PDF parser would be dead weight in the isolate.
- **Caps in this app's terms**: 4 files, 4 MB each, 12 MB total, images PNG/JPG/WebP, files PDF/TXT/MD.
- TXT/MD are read with `File.text()` in the browser and sent as text; images and PDFs are sent as
  base64 and go to Gemini as `inlineData`. For the Workers AI fallback only the text parts are used,
  and the answer says so.
- The attachment list is trimmed from the request body and never written to D1.

---

## 4. Theme (Day / Night)

`src/context/theme.tsx` (78 lines) is worth copying almost verbatim in structure:

```tsx
type Theme = "dark" | "light";
readSavedTheme()               // localStorage "kspp.theme", null when never chosen
systemTheme()                  // matchMedia("(prefers-color-scheme: dark)")
useLayoutEffect(() => {        // no light flash on a dark system
  document.documentElement.classList.toggle("dark", theme === "dark");
  meta.theme-color = getComputedStyle(root).getPropertyValue("--ks-theme-color");
}, [theme]);
```

- `followSystem` starts true only while no choice is saved; the account's own choice (with its
  `*_set_at`) fills in when signed in, and a saved device choice always wins.
- `setTheme` writes localStorage and schedules a debounced account sync.
- The colour system is CSS variables (`--ks-*`) switched by a `dark` class, so no component needs a
  conditional colour — the thing this app lacked entirely (its palette was hard-coded hex in
  `tailwind.config.js`).

**In v5** (`src/lib/theme.ts`): a tiny external store with `theme: 'light'|'dark'|'system'`, applied as
`document.documentElement.dataset.theme = 'light'|'dark'`, a `color-scheme` declaration for native
controls, and the same `meta[name=theme-color]` update. Every Tailwind colour token became
`rgb(var(--c-*))`, with a `[data-theme="dark"]` block of Apple-HIG-ish values (canvas `#000`, card
`#1C1C1E`, inset `#2C2C2E`, hairline `#38383A`, ink `#FFFFFF`, ink2 `#AEAEB2`, ink3 `#8E8E93`,
accent `#0A84FF`, good `#30D158`, bad `#FF453A`, warn `#FF9F0A`). The third setting, **System**,
follows `prefers-color-scheme` live and is the default until the user chooses.

---

## 5. The app shell: a locked viewport, one scroll container

`src/components/layout/AppShell.tsx` (80 lines) — the layout rules:

- One centring wrapper: `mx-auto min-h-dvh max-w-[var(--ks-shell-max)]`.
- Fixed sidebar + fixed top bar; content in a **single** `<main id="main" className="w-full px-5
  pb-[calc(var(--ks-tabbar-h)+env(safe-area-inset-bottom)+24px)] pt-6 lg:pb-12">`.
- Bottom padding is computed from the tab bar height **plus** `env(safe-area-inset-bottom)`, so the
  floating tab bar never covers the last row and there is no phantom space under it.
- Every route change scrolls the document **and** `#main` to the top, except a browser Back/Forward
  (`navType === "POP"`), where the browser's own restore is respected.
- A skip link that is `sr-only` until focused and `fixed` when visible, so it never shifts layout.

**In v5** (`src/App.tsx` + `src/index.css`):

```tsx
<div className="relative mx-auto flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden bg-canvas">
  <TopBar />                                         {/* sticky, h-14, brand + gear */}
  <main id="main" className="flex-1 overflow-y-auto overscroll-contain">…</main>
  <TabBar />                                         {/* absolute, bottom-0, safe-area padding */}
</div>
```

```css
html, body, #root { height: 100%; overscroll-behavior: none; overflow: hidden; }
```

Every session/overlay screen keeps its own `overflow-y-auto overscroll-contain` scroller, so a swipe
at the end of a list never rubber-bands the whole page, and no screen ends in blank space: the old
`min-h-[100dvh]` on the frame and the `pb-40` spacer paragraph are gone.

---

## 6. `src/pages/Settings.tsx` — the shape of the settings surface

498 lines, but the structure is one idea repeated: a `SettingsSection(title, description, testId,
danger?)` that renders a two-column grid on desktop (`lg:grid-cols-[15rem_minmax(0,1fr)]`) and a
stacked card on a phone, plus `PhoneRow(icon, title, value, onClick)` rows that open a `BottomSheet`
for the one thing being changed. Destructive actions live in a "danger" section and require typing a
word in a `<Input>` before the button enables. Every control has a `data-testid`.

**In v5** (`src/screens/Settings.tsx`): the same shape in this app's idiom — sections *Koʻrinish*
(theme), *Til va oʻqish* (language, daily target, audio speed), *AI va kalit* (engine, BYOK key),
*Hisob* (retake placement test, reset progress, sign out) — each a card, each control a segmented
row, with the destructive reset behind a confirm sheet. Test ids follow the same convention
(`settings-theme`, `settings-tier`, `settings-key-save`).

---

## 7. What was deliberately not taken

| ClassPilot | Why it is not in v5 |
|---|---|
| Hono + `@cloudflare/vite-plugin` | this app is a plain Vite SPA + a hand-rolled Worker router; introducing two frameworks for one API would be churn |
| R2 uploads, Queue jobs, R2 retention | no binary storage in this app; attachments live for the length of one request |
| Gmail SMTP (`worker/mail/gmail.ts`) | Workers cannot open an SMTP socket; Brevo/Resend HTTP APIs only |
| MCP, e-Class (LMS) connectors, grade ingest | unrelated to a KIIP study app |
| `xlsx`, `unpdf`, `fflate` | PDF goes to Gemini as bytes; no spreadsheet ingest |
| i18n framework | this app is bilingual by design (Korean + Uzbek literals inline), not by dictionary |

---

## 8. The bug the reading explains

The v4 app's multiple-choice data was written with the key first: **37 of 48** items in
`src/data/exam.ts`, **26 of 48** in `exam2.ts`, and every item in the guided quiz used `answer: 0`.
ClassPilot never had this problem because its quiz shapes are generated with the answer index as data,
not as position — but nothing in either app shuffled at render time. v5 fixes it at the point of
display (`src/lib/shuffle.ts`), so the stored content keeps its authored key and every attempt gets a
fresh permutation:

```ts
export function shuffleMcq(options: string[], answer: number, seed: number) {
  const order = seededShuffle(options.map((_, i) => i), seed);   // mulberry32, Fisher–Yates
  return { options: order.map((i) => options[i]), answer: order.indexOf(answer), order };
}
```

`tests/v5-check.mjs` asserts the property rather than a particular order: over 20 000 seeds the
displayed key lands on position 0/1/2/3 within 3 % of 25 % each, the displayed text at the key always
equals the authored correct option, and the same seed always yields the same permutation.
