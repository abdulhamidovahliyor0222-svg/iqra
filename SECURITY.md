# Security Policy — Iqra

Iqra is a Korean-learning PWA for Uzbek speakers: a React app on Cloudflare Pages
(`https://iqra.useclasspilot.com`) backed by a Cloudflare Worker API (`kiip-uzbek-api`), D1,
private R2 storage and AI providers. It holds learner accounts, study progress, private study
files and optional saved AI provider keys, so we take vulnerability reports seriously.

## Reporting a vulnerability

**Please do not open a public GitHub issue for security problems.**

Use GitHub's private vulnerability reporting on this repository — **Security → Report a vulnerability**
(<https://github.com/akhliyor/iqra/security/advisories/new>) — or the **Aloqa** support form inside
the app. Do not send reports to anyone's personal phone or mailbox.

Please include:

- the affected URL, endpoint or commit;
- clear reproduction steps (a curl command, request log or screenshots);
- the potential impact (which data or action could be reached);
- whether you tested on the live app, the Worker API or local code.

You can expect an acknowledgement within **48 hours** and a status update within **7 days**. Please
give us reasonable time to fix the issue before any public disclosure, and only test against
accounts and data you own. Never run denial-of-service, volumetric or spam tests against the live
service.

## Scope

In scope:

- `https://iqra.useclasspilot.com` (Pages site, PWA, service worker, static assets)
- the Worker API at `https://iqra.useclasspilot.com/api/*` (`kiip-uzbek-api`)
- authentication, sessions and account linking (email + password, 6-digit email code, Google,
  KakaoTalk, Telegram, one-account linking)
- access control between learner accounts (D1 rows, R2 objects, AI threads, reader PDFs)
- the 1 GB per-account file vault and private PDF library
- the public AI endpoints (guest AI Ustoz, public chat, video guides, study packs, dialogue)
- the public certificate verification page (`?cert=`)
- source code and migrations in this repository

Out of scope:

- denial-of-service, volumetric load or rate-limit stress testing against the production service
- findings that require a leaked password, a compromised device or a malicious browser extension
- social engineering of learners or of the maintainer
- reports produced solely by an automated scanner without a demonstrated impact
- issues in third-party services (Google, Kakao, Telegram, Cloudflare, Brevo, Resend, Upstage,
  Gemini/OpenRouter) that are not caused by our integration

## Security documentation

The full engineering reference lives in [`docs/security/`](docs/security/):

| Document | What it answers |
|---|---|
| [`docs/security/AUTH.md`](docs/security/AUTH.md) | Every sign-in flow, session cookies/tokens, account linking, role rules and account deletion |
| [`docs/security/DATA_SECURITY.md`](docs/security/DATA_SECURITY.md) | D1 query rules, R2 bucket isolation, secrets, PII minimisation, AI data handling and legal/copyright boundaries |
| [`docs/security/THREAT_MODEL.md`](docs/security/THREAT_MODEL.md) | Assets, threat actors and the exact mitigation in code for each threat |
| [`docs/security/SECURITY_CHECKLIST.md`](docs/security/SECURITY_CHECKLIST.md) | The mandatory pre-ship checklist for every PR and AI coding pass |

## How the app protects learner data

- **Sessions** — a 256-bit random token; D1 stores only `HMAC-SHA256(SESSION_SECRET, token)` (with a
  legacy SHA-256 lookup for pre-v5 sessions). Expiry after 30 days. Delivered as an `HttpOnly`,
  `Secure`, `SameSite=None` cookie (`kiip_sid`) and as a bearer token for `Authorization: Bearer …`.
  Every per-user query is scoped to the session's `user_id`.
- **Passwords** — PBKDF2-HMAC-SHA-256 with a per-user random salt; never logged, never stored in clear.
  New password accounts stay unverified until the emailed 6-digit code is entered.
- **Brute-force limits** — `auth_attempts` in D1: 10 failures / 10 min per email and 30 per IP on
  sign-in and code verification. Email codes expire after 10 minutes, allow 5 attempts (reserved
  atomically), are single-use and are bound to the requesting browser.
- **Abuse limits on paid endpoints** — D1 fixed-window counters (`api_rate_limits`) on guest AI,
  dialogue, video guides, study packs, PDF OCR, uncached TTS synthesis, BYOK key tests and sign-up
  (see `docs/security/DATA_SECURITY.md` §6). Public chat is capped at 12 questions per IP per KST day.
- **One account per person** — Google, KakaoTalk, Telegram and email identities are linked to one
  `user_id` through `user_identities`; an identity owned by another real account is refused, never
  taken over. Unlinking the last sign-in method is refused.
- **Uploads** — extension + declared-type allowlist, magic-byte check, 20 MB per file, 1 GB quota
  per account (PDF library accepts PDFs up to 25 MB). Objects live under `users/{id}/…` and
  `user-pdfs/{id}/…` in a private R2 bucket; downloads go only through session-authorised endpoints.
- **AI provider keys (BYOK)** — optional learner keys are encrypted at rest with AES-256-GCM and are
  never returned by the API (only the last four characters are shown).
- **CORS** — strict allowlist of the production origins and local dev servers; no wildcard.
- **Security headers** — `public/_headers` on Pages and the Worker's own responses set `nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS and a strict
  `Content-Security-Policy` limited to self plus YouTube embeds and the Telegram widget.
- **No secrets in the repository** — every key is a Cloudflare Worker secret (`wrangler secret put`);
  the repo only carries public identifiers such as the Google OAuth client ID.
- **Account deletion** — `DELETE /api/account` removes every D1 row and every R2 object that
  belongs to the account (see `docs/security/AUTH.md` §8).

## Recognition

There is no paid bug-bounty program. Responsible disclosures are credited here once a fix is
deployed, unless you prefer to stay anonymous.
