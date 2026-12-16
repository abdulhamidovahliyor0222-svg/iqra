# KIIP Uzbek Prep — v6

A working web app for **KIIP** preparation, written for Uzbek speakers studying in Korea: four tabs,
seven Mashq sections, **two full 75-point papers**, a **25-point oral interview in the five real task
types**, an honest score forecast, a signed-in account, **Day and Night mode**, real Korean audio, and
an AI tutor that can read a photographed workbook page.

**v5** added: a real auth gate (Google OAuth, 6-digit email code, email + password), a five-question
**placement test** that sets the starting stage and daily goal, **answer shuffling**, **server-side
Korean TTS**, **Gemini / Upstage / OpenRouter / Workers AI routing** with image, PDF and document
understanding, a **BYOK key vault**, **Day / Night / System**, and a locked app-shell viewport.

**v6** adds: every mobile layout and safe-area bug from the 2026-12-16 iPhone screenshots fixed
(**no content under headers, no last card under the tab bar, no cut-off sign-in link**), **mandatory
6-digit email verification on sign-up**, **AI Ustoz conversations** (New Chat + So'nggi suhbatlar,
stored in D1), a **real 1 GB per-user Cloudflare R2 vault** with a file manager in the control panel,
and a clean-room **Duolingo-style daily layer** — streak flame, XP, three daily quests, a
stepping-stone path and slide-up green/red answer banners (see `DUOLINGO_RE_V6.md`).

- **Live app:** https://kiip-uzbek-prep.pages.dev/ (Cloudflare Pages)
- **Live API:** https://kiip-uzbek-api.allen-ali.workers.dev (Cloudflare Worker + D1 + Workers AI)
- **Stack:** React 18 · TypeScript · Vite 6 · Tailwind 3 · `motion` · `lucide-react` ·
  Cloudflare Workers · D1 (SQLite) · Workers AI · Gemini · Upstage
- **Target:** 390 × 844 (phone) first, 1280 × 800 (desktop) second; Android Chrome, iOS Safari and
  desktop browsers alike
- **Public app:** it carries no personal data of any one learner — no names, emails, addresses or
  schools in placeholders, examples or sample answers. Every sample learner in the content is invented.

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

### Deploy

```bash
export CLOUDFLARE_API_TOKEN=…            # from the vault; never committed
npx wrangler d1 execute kiip-uzbek-db --remote --file=worker/schema.sql
npx wrangler d1 execute kiip-uzbek-db --remote --file=worker/schema-v5.sql
# v6: email_verified + code purposes, ai_threads/ai_messages, user_files (tracked migrations)
cd worker && npx wrangler d1 migrations apply kiip-uzbek-db --remote && cd ..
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
