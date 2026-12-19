# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Use GitHub's private vulnerability reporting on this repository:
**Security → Report a vulnerability**
(<https://github.com/abdulhamidovahliyor0222-svg/kiip-uzbek-prep/security/advisories/new>).

Include the affected URL or endpoint, the steps to reproduce, the impact and any
screenshots or request logs you can share. You can expect an acknowledgement within
48 hours and a status update within 7 days.

## Scope

In scope:

- `https://iqra.useclasspilot.com` and the Cloudflare Worker API (`kiip-uzbek-api`)
- Authentication and session handling (Google, KakaoTalk, Telegram, email code, password)
- Access control between learner accounts (D1 rows, R2 storage objects, AI threads)
- File uploads and the 1 GB per-account storage
- The public certificate verification page (`?cert=`)

Out of scope:

- Denial-of-service, volumetric or rate-limit testing
- Findings that require a leaked password, a compromised device or a malicious browser extension
- Social engineering of learners or of the maintainer
- Reports produced solely by an automated scanner without a demonstrated impact

## How the app protects learner data

- **Sessions** — random 256-bit tokens; only their SHA-256 is stored in D1. Signed-in requests
  send `Authorization: Bearer …` and every query is scoped to the session's `user_id`.
- **Passwords** — PBKDF2-HMAC-SHA-256 with a per-user salt; never logged, never stored in clear.
- **Brute-force limits** — `auth_attempts` in D1: 10 failures / 10 min per email, 30 per IP on
  sign-in, sign-up verification and email-code verification. Codes have their own attempt cap.
- **One account per person** — Google, KakaoTalk, Telegram and email identities are linked to one
  `user_id` through `user_identities`; an identity owned by another account is refused, never taken over.
- **Uploads** — extension + declared-type allowlist, 20 MB per file, 1 GB quota per account,
  objects live under `users/{id}/` in R2 and downloads carry `Content-Disposition: attachment` and
  `nosniff`.
- **AI keys** — optional provider keys entered by a learner are stored encrypted (AES-GCM) and
  never returned by the API.
- **No secrets in the repository** — API keys live in Cloudflare Worker secrets
  (`wrangler secret put`), not in code. `.env.production` only carries the public API base URL.
- **Headers** — `public/_headers` sets `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy` and HSTS on the Pages deployment.
- **Account deletion** — `DELETE /api/account` removes every D1 row and every R2 object that
  belongs to the account.

## Recognition

There is no paid bug-bounty program. Responsible disclosures are credited here once a fix is
deployed, unless you prefer to stay anonymous.
