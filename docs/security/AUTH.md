# Authentication & Account Linking — Iqra

This document describes the authentication system exactly as implemented in
`worker/src/auth.ts`, `worker/src/index.ts` (`apiAuth`), `worker/src/telegramBot.ts` and
`worker/src/account.ts`.

## 1. Identity model

| Table | Purpose |
|---|---|
| `users` | One row per person: `id` (UUID), `email`, `name`, `password_hash`, `email_verified`, credit counters, optional Telegram chat id, `is_demo` |
| `user_identities` | One row per external sign-in identity: `(provider, provider_user_id) → user_id` for `google`, `kakao`, `telegram`, `email` |
| `sessions` | Active login sessions: `token` (the HMAC hash — never the raw token), `user_id`, `expires_at` |
| `email_codes` | Hashed 6-digit codes with attempt counter, expiry, purpose (`login` / `signup` / `link`) and optional browser hash |
| `auth_attempts` | Failed sign-in / wrong-code counters for the brute-force brake |

The product rule is **one account per person**: a person who signs in first with Telegram and later
with Google should end up on the same `user_id`, not two accounts. Identities are attached through
`user_identities` and resolved by `resolveIdentity()` / `upsertUser()` / `upsertExternalUser()`.

## 2. Sign-in methods

### 2.1 Email + password

- `POST /api/auth/signup` — validates email and password (minimum 6 characters), refuses an email
  that already has an account, creates the user with `email_verified = 0`, issues a `signup` 6-digit
  code by email and returns `{ ok: true, needsVerification: true }`. No session is created yet.
  Sign-up is capped at **20 requests per hour per IP** (hashed IP, `signup:ip:*` bucket) before any
  row is written, matching the hourly email-code ceiling.
- `POST /api/auth/verify-signup` — verifies the 6-digit code, marks the email verified, records the
  `email` identity, pays any pending referral bonus, opens a session and sets the cookie.
- `POST /api/auth/verify-resend` — issues a fresh sign-up code; unknown or already-verified
  addresses receive the same generic answer (no account enumeration).
- `POST /api/auth/signin` — checks the brute-force gate, verifies the password, clears failures on
  success. If the password is right but the address is still unverified, it re-sends a code and
  answers `403 email_not_verified`.
- Passwords are stored as `pbkdf2$5000$<base64 salt>$<base64 hash>`: PBKDF2-HMAC-SHA-256, 5,000
  iterations, 16-byte random salt, constant-length comparison of the derived bits.

### 2.2 6-digit email code (passwordless)

- `POST /api/auth/email/start { email, browser }` — issues a code and sends it (Brevo primary,
  Resend fallback) from the configured `MAIL_FROM` address. When mail is not configured the route
  answers `503 mail_not_configured` instead of pretending to send.
- `POST /api/auth/email/verify { email, code, browser }` — verifies the code and opens a session on
  the account resolved for that email.

Code rules (constants in `worker/src/auth.ts`):

| Rule | Value |
|---|---|
| TTL | 10 minutes |
| Stored form | `SHA-256(SESSION_SECRET : "email-login" : email : code)` — the code itself is never stored |
| Max attempts per code | 5, reserved atomically with a conditional `UPDATE … WHERE attempts < 5` |
| Single use | `consumed_at` set with a conditional update; a second verify fails |
| Resend gap | 60 seconds per email |
| Hourly cap | 5 codes per email · 20 codes per IP per hour |
| Browser binding | optional client nonce; the server stores `SHA-256(SESSION_SECRET : "browser" : nonce)` and rejects another browser (`wrong_browser`) |
| Comparison | constant-time (`safeEqual`) |

Wrong codes count against `auth_attempts` (`kind = 'code'`): **10 failures / 10 min per email** or
**30 / 10 min per IP** close the route with `429 rate_limited` and `retryAfterMs`.

### 2.3 Google OAuth 2.0

- `GET /api/auth/google` → 302 to `accounts.google.com` with scopes `openid email profile`,
  `prompt=select_account`, `response_type=code` and a `state` of the form
  `nonce.base64url(startOrigin)[.linkToken]`.
- The exact `state` is also stored in an `HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=600`
  cookie `kiip_oauth_state` (Secure on HTTPS). The callback only proceeds when the query `state`
  equals the cookie value; a missing/mismatched state returns `?auth=state`.
- `GET /api/auth/google/callback` (alias `/api/auth/callback/google`) exchanges the code
  server-side using `GOOGLE_CLIENT_SECRET`, then validates the `id_token` claims: `aud` equals our
  client ID, `iss` is Google, `exp` is in the future, `sub` and `email` present and
  `email_verified` true.
- `startOrigin` is only accepted when it is in the strict app-origin allowlist (`isAppOrigin`), so
  the state can never be used as an open redirect.
- On success the callback redirects to `<app>/?auth=ok&token=<session token>` (or `/?linked=google…`
  in link mode); the SPA stores the token and strips it from the URL.

### 2.4 KakaoTalk OAuth 2.0

- `GET /api/auth/kakao` → 302 to Kakao's authorize page (Iqra Kakao app); the same state cookie
  pattern (`nonce.origin[.linkToken]`).
- `GET /api/auth/kakao/callback` checks state against `kiip_oauth_state`, exchanges the code with
  `KAKAO_CLIENT_SECRET` server-side, fetches the Kakao profile, resolves the account and redirects
  with `?auth=ok&token=…`.

### 2.5 Telegram

- `POST /api/auth/telegram` — Telegram Login Widget payload. The signature is verified in constant
  time with HMAC-SHA-256 keyed by `SHA-256(TELEGRAM_BOT_TOKEN)` over the sorted `key=value` fields;
  the auth date must be fresh.
- `POST /api/auth/telegram-init` + `GET /api/auth/telegram-poll` — one-tap sign-in by deep link:
  the app creates a one-time `login_…` code, opens `t.me/iqra_uz_bot?start=<code>`; when the bot
  confirms the code, the pending poll returns the session token exactly once.
- `POST /api/auth/tg-open` — the bot's "Open Iqra" keyboard button carries a signed
  `?tg_open=<token>` (payload `{ u: userId, t: 'tg_open', e: expiry }` signed with
  `HMAC(linkSecret, "tg_open:" + body)`, TTL **60 minutes**). The app posts it once for a session.

### 2.6 Passwordless one-tap email link (inside the app)

- `POST /api/auth/link/email` (signed in) — for an account whose own email is already verified
  (e.g. created via Google), records the `email` identity in one tap.

## 3. Sessions

- `openSession(env, userId)` creates a 32-byte (256-bit) random token (base64url) and stores only
  `sessions.token = HMAC-SHA256(SESSION_SECRET, token)` in D1 with a **30-day** expiry. If
  `SESSION_SECRET` is absent the stored id falls back to `SHA-256(token)`; lookups try the HMAC form
  first and then the legacy SHA-256 form so sessions opened before v5 keep working.
- The client may send the token as `Authorization: Bearer <token>` or use the cookie. Every
  signed-in request calls `sessionUser(request, env)`, which returns the row joined to `users` and
  deletes expired rows on sight.
- Cookie format: `kiip_sid=<token>; Path=/; Max-Age=2592000; HttpOnly; SameSite=None; Secure`
  (`Secure` is added on HTTPS). `HttpOnly` keeps it out of JavaScript; `SameSite=None` is required
  for cross-site API deployments (the API also works same-origin at
  `https://iqra.useclasspilot.com/api/*`).
- Sign-out: `POST /api/auth/signout` deletes the stored hash (both variants) and clears the cookie.
- Expired sessions are deleted opportunistically on sign-in and on lookup.

## 4. Account linking & the one-person-one-account rule

| Endpoint | What it does |
|---|---|
| `GET /api/auth/identities` | Lists the signed-in account's linked providers, primary email and which providers the server has configured |
| `POST /api/auth/link/start { provider: 'google' \| 'kakao' }` | Mints a 15-minute HMAC link token (`b64url({u,p,e}) + "~" + HMAC(secret, "link:" + body)`) and returns the provider URL |
| `POST /api/auth/link/email` | One-tap email identity for an already-verified address |
| `POST /api/auth/link/email/start { email, browser }` | Sends a `link` 6-digit code to an address to attach to the signed-in account |
| `POST /api/auth/link/email/verify { email, code, browser }` | Verifies the code and attaches the email identity (or merges a provider-only ghost account — see below) |
| `POST /api/auth/link/unlink { provider }` | Removes an identity; refuses (`400 last_method`) when it is the account's only remaining way to sign in |

Unified sign-in behaviour:

- If a provider login is already attached to an account, that account is used.
- If a **verified** email matches an existing account, the provider identity is attached to that
  account rather than creating a duplicate.
- If the person is already signed in when starting Google/Kakao OAuth, the flow carries a link token
  so the provider is attached to the current account instead of making a second one.
- An identity or email owned by **another real account** is refused (`409 email_taken` /
  `conflict`), never taken over.
- Only a **provider-only "ghost" account** — one with no operational data, no other identities and
  no other provider columns — may be folded into an existing account by `mergeAccountInto` /
  `isGhostAccountById` during the email-link flow. Such merges move identities, sessions and
  progress under a conditional update, and are never allowed in the reverse direction.

## 5. Brute-force protection

`attemptGate(env, kind, email, ip)` counts `auth_attempts` rows in the last 10 minutes:

| Kind | Used by | Per-email cap | Per-IP cap |
|---|---|---|---|
| `signin` | `POST /api/auth/signin` | 10 failures / 10 min | 30 failures / 10 min |
| `code` | `verify-signup`, `email/verify`, `link/email/verify` | 10 failures / 10 min | 30 failures / 10 min |

A blocked request receives `429 { ok: false, error: 'rate_limited', retryAfterMs }`. A successful
verification calls `clearAuthFailures` for that email/IP. Codes also have their own atomic
5-attempt cap in `email_codes.attempts`.

## 6. Roles

Iqra has no administrative role hierarchy: every non-demo account is a learner and can only read or
write rows whose `user_id` equals its session user. Rows flagged `is_demo = 1` are seeded Jamoa
demo profiles; they cannot be deleted through `DELETE /api/account` and are excluded from referral
payouts.

## 7. Authorization rules across endpoints

- Every query for personal data binds the session `user_id` (`WHERE user_id = ?`); a resource that
  belongs to someone else answers **404** rather than 403 (for example another account's private
  PDF in `/api/library/pdfs/:id`).
- AI threads, reader progress/highlights/notes, files, certificates and social posts are all read
  and written with the session user.
- The public certificate route `GET /api/certificates/:id` is readable by design (it is what a
  scanned QR code opens) and returns only the certificate's own fields — recipient name/handle,
  exam type, title, score and date — never an email, session or account record.
- Any endpoint that performs a costly or write-heavy action has a D1 rate-limit gate (see
  `DATA_SECURITY.md` §6): AI turns, OCR, TTS cache misses, BYOK key tests, sync, sign-up.

## 8. Account deletion — `DELETE /api/account`

A signed-in learner deletes the account by sending `{ "confirm": "<account email>" }` (the body is
compared case-insensitively; demo accounts are refused with `403 demo_account`). The handler:

1. Lists R2 keys from `user_files` plus a bucket listing of `users/{userId}/` and
   `user-pdfs/{userId}/`, and deletes them in batches of 100.
2. Deletes D1 rows for the user across: `sessions`, `user_state`, `placements`, `vault_keys`,
   `ai_threads`, `user_files`, `social_stories`, `social_likes`, `social_comments`, `social_posts`,
   `social_follows`, `certificates`, `agent_history`, `user_stats`, `user_identities`,
   `newsletter_sends`, `user_book_progress`, `user_book_highlights`, `user_book_notes`,
   `user_uploaded_pdfs`.
3. Deletes child rows keyed indirectly: `ai_messages` (by user or thread), comments/likes on the
   user's posts, `book_ai_cache` rows for `pdf:<userId>:%`, `social_follows`, `social_blocks`,
   `friend_nudges`, `social_reports`, and rows keyed by email / user id: `email_codes`,
   `contact_messages`, `telegram_login_codes`, `auth_attempts`, `api_rate_limits`
   (`bucket_key LIKE '%:<userId>'`).
4. Deletes the `users` row itself. If that delete fails the API answers `500 delete_failed`; a
   successful deletion clears the `kiip_sid` cookie and reports counts of removed rows and files.

There is no soft-delete flag and nothing is anonymised and kept.

## 9. Environment secrets used by auth

Set with `wrangler secret put` (never in git): `SESSION_SECRET` (session id HMAC, OAuth/link HMAC
key, code hashing), `KEY_ENCRYPTION_KEY` (BYOK vault), `GOOGLE_CLIENT_SECRET`, `KAKAO_CLIENT_SECRET`,
`TELEGRAM_BOT_TOKEN`, `BREVO_API_KEY` or `RESEND_API_KEY`, `MAIL_FROM`. `GOOGLE_CLIENT_ID`,
`APP_BASE_URL` and the Kakao app ID are public identifiers kept in `worker/wrangler.toml [vars]`.
