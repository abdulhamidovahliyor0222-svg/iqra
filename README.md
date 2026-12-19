# Iqra — KIIP & TOPIK Uzbek Prep — v9

A working web app for **KIIP, TOPIK I, TOPIK II and everyday Korean**, written for Uzbek speakers
studying in Korea: a community tab, five practice sections plus the exam tracks, **two full KIIP
75-point papers**, a **25-point oral interview**, timed TOPIK mocks with **QR-verifiable certificates**,
a **printable daily and weekly workbook**, an honest score forecast, a signed-in account with a unique
`.handle`, **AI credits with referrals and BYOK**, **Day and Night mode**, real Korean audio, and an
AI tutor that can read a photographed workbook page.

**v9** adds: the app's own domain (**https://iqra.useclasspilot.com**, with the pages.dev address kept
as a second allowed origin), the **professional footer and seven written pages** behind it (Xavfsizlik,
Maxfiylik siyosati, Foydalanish shartlari, Biz haqimizda, Qanday ishlaydi, Yordam, Aloqa) with a working
**Aloqa form** that mails support without publishing an address, **real account deletion**
(`DELETE /api/account`, every D1 row and every R2 object), **Jamoa moderation** (report a post, block a
person — instantly hidden from the feed), **brute-force limits** on the password form and the 6-digit
code, an **upload allowlist**, Cloudflare Pages **security headers** and a React **ErrorBoundary**.

**Brand + Ilhom (this pass)** — the app's mark is the **Suzani knot**: a gold nuqta diamond over a
woven royal-blue and teal knot around a twelve-petal rosette. It is cut once by
`scripts/make-uzbek-logo-assets.py` into `public/iqra-logo.png` (512, transparent),
`public/icons/iqra-192.png`, `public/icons/iqra-512.png`, `public/icons/apple-touch-icon.png`
(full-bleed soft-ice card, emblem at 73 % of the height so it survives a circular launcher mask) and
`public/favicon.svg` (white squircle, emblem embedded). `<KiipLogo />` shows it in a white squircle
badge on the landing header and footer, the sidebar, auth, onboarding, settings, the certificate and
in-sheet footers; Bugun's daily progress is drawn on the badge's own edge, and the share card paints
the same badge on its canvas. **Ilhom** is the heritage layer on top: the landing section
*O‘zbekistondan Koreyaga · Ilhom* (three editorial cards — Xorazm's al-Xorazmiy and Ichan-Qal’a,
Toshkent & Farg‘ona's metro and crafts, Buxoro & Samarqand's Ibn Sino, Ulug‘bek and Navoiy — all tied
to Seoul, Busan, Incheon and Daejeon, plus Navoiy's
couplet from «Mahbub ul-Qulub»), and **Bugungi ilhom** on Bugun: one card a day from
`src/data/ilhom.ts` spanning Xorazm, Buxoro, Samarqand, Toshkent, Farg‘ona/Marg‘ilon, Andijon and
Nukus, with a breathing emblem watermark, «yana» to walk the list and one-tap share
(native share sheet, clipboard where there is none).

**v5** added: a real auth gate (Google OAuth, 6-digit email code, email + password), a five-question
**placement test** that sets the starting stage and daily goal, **answer shuffling**, **server-side
Korean TTS**, **Gemini / Upstage / OpenRouter / Workers AI routing** with image, PDF and document
understanding, a **BYOK key vault**, **Day / Night / System**, and a locked app-shell viewport.

**v7** adds: unique `.handle` IDs with live availability and a password eye toggle; **server-enforced
AI credits** (15 free turns a day, +25 per friend, unlimited with a saved API key); a
**referral program**; the **Jamoa** social circle (24-hour stories, results/notes/questions, likes,
comments, follows by `.handle`, real learners only — no seeded demo profiles); **TOPIK I / TOPIK II / general Korean
tracks** with real listening items; a fixed **printable daily & weekly workbook** that downloads as a
standalone HTML file (iOS Safari included); **QR-verifiable certificates** with a public verification
page at `?cert=`; a guided **KIIP & TOPIK registration assistant**; and a full **tablet & laptop
layout** with a fixed sidebar.

**v6** adds: every mobile layout and safe-area bug from the 2026-12-16 iPhone screenshots fixed
(**no content under headers, no last card under the tab bar, no cut-off sign-in link**), **mandatory
6-digit email verification on sign-up**, **AI Ustoz conversations** (New Chat + So'nggi suhbatlar,
stored in D1), a **real 1 GB per-user Cloudflare R2 vault** with a file manager in the control panel,
and a clean-room **Duolingo-style daily layer** — streak flame, XP, three daily quests, a
stepping-stone path and slide-up green/red answer banners (see `DUOLINGO_RE_V6.md`).

- **Live app:** https://iqra.useclasspilot.com/ (custom domain on Cloudflare Pages) ·
  https://kiip-uzbek-prep.pages.dev/ (the same deployment)
- **Live API:** https://kiip-uzbek-api.allen-ali.workers.dev (Cloudflare Worker + D1 + Workers AI)
- **Stack:** React 18 · TypeScript · Vite 6 · Tailwind 3 · `motion` · `lucide-react` ·
  Cloudflare Workers · D1 (SQLite) · Workers AI · Gemini · Upstage
- **Target:** 390 × 844 (phone) first, 1280 × 800 (desktop) second; Android Chrome, iOS Safari and
  desktop browsers alike
- **Public app:** it carries no personal data of any one learner — no names, emails, addresses or
  schools in placeholders, examples or sample answers. Every sample learner in the content is invented.

### v9 at a glance

| Area | What v9 does |
| --- | --- |
| **Domain** | `https://iqra.useclasspilot.com` is the app's address everywhere: displayed URLs, certificate QR + `verifyUrl`, referral links, mail footers, `index.html` canonical and OG tags. Both this origin and `https://kiip-uzbek-prep.pages.dev` are allowed in CORS, so either host works. |
| **OAuth return** | `GET /api/auth/google?from=<origin>` puts the start origin (base64url, allowlist-checked) inside the `state`; the callback reads it back and redirects there. A foreign origin in `state` is ignored — no open redirect. |
| **Footer** | Brand block, four link columns (Iqra · Yordam · Huquqiy · Platforma), a `Janubiy Koreya · Busan` and `HTTPS · TLS` badge, the support band, `© 2026 Iqra · South Korea`. The old footer lines (`socinet.go.kr`, `Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi`) are kept. |
| **Written pages** | Each page is also a URL — `?legal=privacy`, `?legal=terms`, `?legal=security`, `?legal=contact` open it directly, which is what App Store Connect needs for the Privacy Policy URL. One `InfoSheet` (iOS-style sheet on a phone, centred card on desktop) renders seven pages from `src/data/legal.ts`: **Xavfsizlik, Maxfiylik siyosati, Foydalanish shartlari, Biz haqimizda, Qanday ishlaydi, Yordam, Aloqa**. Opened from the footer, the sign-in screen (`auth-legal`) and `Profil va sozlamalar` (`settings-legal`). Escape, backdrop and the jump row all work; every page states when it was last reviewed. |
| **Aloqa** | The only form that leaves the product: `POST /api/contact` → `contactEmail()` → Brevo/Resend to `MAIL_FROM` with **Reply-To** the writer. No support address is published. Guards: honeypot field, 90-second gap and 6/day per IP, 10–1400 characters, allowed topic list, HTML-escaped body. A copy lands in `contact_messages` first so a send failure loses nothing. |
| **Account deletion** | `DELETE /api/account` with `{ confirm: "<the account's email>" }`: every R2 object under `users/{id}/` (register + prefix listing), then `ai_messages`, `social_comments`, `social_likes`, every table keyed by `user_id`, `social_follows`/`social_blocks` (both directions), `email_codes`, `contact_messages` by address, `social_reports` by reporter, and finally the `users` row. The dialog in Sozlamalar keeps the button disabled until the email is typed. Seeded demo accounts are refused. |
| **Moderation (Jamoa)** | `POST /api/social/report` (5 reasons + note → `social_reports`, one open report per account per 24 h), `POST /api/social/block` / `unblock` → `social_blocks`, `GET /api/social/blocks`. A block removes follows both ways and hides that person's posts, stories, comments and profile from the blocker; the feed filters in SQL, not in the client. |
| **Brute-force limits** | `auth_attempts` (D1): 10 failures / 10 min per email, 30 per IP, on `signin`, `verify-signup` and `email/verify` → `429 rate_limited` with `retryAfterMs`; a success clears the count. The 6-digit code keeps its own per-code attempt cap and hourly issue caps. |
| **Uploads** | `POST /api/files` accepts an explicit allowlist — PDF, PNG/JPG/WEBP/GIF/HEIC, TXT/CSV/MD, DOC(X)/XLS(X)/PPT(X), HWP(X), MP3/M4A/WAV/OGG/WEBM — checked by **extension and declared type** (`415 file_type_not_allowed` otherwise), 20 MB per file, 1 GB quota. Downloads carry `Content-Disposition: attachment` and `nosniff`. |
| **Headers & resilience** | `public/_headers` ships `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy` (microphone allowed — the speaking practice), HSTS and asset cache rules. `src/components/ErrorBoundary.tsx` wraps `<App />` with an Uzbek reload card and stores the last crash in `sessionStorage`. |
| **Escaping** | `src/lib/workbook.ts` exports `escapeHtml` (now escaping single quotes) and every interpolated string in the workbook document goes through it; `tests/v9-check.mjs` proves it and proves the only `dangerouslySetInnerHTML` in `src` is the generated workbook. |

Migrations: `0005_v9.sql` (`social_reports`, `social_blocks`, `contact_messages`), `0006_v9_1.sql`
(`auth_attempts`). Both applied to the live D1.

New routes: `POST /api/contact`, `DELETE /api/account`, `POST /api/social/report`,
`POST /api/social/block`, `POST /api/social/unblock`, `GET /api/social/blocks`.

Verification (all against the live deployment):

```bash
node tests/v9-check.mjs                 # escaping, workbook, one inner-HTML sink — 16 checks
npm run test:v6                         # the daily layer, unchanged — all pass
python3 scripts/v9-shots.py             # Playwright: 96 checks at 390×844 and 1280×800, 0 errors
python3 scripts/v9-account-check.py     # throws an account away: 26 checks, R2 included
```

Screenshots land in `screenshots/v9/` (`01-footer-mobile`, `02-footer-desktop`, `03-security-desktop`,
`05-footer-security`, `06-footer-privacy`, `07-footer-contact`, `08-jamoa-post-menu`, `09-jamoa-report`,
`10-jamoa-blocked`, `11-settings-legal`, `12-settings-delete`, `13-after-delete`).

Known limit: `https://iqra.useclasspilot.com/api/*` is **not** routed to the Worker — Pages answers it
with the SPA shell. The app calls the absolute `VITE_API_URL`, so this is invisible in the product;
making `/api` same-origin needs a zone-level Worker Route (or a Pages Function proxy), which the
deployment token does not have permission to create.

### v7 at a glance

| Area | What v7 does |
|---|---|
| **.handle** | `users.handle`, unique on `LOWER(handle)`, `[a-z0-9_]{3,20}`, shown as `.name`. Chosen at sign-up or later in the control panel, with `GET /api/handles/check?handle=…` answering live. Existing accounts get one on their next request. |
| **Password eye** | One clean Show/Hide control (`data-testid="password-toggle"`, `aria-label`) inside the password field, on the sign-in and sign-up form alike; `type` really switches between `password` and `text`. |
| **AI credits** | `POST /api/agent/chat` spends a turn before the model is called: 15 free turns per KST day (`ai_used_today` resets when `ai_last_reset` ≠ today), then the referral bonus in `ai_credits`. A saved BYOK key in `vault_keys` makes it unlimited and spends nothing. At zero the API answers **402** `ai_credits_exhausted` with the learner's referral code and link, and the sheet shows the link with a copy button and the BYOK hint. |
| **Referrals** | `?ref=<code_or_handle>` is kept on the device and claimed after the account is verified (or with Google); the server credits **+25 to both**, once, never to yourself (`referral_credited` guard). Link, Copy, Share and the count live in the control panel, the Jamoa rail and AI Ustoz. |
| **Jamoa** | `social_stories` (24 h), `social_posts`, `social_likes`, `social_comments`, `social_follows`. Instagram-style gradient story rings with a viewer, a post composer (result · note · question · tip), likes, inline comments and follow by `.handle`, plus a profile sheet. Only real learners appear: with no one else in the circle yet, Jamoa shows a welcoming empty state with the + Hikoya / + Post composers, a copyable `.handle` and a real `.handle` search. Migration `0007_remove_demo_social.sql` removed the old seeded demo accounts and their rows. |
| **Tracks** | `Sinov` and `Mashq` carry **KIIP · TOPIK I · TOPIK II · Umumiy koreys tili**. TOPIK items include real listening questions (the app speaks the line and hides the script), option order is permuted per sitting, and a finished mock issues a certificate. |
| **Workbook** | `Kunlik` and `Haftalik · 7 kun`; `Chop etish` prints an A4 page (one per day in weekly mode) and `HTML / PDF fayl` downloads a complete standalone `.html` with its CSS and a print button — shared through the iOS share sheet when available, downloaded otherwise. The on-screen sheet and the file come from one generator. |
| **Certificates** | `certificates` in D1, `POST /api/certificates`, `GET /api/certificates`, and a **public** `GET /api/certificates/:id`. The printable card carries a crisp SVG QR (`qrcode.react`) pointing at `…/?cert=<id>`, which opens the verification page with recipient, `.handle`, exam, score, level, date and issuer — no sign-in at all. |
| **Registration assistant** | A shared card inside `Sinov` and AI Ustoz: official links (socinet.go.kr, topik.go.kr), a step checklist with progress, the ARC/photo/fee list and copy-ready name, email and `.handle`; the final submission is always on the government site and the card says so. |
| **Desktop** | A fixed left sidebar (logo, five tabs, AI Ustoz, streak/XP/credits, profile) from 768 px, a `max-w-5xl` main area, two-column dashboards on `Bugun` and `Natija` from 1024 px, and a feed + rail layout in Jamoa. The phone keeps its floating tab bar and bottom padding. |

### v6 at a glance

| Area | What v6 does |
|---|---|
| **Phone layout** | One strict column per screen: `h-[100dvh] flex flex-col overflow-hidden`, a `shrink-0` header that never scrolls, and a single `flex-1 overflow-y-auto` body with `overscroll-behavior: none`. Headers are opaque (nothing bleeds under `Sozlamalar`), every tab ends `calc(148px + env(safe-area-inset-bottom))` above the floating tab bar, and `AuthGate` carries `calc(96px + env(safe-area-inset-bottom))` so “Hisobim bor — kirish” is never under the iOS toolbar. Changing tab returns to the top of that tab. |
| **Email verification** | `POST /api/auth/signup` creates the account with `email_verified = 0`, mails a 6-digit code (Brevo) and returns `needsVerification: true` **without a session**. `POST /api/auth/verify-signup` checks the code, sets `email_verified = 1` and only then issues the session cookie. Signing in to an unverified account answers `403 email_not_verified` (and re-sends a code), which opens the same `CodeBoxes` screen; `POST /api/auth/verify-resend` powers “Qayta yuborish”. Google and email-code sign-ins are verified by definition. |
| **AI Ustoz history** | `ai_threads` + `ai_messages` in D1. `GET/POST /api/agent/threads`, `GET/DELETE /api/agent/threads/:id`, and `POST /api/agent/chat` now takes/returns `threadId` and stores both turns, auto-titling the thread from the first message. The sheet has **+ Yangi suhbat** and **So'nggi suhbatlar** (open, switch, delete). |
| **1 GB vault** | R2 bucket `kiip-uzbek-uploads` bound as `UPLOADS`; `user_files` in D1. `GET /api/files` (list + `usedBytes`/`quotaBytes`), `POST /api/files` (multipart → R2, `413 quota_exceeded` past **1 073 741 824 bytes**, 20 MB per file), `GET /api/files/:id` (owner-checked stream), `DELETE /api/files/:id`. Files attached to AI Ustoz are also saved to the vault; the control panel shows the meter, the list, download and delete. |
| **Duolingo layer** | Streak flame + total XP in the header and the control panel; three daily quests with progress bars and XP that pay once when they fill; a stepping-stone path on `Bugun`; green/red slide-up answer banners with the reason and **Davom etish** in `Sozlar`, `Grammatika` and `Oqish`; a lesson-complete celebration with accuracy, XP and stars. `npm run test:v6` checks the maths. |
| **Control panel** | `Profil va sozlamalar` replaces the old settings scroll: editable display name (`POST /api/auth/profile`), verified-email badge, streak/XP/stage, today's quest summary, the 1 GB vault, theme, language, daily goal, audio speed, AI engine + BYOK key, retake placement, sign out. |

### v5 at a glance

| Area | What v5 does |
|---|---|
| **Auth** | A gate before the app: Google sign-in (OAuth code flow, HMAC state cookie), a 6-digit email code (10-minute TTL, hashed, single use, browser-bound, rate limited), and email + password. Session ids are `HMAC(SESSION_SECRET, token)` in D1, so a database leak cannot be replayed. When OAuth or mail is not configured the row says so in one line instead of failing after a tap. |
| **Placement** | Five questions (vocabulary, two honorifics/grammar, reading, KIIP culture) → stage 0–5 and a recommended daily goal (Core 45 / Standard 80 / Full 120). Saved to D1 (`placements`) and re-runnable from Settings. |
| **Shuffling** | Every multiple-choice set is permuted per attempt with a seeded Fisher–Yates (`src/lib/shuffle.ts`): the papers, passages, story cards, AI quizzes, the placement test and the grammar tiles. `npm run test:v5` checks the key lands on each position ≈25 % of the time. |
| **Audio** | `GET /api/tts?text=…&lang=ko` returns a real Korean MP3 (Google Translate TTS, edge-cached), played through `HTMLAudioElement` with 0.8× / 1.0× / 1.2×; the device voice is only a fallback, and the bar says which one spoke. |
| **AI** | `Gemini (3.5 Flash) → Upstage Solar Pro → OpenRouter → Workers AI`, filtered by what is configured and by the learner's own choice. Images go to Gemini as `inlineData`; **Upstage Document Parse** reads Korean PDFs and photographed worksheets first, so the answer is about the actual questions. |
| **Keys** | Learners may store their own Gemini / Upstage / OpenRouter key: tested against the provider, then sealed with AES-256-GCM under `KEY_ENCRYPTION_KEY` with the row bound by AAD to `byok:{user}:{provider}`; only the last four characters are ever read back. |
| **App shell** | `h-[100dvh]` frame, one inner scroll container, `overscroll-behavior: none`, safe-area padding for the floating tab bar — no page scroll, no blank space under the content. |
| **Theme** | Day / Night / System from one set of CSS variables (Apple HIG dark palette), applied to cards, inputs, the tab bar, sheets and every screen. |

## Cloud, AI and the connected app

The app still opens and works with no network — everything is written to `localStorage` first.
The Worker adds three things on top of that:

1. **Accounts and cross-device sync.** `POST /api/auth/signup` · `signin` · `signout`, `GET /api/auth/me`.
   Passwords are PBKDF2-SHA-256 (100 000-iteration format, 5 000 iteration cost on the Workers free
   tier, salt per user) and the session is a random 32-byte bearer token stored as its SHA-256 in
   `sessions`. `GET/POST /api/sync` moves the whole app state — SRS, mistakes, checklist, exam and oral
   runs, AI-made cards — into `user_state`, so the iPhone and the Mac show the same progress. Local
   changes push 1.6 s later; the app also pulls when it comes back to the foreground.
2. **Video AI companion** (`POST /api/video-ai`). For any `@kiip7543` unit video the Worker produces a
   Uzbek translation of the title, three study sections, six key expressions, five flashcards and a
   four-question test, and caches all of it in `video_guides` — one generation per video, every later
   open is instant and free.
3. **AI Ustoz, the connected agent** (`POST /api/agent/chat`). Every question carries `appContext`:
   the screen, tier, day, streak, today's checklist, SRS counts, the Mistake Notebook, written and oral
   scores, the Rasch forecast and the active unit. The model answers in Uzbek and may return executable
   actions — `create_flashcard`, `add_to_mistakes`, `toggle_checklist`, `set_tier`, `create_mini_quiz` —
   which the app applies to its own store immediately, so a request like *“3 ta yangi kartochka yarat”*
   really puts three cards in the SRS deck and syncs them to D1.

Both AI features say what they are: the notes are built from the unit's title and the KIIP 초급
curriculum, **not** from the video's dialogue, and the UI labels them as AI-made. The agent answers only
from `appContext`; when Workers AI is down the sheet says so and shows the app's own numbers instead.

### API

| Route | What it does |
|---|---|
| `GET /api/health` | service, D1, and which engines/secrets are configured (never the values) |
| `GET /api/auth/config` | what the login screen may offer: password, Google, email code |
| `POST /api/auth/signup` · `signin` · `signout`, `GET /api/auth/me` | account + HMAC session, placement |
| `GET /api/auth/google` · `/api/auth/google/callback` | OAuth code flow (503 with a clear code when unset) |
| `POST /api/auth/email/start` · `/api/auth/email/verify` | 6-digit code (503 `mail_not_configured` when no mail key) |
| `GET/POST /api/placement` | the placement result: stage, score, daily goal |
| `GET /api/vault/keys` · `POST`/`DELETE /api/vault/key` | BYOK keys, sealed with AES-256-GCM |
| `GET /api/tts?text=…&lang=ko` | Korean MP3, `audio/mpeg`, cached a week |
| `GET /api/sync` · `POST /api/sync` | authenticated state read / write with `updatedAt` |
| `POST /api/video-ai` | Uzbek notes, expressions, 5 flashcards, 4-question quiz (cached in D1) |
| `POST /api/agent/chat` | answer + actions, attachments (image/PDF/TXT/MD), engine used in the reply |
| `POST /api/agent/dialogue` | roleplay correction: corrected/rephrased Korean, one Uzbek reason, the partner's next line |
| `GET /api/handles/check?handle=…` | is this `.handle` free, and what is wrong with it |
| `POST /api/handle` | set or change your own `.handle` (409 when taken) |
| `GET /api/referral` · `POST /api/referral/claim` | your link and count / claim the `?ref=` kept on the device (+25 each, once) |
| `GET /api/social/feed` · `POST /api/social/stories` · `POST /api/social/posts` | the Jamoa feed, a 24-hour story, a post |
| `POST /api/social/posts/:id/like` · `GET/POST /api/social/posts/:id/comments` · `DELETE /api/social/posts/:id` | like, comments, delete your own post |
| `POST /api/social/follow` · `GET /api/social/profile/:handle` | follow by `.handle`, a profile with its posts |
| `GET/POST /api/certificates` · `GET /api/certificates/:id` | your certificates / a certificate (public, for the QR) |

### Deploy

```bash
export CLOUDFLARE_API_TOKEN=…            # from the vault; never committed
npx wrangler d1 execute kiip-uzbek-db --remote --file=worker/schema.sql
npx wrangler d1 execute kiip-uzbek-db --remote --file=worker/schema-v5.sql
# v6: email_verified + code purposes, ai_threads/ai_messages, user_files (tracked migrations)
cd worker && npx wrangler d1 migrations apply kiip-uzbek-db --remote   # 0003_v6 + 0004_v7 && cd ..
npx wrangler r2 bucket create kiip-uzbek-uploads   # once; the UPLOADS binding in worker/wrangler.toml
# Worker secrets (each optional; the app degrades with a clear answer when one is missing):
#   SESSION_SECRET          HMAC key for session ids
#   KEY_ENCRYPTION_KEY      32-byte master key for the BYOK vault
#   GEMINI_API_KEY          Gemini 3.5 Flash (vision + PDF + JSON)
#   UPSTAGE_API_KEY         Document Parse + Solar Pro
#   GOOGLE_CLIENT_ID/SECRET Google sign-in
#   BREVO_API_KEY/MAIL_FROM or RESEND_API_KEY  6-digit email codes
npx wrangler secret put SESSION_SECRET --config worker/wrangler.toml
npx wrangler deploy --config worker/wrangler.toml                   # API
npm run build                                                        # bakes VITE_API_URL from .env.production
npx wrangler pages deploy dist --project-name kiip-uzbek-prep --branch main
```

## What is inside

| Tab | What it does |
|---|---|
| **Bugun** | Tier switch (Asosiy 45 · Standart 80 · To‘liq 120 min) that rebuilds the day, ice-blue hero card with an animated completion ring and the next step, a 4–8 row checklist persisted in `localStorage`, a 14-day dot matrix, the week’s official unit video, and a printable A4 study sheet (`window.print()`). |
| **Mashq** | Seven sections: **So‘zlar** (56-word SRS deck, FSRS-style intervals inferred from response speed, `ko-KR` Web Speech audio marked *sintetik ovoz*, Latin/Kirill toggle, unit video modal), **Grammatika** (20 particle/ending tile drills with Uzbek interference diagnostics + 8 two-blank 주관식 items), **O‘qish** (6 passages, 3-peek sentence reveal that fades back after 6 s, TTS bar at 0.8× / 1.0×), **Gapirish** (real `getUserMedia` + `AudioContext` 4-bar waveform, recording playback, automatic 4-signal rubric marked *taxminiy*), **Xatolar & Madaniyat** (mistake notebook auto-filled by every wrong answer + 12 culture trap cards that re-queue inverted when missed), **Suhbat** (four chat roleplays with an AI correction on every reply, offline guidance without the Worker), **Materiallar** (all 30 official `@kiip7543` unit videos grouped by 초급1/초급2 with the `youtube-nocookie` player, plus 6 real-life reference sheets — 주민센터 서류, 근로기준법 핵심, 국경일 vs 공휴일, 쓰레기 종량제, 외국인등록증, 은행 — each row in Korean + Uzbek). |
| **Sinov** | A **100-point** paper: **Yozma 75** (two 50-item sets — *1 · 사전평가* and *2 · 중간·종합평가* with a 한국사회·문화·법·제도 block, 70-minute timer, CBT/PBT, navigator, per-section breakdown, a test-day **OMR sheet** and a weak-section list that links to the drill) + **Og‘zaki 25** (the five real task types — read aloud, text Q&A, self-introduction, picture description and culture card — each with MediaRecorder, live waveform, a mic-denial fallback, model audio to compare against, an expandable model answer with an Uzbek gloss, and a 0–5 self-score). The written and oral score combine into a **/100** total here and in **Natija**. |
| **Natija** | 1PL (Rasch) forecast with an 80 % confidence band that narrows as answers accumulate, 61/81 threshold ticks, the **100-point written + oral card**, 5-level roadmap, four skill bars (answers where there are ≥6 of them, the model otherwise), the shareable result card (1080 × 1350 PNG) and the Busan PBT watch status. |

### Score model (honest by construction)

Each item carries a Rasch difficulty `b`. Every answer — drill, SRS card, reading question, culture
trap or exam item — is stored as `{b, correct, skill}`. θ is a MAP estimate on a coarse grid with a
weak normal prior; the forecast is the expected score over the exam blueprint at that θ, and the band
is `θ ± 1.28·SE(θ)`. With no answers the UI shows a dash rather than inventing a number.

## Data

- **56 vocabulary items** (초급2 1–12과 themes) with Uzbek gloss, memory hook and an authored example.
- **20 particle/ending drills** with contrast-set distractors and one-line Uzbek diagnostics; **8 writing drills** with accepted answer variants.
- **6 passages** (notices, guides, personal texts) with sentence-level Uzbek.
- **12 culture trap cards** — 8 true/false facts verified in Phase 1 (제헌절 국경일 ≠ 공휴일 since 2008; 119 화소방 ≠ 112 경찰; 김장 2013 UNESCO; 한글 세종대왕 1443/1446).
- **100 exam items across two papers** authored for this app: *1 · 사전평가* (38 Korean MCQs + 10
  culture MCQ + 2 주관식) and *2 · 중간·종합평가* (38 Korean MCQs + 4 사회 + 2 문화 + 4 법·제도 + 2
  주관식) — both exactly 75 points. Law facts checked 2026-12-15 (근로기준법 §43·§26·§60, 출입국관리법
  §36 ①).
- **30 official unit videos** of the Ministry of Justice channel `@kiip7543`, embedded through
  `youtube-nocookie.com` using the IDs verified by oEmbed in Phase 1 — never re-hosted. The channel’s
  public video tab carries exactly these 30 (초급1 1–18과, 초급2 1–12과); it publishes no 중급 clips, so
  the library does not invent any.
- **2 oral interviews** (구술 A·B): one 45-second passage each plus four examiner questions, a model
  Korean answer and an Uzbek tip per question.
- **6 reference sheets** (주민센터 서류, 근로기준법 핵심, 국경일 vs 공휴일, 쓰레기 종량제,
  외국인등록증 & 체류, 은행 & 계좌) with a Korean term and an Uzbek explanation per row.

Nothing is copied from 견본, a textbook or a paid item bank. Textbook *themes* are referenced; the
Korean sentences and every Uzbek line were written for this project.

## Run

```bash
npm install
npm run dev        # http://localhost:5173/
npm run build      # tsc -b && vite build
npm run preview    # serves dist on :4173
npx wrangler dev --config worker/wrangler.toml   # the API locally
```

## Verification (v7)

- `npm run build` — 0 TypeScript / Vite errors (app and Worker).
- `scripts/v7-shots.py` — live, headless Chromium at **390×844** and **1280×800**: **24/24 checks,
  0 console/page errors**, screenshots in `screenshots/v7/` (five tabs, Jamoa feed and stories and
  demo labels, story viewer, like + comments, composer, TOPIK track + registrar, a listening drill,
  certificates, settings credits, daily and weekly workbook, AI Ustoz with credits and the registrar,
  auth with the password eye and live `.handle` check, desktop sidebar, desktop Jamoa with the rail,
  desktop TOPIK II, desktop Natija, and the public `?cert=` page with a rendered QR).
- `scripts/v7-flow.py` — **8/8**: a complete 20-question TOPIK I mock finishes, the certificate is
  issued with a real id, the same id verifies on a cold browser with no session, the daily workbook
  downloads as a standalone HTML file (7 264 bytes, `<!doctype html>`, `@page`, its own print button),
  and the print media query renders one clean A4 sheet.
- Live API checks with throwaway accounts: `.handle` auto-assignment and format refusals, 409 on a
  taken handle, referral claim crediting +25 to both sides and refusing a second claim and a
  self-claim, feed/post/like/comment/follow/profile, certificate issue + public read + 404, and the
  AI allowance: 402 at zero, BYOK unlimited returning an answer without spending a turn.
- `npm run test:v6` — the 43 v5/v6 assertions still pass.

## Verification (v5)

- `npm run build` — 0 TypeScript / Vite errors.
- `npm run test:v6` (`tests/v5-check.mjs` + `tests/v6-check.mjs`) — 27 v5 assertions plus 16 v6 ones:
  XP per card and per answer, a quest paying once and never twice, bars clamping at their target, the
  `paid`/`done` distinction, and the streak across consecutive, rest and missed days.
- `npm run test:v5` (`tests/v5-check.mjs`) — 27 assertions against the real modules: the shuffled key
  lands on positions 0–3 within 3 % of 25 % each over 20 000 seeds, the same seed is deterministic, the
  authored paper really was key-first (37/48 and 26/48) and no longer is after shuffling; the TTS
  chunker never exceeds the route limit and drops no text; the placement mapping is monotonic.
- `scripts/v5-shots.py` — live, headless Chromium, 390×844 and 1280×800, Day and Night: **27/27 checks,
  0 console errors**, screenshots `v5-01-auth.png` … `v5-07c-desktop-light.png` in `screenshots/`
  (auth gate, placement test and result, Bugun light/dark, shuffled grammar tiles, the same paper
  question on two attempts with a different option order, AI Ustoz with an image attachment and its
  engine badges, Settings day/night, word-card audio, desktop).
- API checks against the live Worker: `/api/tts` → 200 `audio/mpeg` (10 368 bytes for 안녕하세요, decoded
  by Chromium: 1.30 s), `POST /api/agent/chat` with a Korean PDF → `document-parse: 1/1` then an Uzbek
  answer from Solar Pro and from Gemini, image attachment → `vision: true`.

## Verification (v4)

- `npm run build` — 0 TypeScript / Vite errors.
- `scripts/shoot.py` — headless Chromium at 390×844 and 1280×800: Bugun → **stories deck** →
  **audio mini-player** → **dialogue roleplay with the AI correction** → all seven sections (including
  Materiallar) → the **five oral tasks** (scored) → Sinov (all 50 items answered) → the **OMR sheet and
  weak sections** → Natija (result card) → the paper sheet → **AI Ustoz** → **AI video notes and test** →
  the cloud sheet: **0 console errors, 0 page errors, 0 horizontal overflow**, 78 screenshots in
  `screenshots/`, including `10-audio-player.png`, `11-kakao-dialogue.png`, `12-ig-stories.png`,
  `13-omr-oral5.png`, `13b-oral5.png` and `04c2-oral-picture.png`.
- `scripts/tests.py` — 83 behaviour assertions against the **live** site (the mobile pass at 390×844
  and a shorter desktop pass at 1280×800), the Worker included
  (persistence, SRS advance, Uzbek diagnostics, peek budget, mic fallback, video embed, navigator,
  grading, forecast, print sheet, set 2 paper, the five oral tasks, 100-point total, materials library,
  **agent context + a real `create_flashcard` run, AI card landing in the deck, video AI notes and quiz,
  cloud sign-in sheet**, **mini-player auto-advance/speed/hide-under-modal, dialogue chips + AI
  correction + bilingual toggle, stories seen state, resume hero, video speed + expression cards,
  OMR + weak-section jump, result-card download**, plus the desktop pass): **83/83**.
- `screenshots/06-kunlik-varaq.pdf` — the A4 print output, one page.

## Notes and limits

- Audio in v5 is a real Korean MP3 from `GET /api/tts` (the browser's own voice is the fallback, and the
  bar says which one is speaking). Official KIIP MP3s are still gated behind a K-center login, so
  shadowing uses TTS.
- Pronunciation in the speaking rubric is fixed at 70 % by design — there is no pronunciation model,
  so the screen says *taxminiy* instead of faking a score. The oral interview is scored by the learner
  against a published 0–5 rubric and says *o‘z bahoyingiz*: examiners grade in person.
- Oral recordings stay in the browser (`blob:` URLs); nothing is uploaded.
- Progress lives in `localStorage` first; a signed-in account also syncs it to D1. Google sign-in and
  6-digit email codes need `GOOGLE_CLIENT_ID`/`SECRET` and a mail key, which this deployment does not
  have yet — the login screen states that and keeps email + password as the way in. Two devices that both
  edit offline resolve by `updatedAt` (the newer state wins) — there is no field-level merge yet.
- Workers AI and D1 run on the free tier (10 000 neurons and 5 M reads a day). A brand-new video
  companion takes ~20 s the first time; the agent answers in 3–5 s. If the day's allowance runs out the
  app says so and keeps working offline.
- PBKDF2 runs at 5 000 iterations because the Workers free tier caps CPU at 10 ms per request; the
  hash format stores the iteration count, so it can be raised on a paid plan without breaking accounts.
- The AI notes and quiz are a study aid, not the video's transcript, and the screen says so.
- This is an unofficial study aid: *norasmiy mashq — rasmiy imtihon emas*.

## v13 — Oʻzbekcha / English, 0–100% tracks, Video Studio, web-connected AI Ustoz

- **Interface language.** Every screen renders in `uz` or `en`. `src/lib/i18n.ts` is a renderer-level
  pass: a dictionary of 2 300+ phrases (`src/data/en/*.ts`) applied to text nodes, placeholders and
  aria-labels, plus a MutationObserver for anything that appears later. The landing header carries the
  switch (`Oʻzbekcha / English`), the choice is kept in the store and localStorage, and Settings →
  Interfeys tili switches it at any time. Korean learning content is never touched.
- **Tracks.** General Korean, TOPIK I & II and KIIP, each from 0% — seven Hangul lessons
  (`src/data/hangul.ts`, `src/screens/Boshlash.tsx`) — to 100%. The chosen track focuses Bugun,
  Mashq, Sinov, Materiallar and Natija (`src/data/tracks.ts`).
- **Video Studio.** 25 verified YouTube lessons in `src/data/videoStudio.ts`: 18 taught in Uzbek
  (Ibrat Farzandlari, Yun Korean TOPIK) and 7 taught in English (Talk To Me In Korean, GO! Billy
  Korean). Each has key points, per-video notes synced to the account, a flashcard deck and a quiz.
  The list puts the lessons in the learner's interface language first; a filter pins one language.
- **Docked player.** `src/lib/studioPlayer.ts` + `src/components/StudioPlayer.tsx`: the single
  iframe lives in normal document flow inside the Video Studio lesson and shrinks to a hidden holder
  while docked, so it never detaches on iOS scroll and leaving the studio still docks it as a bottom
  bar (play/pause, expand, ×) instead of stopping playback. `navigator.mediaSession` carries the
  title, artist and transport buttons.
- **AI Ustoz.** The worker carries the whole app map (`worker/src/knowledge.ts`), answers in the
  learner's interface language, and searches the live web (`worker/src/websearch.ts`: DuckDuckGo +
  Wikipedia, with a grounded Gemini `google_search` call when those return nothing) and returns the
  pages it used as sources.

Checks: `npm run test:all` (v5, v6, v9, v12, v13 — 60 v13 assertions) and
`python3 scripts/v13-live-check.py --phase all` against the deployed site.

## v17 — Video Studio scroll fix, legal Screen-Off Audio, Deep AI Study Pack

- **In-flow YouTube player.** The Video Studio lesson renders the 16:9 iframe in normal document
  flow (`relative mt-3 w-full aspect-video rounded-2xl overflow-hidden bg-black`) with no fixed /
  sticky / transformed wrapper and no gray placeholder box. Scrolling moves the video with the page;
  `Asosiy nuqtalar`, `Kartochkalar` and `Videodan keyin test` are never covered. Docking keeps the
  same iframe DOM node alive (`VideoStudio` stays mounted hidden while a lesson plays in the dock).
- **Screen-Off Audio (100 % legal).** The `🎧 Fon rejimida tinglash` / `🎧 Listen with Screen Off`
  button under the player builds a spoken lesson briefing from the lesson's own title, key points
  and flashcards and plays it through Iqra's `/api/tts` MP3 route in one HTML5 `<audio>` element —
  never YouTube audio. `navigator.audioSession.type = 'playback'` plus Media Session metadata
  (`artist: 'Iqra'`, `/icons/icon-512.png`) and play / pause / seekbackward / seekforward /
  previoustrack / nexttrack handlers keep it running on a locked iPhone. Uzbek lines use a Turkish
  voice after a phonetic letter map (`o‘→ö, g‘→ğ, sh→ş, ch→ç, j→c, x→h, q→k, w→v`) because Google
  translate-tts has no Uzbek voice. Audio Studio and its dock share the same lock-screen contract.
- **Deep AI Study Pack.** `⚡ AI Xulosa` (`POST /api/studio/pack`) uses Gemini
  (`env.GEMINI_MODEL`, default `gemini-3.5-flash-lite`) to build comprehensive notes (grammar
  patterns, usage rules, culture tips, example sentences), Key Subtitles / Dialogue Highlights, 8+
  new Korean flashcards appended to the lesson deck, and 5+ four-option quiz questions with
  explanations appended to `Videodan keyin test`. Packs are cached in D1 `studio_packs` per
  `(video_id, lang)` for 30 days (repeat taps are instant) and in the browser per `(video, lang)`.
- Checks: `npm run test:v17` (unit) and `python3 scripts/video-studio-check.py --url <url> --local`
  (or `--token <session>` for the live app) at 390×844 cover scroll flow, Screen-Off Audio, lock-screen
  metadata and the Deep AI Study Pack.
