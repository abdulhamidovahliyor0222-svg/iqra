# Security Checklist — Iqra

Mandatory checklist for **every pull request and every AI coding pass** before it is merged or
deployed. Tick each item or state why it does not apply. Companion documents:
[`AUTH.md`](AUTH.md) · [`DATA_SECURITY.md`](DATA_SECURITY.md) · [`THREAT_MODEL.md`](THREAT_MODEL.md).

## 1. Before writing code

- [ ] `git fetch origin && git checkout main && git pull --ff-only origin main`, then work on a
      feature branch. `main` is protected; ship through a PR.
- [ ] The plan says what data, endpoints and UI the change touches; read the relevant files, do not
      guess route names or table columns.
- [ ] No change weakens an existing control without an explicit decision recorded in the PR body.

## 2. Authentication & authorization

- [ ] Every new/changed private route calls `sessionUser(request, env)` and returns `401` without a
      session.
- [ ] Every SQL read/write of personal data binds the session `user_id` (`WHERE user_id = ?`); a
      foreign resource answers `404`, not its contents.
- [ ] Admin/system behaviour is not gateable by a request field (no client-supplied `role`, `userId`
      or `isDemo` trusted for access).
- [ ] New sign-in / linking changes keep: state-cookie match on OAuth, HMAC link-token TTL,
      conflict `409` instead of takeover, `last_method` guard on unlink, and `DELETE /api/account`
      cleanup of any new table/R2 prefix you added.
- [ ] New secrets use `wrangler secret put` and `Env` typing; public IDs only may go in
      `worker/wrangler.toml` `[vars]`.

## 3. SQL & data

- [ ] All SQL uses `env.DB.prepare(...).bind(...)`; no request value is concatenated/interpolated.
      Dynamic identifiers come only from a constant allowlist in code.
- [ ] New tables ship as a numbered migration in `worker/migrations/` with `CREATE TABLE IF NOT
      EXISTS` / `CREATE INDEX IF NOT EXISTS`, and the code degrades safely if the migration has not
      been applied yet.
- [ ] `LIKE` patterns and `IN (…)` lists are parameterised / placeholder-counted.
- [ ] New R2 objects use a user-namespaced key (`users/{userId}/…` or `user-pdfs/{userId}/…`), never
      a client-supplied path, and are deleted by the file delete route and by account deletion.
- [ ] Uploads: extension/MIME allowlist + magic-byte sniff + size cap; executable types (HTML, SVG,
      JS, XML) stay refused; downloads keep `nosniff` and `Content-Disposition: attachment` for
      vault files.
- [ ] New 500 paths return a generic message; details go to `console.error` only.

## 4. Abuse protection (paid / write / mail endpoints)

- [ ] Any route that calls an AI provider, Upstage OCR, TTS synthesis, Brevo/Resend or external key
      test, or writes rows without a credit check, has a D1 rate-limit gate (`rateLimit()` in
      `worker/src/rate.ts`) with a tested threshold **and** returns `429 { ok: false, error:
      'rate_limited', retryAfterMs }` + `Retry-After`.
- [ ] Guest-callable AI endpoints are capped by IP hash (short window + daily cap); signed-in
      learners are capped by user id (never share an IP bucket across a campus NAT).
- [ ] Expensive AI results are cached (keyed per input + language) so repeat taps do not reach the
      provider.
- [ ] Auth/mail endpoints keep their gaps and caps (`auth_attempts`, `email_codes` windows, atomic
      attempt reservation, single-use consumption).
- [ ] Contact form stays non-relay: recipient is only `MAIL_FROM`, body capped, honeypot kept.

## 5. PII, privacy & legal boundaries

- [ ] Repo scan is clean: no owner name, phone number, personal Gmail, student id or device name in
      code, docs, tests, fixtures or comments. Run the banned-string check in
      `tests/v24-security-check.mjs`.
- [ ] Public responses carry no email or private field of another account.
- [ ] New rate-limit buckets use a hashed IP (`clientKey`) or internal user id, not a raw address.
- [ ] Book/reader changes respect `access_mode`, `derivatives_allowed`, `ai_allowed` (link-only and
      non-derivative books stay refused in `/api/books/:id/ai`).
- [ ] YouTube stays embedded via `youtube-nocookie.com`; no downloading/re-hosting third-party video
      or audio.
- [ ] AI prompts do not send more than the current turn needs.

## 6. Headers, CORS & browser checks

- [ ] `public/_headers` still has `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`,
      `Permissions-Policy`, HSTS and the strict CSP.
- [ ] If you added a new external origin (script, frame, image, connect), add only that origin to
      the CSP — never loosen to `*` or drop the directive.
- [ ] YouTube embeds (`youtube-nocookie.com`), Telegram Login Widget (`telegram.org` /
      `oauth.telegram.org`), Google/Kakao OAuth redirects, fonts and assets still load.
- [ ] CORS stays an allowlist (`worker/src/http.ts`); no wildcard, no `*.pages.dev`/`*.workers.dev`.
- [ ] Mobile (390 px) and desktop: no clipped footers/buttons or day/night regressions in the area
      you touched; screenshots of important steps for the user.

## 7. Tests & build (must pass before PR)

```sh
npm run typecheck                       # frontend tsc
npx tsc --noEmit -p worker/tsconfig.json # Worker tsc
npm run test:all                        # v5…v24 unit/static checks (includes v24-security-check)
npm run build                           # production bundle to dist/
sqlite3 :memory: < worker/migrations/<new>.sql   # or python sqlite3 — verify migration parses
```

- [ ] A new check in `tests/` (or an existing one extended) proves the fix — e.g. a rate-limit test
      for a new gate or a static assertion for headers/docs.
- [ ] If any generated file/list/snapshot describes the app (README, llms.txt, sitemap, service
      worker cache id), update it consistently.
- [ ] When static assets/assets list changes, bump the cache id in `public/sw.js` so returning PWAs
      pick up the new shell.

## 8. Release

- [ ] Open a PR with `gh pr create` (summary + test results + any migration/deploy notes). Do not
      push directly to `main`.
- [ ] Merge after checks pass; confirm `main` matches `origin/main`.
- [ ] Apply new migrations and deploy only the parts that changed:

```sh
cd worker && npx wrangler d1 migrations apply kiip-uzbek-db --remote && npx wrangler deploy
npx wrangler pages deploy dist --project-name kiip-uzbek-prep --branch main   # when front/_headers changed
```

- [ ] Live verification: `curl -sI https://iqra.useclasspilot.com/` shows the security headers and
      CSP; `/api/health` is ok; a real sign-in / AI call / YouTube embed / service worker update
      works; a rate-limited call returns `429` with `Retry-After`.
