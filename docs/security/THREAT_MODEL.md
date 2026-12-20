# Threat Model — Iqra

This model covers the live Iqra deployment: Cloudflare Pages (`https://iqra.useclasspilot.com`),
the Worker API `kiip-uzbek-api` on the same origin under `/api/*`, D1 `kiip-uzbek-db`, R2
`kiip-uzbek-uploads`, the Telegram bot `@iqra_uz_bot`, and the AI providers behind the Worker.
Every mitigation named below points to code in `worker/src/` or `public/_headers`.

## 1. Assets

| Asset | Why it matters |
|---|---|
| Learner accounts & identities (`users`, `user_identities`) | emails, names, Google/Kakao/Telegram ids, password hashes |
| Sessions (`sessions`) | 30-day access to a learner's account |
| Private data | synced study state, AI threads/messages, 1 GB file vault, private PDF library, reader notes, certificates, social posts |
| BYOK provider keys (`vault_keys`) | the learner's own Gemini/Upstage/OpenRouter keys |
| Provider budgets | server Gemini, Upstage Document Parse, Workers AI, Brevo/Resend quotas and money |
| Platform integrity | D1/R2 availability and size, Worker CPU/memory, reputation of the domain |
| Repository & secrets | source, migrations, CI, Cloudflare secrets |

## 2. Trust boundaries

1. **Browser ↔ Pages/Worker.** Untrusted input: every query string, header, JSON body, multipart
   upload, cookie and the Telegram widget payload. Authenticated by `kiip_sid` cookie or
   `Authorization: Bearer`.
2. **Worker ↔ Cloudflare services.** D1/R2/AI bindings are trusted infrastructure; all SQL is
   parameterised and all R2 keys are server-generated.
3. **Worker ↔ external providers and mail.** Outbound requests carry secrets to Google, Upstage,
   OpenRouter, Cloudflare AI, Brevo/Resend, Telegram, Kakao. Provider responses are treated as
   untrusted data (strict JSON parsing and normalisation before anything is stored or returned).
4. **OAuth redirects ↔ app origin.** Only the origins in `APP_ORIGINS` (`worker/src/http.ts`)
   are trusted return targets.

## 3. Threat actors and mitigations

### T1. Unauthenticated scraper / bot

*Goal:* harvest accounts or private content, or map the API.

- Personal endpoints require a session (`sessionUser`); missing/expired tokens get `401`.
- Foreign resources answer `404` rather than `403` (e.g. `pdf_not_found`), so ids cannot be probed
  for existence. Ids are UUIDs (`newId()`) — 122 bits of randomness — not sequence numbers.
- Public surfaces are deliberately narrow: `GET /api/library` (catalog), `GET /api/books/:id`
  (licensed public books only, no private PDFs), `GET /api/certificates/:id` (QR verification,
  certificate fields only), `POST /api/public/chat` (12 questions per IP per KST day, atomic and
  fail-closed in `public_chat_rate`), `GET /api/tts` (≤200-character audio cache),
  `GET /api/health` (configured/missing only, no secrets).
- No email is ever returned to another learner; the repo contains no personal data.
- CORS is a strict origin allowlist with no wildcard (`worker/src/http.ts`).

### T2. Quota / cost abuser (spamming paid endpoints)

*Goal:* run up Gemini, Upstage Document Parse, Workers AI or Brevo bills, or exhaust D1/R2.

| Attack | Mitigation in code |
|---|---|
| Flood `POST /api/agent/chat` without an account | guest caps `agent:ip:*` 6 / 10 min and 20 / day (hashed IP); signed-in callers spend 15 daily credits and are capped at 60 / 10 min |
| Flood `POST /api/agent/dialogue` (previously uncapped and unauthenticated) | user 60 / hour + 200 / day; guest 12 / 10 min + 40 / day; input capped at 400 chars |
| Mint arbitrary `video-ai` / `studio/pack` jobs (previously uncapped) | rate limits only on cache miss: video-ai user 30 / 10 min + 150 / day, guest 8 / 10 min + 30 / day; studio pack user 20 / 10 min + 80 / day, guest 4 / 10 min + 12 / day; both cached 45/30 days and input fields length-capped |
| Repeat Upstage OCR on one PDF | `ocr:u:*` 8 / 10 min + 30 / day per account; PDF must be ≤25 MB, `%PDF-` magic and owned |
| Synthetic TTS flood with unique strings | only cache misses count: `tts:ip:*` 60 / 10 min per IP hash; cached MP3s are free in edge/R2 |
| Spam sign-in codes / mail (Brevo bill, victim inbox) | 60 s resend gap, 5 codes / hour per email, 20 / hour per IP, 5 attempts per code, single use |
| Create thousands of unverified accounts after code cap | `signup:ip:*` 20 / hour cap **before** the user row is inserted |
| Brute-force BYOK key test endpoint | `vault:u:*` 10 / 10 min per account (and auth required) |
| Sync flood | `sync:u:*` 120 / 10 min per account; body 400 KB cap; state 300 KB cap |
| Code/password guessing | `auth_attempts`: 10 failures / 10 min per email, 30 / 10 min per IP; 6-digit code = 5 tries per 10-minute code |
| Abusing the AI model as a free proxy | strict JSON schemas (`normaliseGuide`, `normaliseStudioPack`, `normaliseDialogue`, `normaliseActions`, `normaliseReaderAi`), output caps, no model-driven tool calls |

All new buckets are D1 rows in `api_rate_limits` (atomic conditional upsert in
`worker/src/rate.ts`) so a recycled Worker isolate cannot forget the count; an in-memory map is only
a fast path. Refused requests receive `429` with `Retry-After` and do not spend credits.

### T3. IDOR / cross-user access

*Goal:* read or change another learner's data by swapping ids.

- Every personal query binds the session user (`WHERE user_id = ?1`): files, AI threads/messages,
  reader progress/highlights/notes, uploaded PDFs, certificates, social rows.
- R2 objects live under `users/{userId}/…` and `user-pdfs/{userId}/…` in a private bucket; reads go
  only through owner-checked routes (`/api/files/:id`, `/api/library/pdfs/:id/file`).
- `apiLibraryPdfs` resolves the PDF with `pdfOwned(env, user.id, pdfId)`; another account's PDF is
  `404`. `apiThreads` checks thread ownership before returning or deleting messages.
- Uploaded PDF text / AI caches are keyed by `pdf:{userId}:{pdfId}` and removed on delete/account
  deletion.
- `POST /api/books/:id/ai` and `GET /api/books/:id` enforce licence flags and only expose public
  catalog text; a licensed book's content never mixes with user data.

### T4. CSRF and cross-site reads

*Goal:* make a signed-in learner's browser perform a write.

- The `kiip_sid` cookie is `HttpOnly; Secure; SameSite=None` (the API also serves cross-site
  embeddings). Because `SameSite=None` allows the cookie on cross-site requests, the Worker adds a
  CSRF guard in `fetch()`: any non-GET/HEAD request without an `Authorization: Bearer` header and
  carrying a foreign `Origin` is refused with `403 bad_origin`. Requests from our own origins (the
  SPA's fetch calls) and non-browser clients without `Origin` pass.
- Cross-site `fetch` with JSON content type triggers a CORS preflight, and `cors()` only answers
  allowlisted origins; mutating JSON bodies are parsed by `readJson` (400 KB cap).
- The SPA prefers `Authorization: Bearer`, which a foreign page cannot forge cross-origin.

### T5. XSS / script injection

*Goal:* run script in the Iqra origin to steal tokens or act as the learner.

- React renders all user text as text nodes. The single `dangerouslySetInnerHTML`
  (`src/screens/DailySheet.tsx`) renders `workbookHtml()` output built from the static curriculum
  with `escapeHtml` on every interpolated string — never from user input.
- The vault refuses HTML/SVG/JS/XML uploads by extension, MIME and magic bytes, so a file can never
  become a script on this origin; `/api/files/:id` serves `Content-Disposition: attachment` + `nosniff`.
- Pages `_headers` sends a strict `Content-Security-Policy`: `default-src 'self'`, scripts only from
  self plus `telegram.org` (the Login Widget), frames only from `youtube-nocookie.com`,
  `youtube.com` and `oauth.telegram.org`/`telegram.org`, no external connect/img/style origins
  beyond YouTube thumbnails and Telegram, `object-src 'none'`, `frame-ancestors 'none'`,
  `base-uri 'self'`, `form-action 'self'`.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
  strict-origin-when-cross-origin`, HSTS (1 year), `Permissions-Policy` (microphone only for self).
- Session token is in an `HttpOnly` cookie; the bearer copy lives in app storage and is never
  rendered.

### T6. OAuth account takeover / ghost duplicates

*Goal:* take over an account, redirect a victim's authorization to the attacker, or create
orphan/duplicate accounts.

- State: random nonce + allowlisted origin + optional HMAC link token, stored in the `HttpOnly`
  `kiip_oauth_state` cookie and compared to the query `state` on callback; a mismatch returns
  `?auth=state`.
- Google `id_token` claims checked: `aud` = our client ID, `iss` Google, `exp` future,
  `email_verified` true. Kakao code exchange is server-side with the client secret.
- Return origins come only from the strict allowlist (`isAppOrigin`), blocking open redirects.
- Link tokens: `{u,p,e}` base64url + HMAC-SHA-256 under the link secret, 15-minute TTL; a link token
  that is present but invalid/expired never falls through to a normal sign-in.
- An identity or email owned by another real account is refused (`409 conflict / email_taken`).
  Only a provider-only "ghost" account with no operational data and no other identities can be
  folded into the account being linked (`isGhostAccountById` → `mergeAccountInto`).
- Unlinking is refused when it would remove the last sign-in method (`400 last_method`).
- Telegram Login Widget hash verified in constant time with `SHA-256(bot_token)` key, plus
  `auth_date` freshness; the `tg_open` handoff token is HMAC-signed with 60-minute TTL.

### T7. Session hijacking / leakage

- 256-bit random tokens; D1 stores only `HMAC-SHA-256(SESSION_SECRET, token)` (SHA-256 fallback for
  legacy rows), so a D1 dump cannot be replayed as a login.
- 30-day expiry; expired rows deleted on lookup and opportunistically.
- Cookie: `HttpOnly`, `Secure` on HTTPS; bearer token only travels over TLS.
- Sign-out deletes the stored hash and clears the cookie. Account deletion removes all sessions.
- OAuth callbacks deliver the token in `?token=` to the SPA which stores it and strips the URL;
  `Referrer-Policy` prevents it leaving to third parties in a `Referer` header. (See residual risks.)

### T8. Secret leakage

- Secrets exist only as Cloudflare Worker secrets; `worker/wrangler.toml` holds only public IDs.
- `GET /api/health` and `/api/auth/config` expose booleans (`configured`/`missing`), never values.
- BYOK keys are AES-256-GCM encrypted with per-record IV and AAD bound to user+provider; API returns
  only `last4`. Provider error bodies are not surfaced to clients.
- Worker 500 responses no longer echo exception text: details go to `console.error` only.

### T9. Malicious uploads / resource exhaustion

- Body caps: 400 KB JSON, 300 KB sync state, 20 MB per file / 1 GB per account in the vault, 25 MB
  PDF in Reader, 4 × 4 MB attachments in AI chat (12 MB total).
- Magic-byte sniff for every uploaded file; PDFs must start with `%PDF-`; uploads that fail the
  extension/MIME/magic check are refused before R2.
- PDF OCR reads the file into memory and sends it to Upstage once per bounded request; per-account
  rate limit (8 / 10 min, 30 / day) limits memory/CPU pressure. Pages/Workers platform limits are
  the outer bound.

### T10. Supply chain & AI prompt injection

- Dependencies are limited to React, Vite, Tailwind, framer-motion, lucide-react, qrcode.react,
  fontsource fonts and dev tooling, pinned by `package-lock.json`; CI runs typecheck and the test
  suite (`tests/v*-check.mjs`, now including `v24-security-check.mjs`).
- The site loads no third-party analytics/ads; external scripts are only the Telegram widget and
  cross-origin YouTube frames.
- Model output is parsed as strict JSON and normalised; model-returned actions are checked against
  an allowlist (`normaliseActions`) before the client applies them, and the model has no tools with
  server-side side effects. Web-search snippets and grounded answers are labelled as evidence, not
  instructions, in the prompt.

## 4. Residual risks (known and accepted)

1. **IP-based limits can be evaded by rotating addresses.** They bound cost, not a determined
   attacker with a proxy pool. Provider-side quotas/billing alerts (Google Cloud, Cloudflare,
   Upstage, Brevo) remain the second line and should stay configured.
2. **OAuth token in the redirect URL.** The callback places the session token in the query string
   of the SPA redirect; the SPA removes it immediately and the referrer policy is strict, but a
   short-lived one-time code exchange would be stronger.
3. **`SameSite=None` cookie.** Needed for cross-site API use; the CSRF origin guard and the bearer
   preference compensate. A future move to a same-origin-only cookie could switch to `Lax`.
4. **No MFA beyond email proof.** Passwords rely on the email code for verification; there is no
   TOTP/WebAuthn second factor yet.
5. **Public TTS endpoint.** Any visitor can synthesize ≤200-character audio (rate-limited 60
   uncached per 10 min per IP hash); this is by design so audio works before sign-up.
6. **Rate-limit fail-open on D1 outage.** `rateLimit()` falls back to the per-isolate memory cap if
   D1 throws, keeping the app usable during a database hiccup; `public_chat_rate` fails closed.
7. **`contact_messages` retention.** Aloqa messages are stored in D1 for support follow-up and are
   removed when an account with the same email deletes its account; older anonymous messages need
   periodic manual pruning.
8. **Shared NAT addresses.** Signed-in users are never bucketed by IP (so one campus NAT does not
   throttle a whole class); only visitors without an account share an IP bucket, and those buckets
   were sized for that.
