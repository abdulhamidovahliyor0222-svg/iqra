<div align="center">

<img src="public/icons/iqra-512.png" alt="Iqra logo — Uzbek Suzani knot with a gold nuqta" width="112" />

# Iqra

**Korean, KIIP & TOPIK — in one official-grade study platform for Uzbek speakers**

[![Live app](https://img.shields.io/badge/Live-iqra.useclasspilot.com-1E6F73?style=for-the-badge&logo=cloudflare&logoColor=white)](https://iqra.useclasspilot.com)
[![Telegram bot](https://img.shields.io/badge/Telegram-@iqra__uz__bot-229ED9?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/iqra_uz_bot)
![CI](https://img.shields.io/badge/CI-typecheck%20·%20tests%20·%20build-2E7D32?style=for-the-badge&logo=githubactions&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-C9A227?style=for-the-badge)](LICENSE)

</div>

<br />

![Iqra landing page](docs/screenshots/landing-en-light-1440.png)

---

## The problem

Every year tens of thousands of Uzbek students, workers and families arrive in South Korea. To
stay, work or study they need Korean — and for long-term residence and citizenship the **KIIP**
(사회통합프로그램) exam, for university and jobs the **TOPIK I / II** exam. The official textbooks
and classroom lessons are in Korean; the best preparation apps are built for English, Japanese or
Chinese speakers. Uzbek learners end up studying in a language they only half know, translating
vocabulary by hand, and heading into a **100-point exam** (75 written + 25 oral) without ever
practising the real format.

**Iqra** closes that gap: a mobile-first, installable web app that teaches Korean **from Uzbek**
(and English, 100 % switchable), simulates the real KIIP and TOPIK exams, coaches the oral
interview and writing, and adds the daily habit loops — streaks, XP, quests, friends, certificates —
that make people come back.

> **Live:** <https://iqra.useclasspilot.com> · **Telegram:** [@iqra_uz_bot](https://t.me/iqra_uz_bot)
> Works on iPhone, Android, Mac and Windows as a PWA — no App Store or Play Store needed.

---

## Screenshots

<table>
<tr>
<td align="center" width="25%"><img src="docs/screenshots/bugun-390.png" alt="Today — daily plan" /><br /><sub><b>Bugun</b> — goal-tailored daily plan, KIIP D-Day banner</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/mashq-390.png" alt="Practice hub" /><br /><sub><b>Mashq</b> — practice hub, strictly on one track</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/sinov-390.png" alt="KIIP written exam" /><br /><sub><b>Sinov</b> — full 75-point KIIP written exam</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/natija-overview-390.png" alt="Results" /><br /><sub><b>Natija</b> — score forecast, skills, trophies</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/sinov-ogzaki-390.png" alt="Gap calculator and oral rubric coach" /><br /><sub>81/85 gap calculator + 3/5 vs 5/5 oral rubric coach</sub></td>
<td align="center"><img src="docs/screenshots/video-studio-390.png" alt="Video Studio" /><br /><sub><b>Video Studio</b> — verified lessons in UZ / EN</sub></td>
<td align="center"><img src="docs/screenshots/audio-studio-390.png" alt="Audio Studio" /><br /><sub><b>Audio Studio</b> — lock-screen playback + mini-player</sub></td>
<td align="center"><img src="docs/screenshots/ai-ustoz-390.png" alt="AI Ustoz" /><br /><sub><b>AI Ustoz</b> — tutor with Google Search grounding</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/settings-390.png" alt="Settings" /><br /><sub><b>Settings</b> — Apple-style accordion</sub></td>
<td align="center"><img src="docs/screenshots/natija-trophies-390.png" alt="Trophies and certificates" /><br /><sub><b>Trophies</b> — 3D emblems + QR certificates</sub></td>
<td align="center"><img src="docs/screenshots/natija-roadmap-390.png" alt="Roadmap" /><br /><sub><b>Roadmap</b> — 0 % → 100 % journey</sub></td>
<td align="center"><img src="docs/screenshots/bugun-en-390.png" alt="English interface" /><br /><sub>English interface — 100 % switchable</sub></td>
</tr>
</table>

<table>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/bugun-dark-390.png" alt="Bugun — Night theme" /><br /><sub>Night — Soft Obsidian &amp; Muted Turquoise</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/bugun-820.png" alt="Tablet layout" /><br /><sub>Tablet — 820 × 1180</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/bugun-1440.png" alt="Desktop layout" /><br /><sub>Desktop — sidebar + two-column Today</sub></td>
</tr>
</table>

More in [`docs/screenshots/`](docs/screenshots) — every shot is of the live app; all example
learners shown (Sardor, Aziza, Jasur, Madina, Dilnoza, Oybek) are invented personas.

---

## What it does

### 🎯 Exam-true preparation

| | |
|---|---|
| **KIIP 100-point mock** | Two full sets: a 50-question, 70-minute written paper (75 pts: 어휘 10 · 문법 10 · 읽기 12 · 한국사회 6 · 한국문화 10 · 쓰기 2) with CBT (numbered palette + timer) and PBT (OMR sheet) modes, plus the **25-point oral interview** — 5 real task types (read aloud, Q&A on a text, about myself, picture description, culture card) with microphone recording, model voice and self-scoring. |
| **Oral Rubric Coach** | Side-by-side **3/5 "adequate" vs 5/5 "near-native"** model answers for each task, with the grammar that lifts an answer a level (간접화법, connective endings, formal register). |
| **81/85 Level-5 Gap Calculator** | Type written + oral points → live total, pass-line status and exactly what is still missing; the **oral < 3 → Level 0 override** is built in. |
| **TOPIK I & II** | Timed mock exams, 6-question weak-type drills, TOPIK II writing prompts (Q51–54) with AI inline correction, and real listening items. |
| **Official registration assistant** | Step-by-step KIIP / TOPIK application checklists for `socinet.go.kr` and `topik.go.kr`, document list, copy-ready profile fields — and a clear statement that the final application happens only on the official government sites. |
| **Busan KIIP guide** | Nam-gu institutions, phone numbers and the 2027 KIIP Round 1 calendar on a live **D-Day banner** (registration 22–26 Dec 2026, test 9 Jan 2027, 4,175 seats, 15 sites, ₩38,000). |
| **Official Textbook Map** | KIIP levels 0–5 mapped to the official 사회통합프로그램 한국어와 한국문화 books, hours and themes. |

### 📚 Learn, practice, repeat

- **Bugun (Today)** — one clear primary action, a daily plan that is re-cut for the chosen
  **daily goal (45 / 80 / 120 min)** and **single track (General · TOPIK · KIIP)**, today's video
  lesson, a 5-question **Quiz Battle**, an audio lesson card, the 7-day XP infographic and a daily
  heritage card from **Ilhom** (Khorezm to Seoul — al-Khwarizmi, Ibn Sino, Ulug'bek, Navoiy).
- **Mashq (Practice)** — SRS word cards (56 words, 1·3·7·14·30 ladder), 20 particle + 8 writing
  grammar drills, 6 reading passages with TTS and 3 "peeks", speaking analyzer (pace & pause),
  4 chat role-plays with AI corrections, mistake notebook, **8 Life-in-Korea micro-tracks**,
  writing coach, 60-second typing sprint.
- **Video Studio** — **38 verified YouTube lessons** (18 taught in Uzbek: Ibrat Farzandlari, KIIP,
  TOPIK; 20 taught in English: TTMIK, GO! Billy Korean, KIIP English, TOPIK GUIDE…). Strict
  language matching: the English interface never shows an Uzbek video and vice versa. Each lesson
  flows **Player → Key Points → Notes & AI Summary → Flashcards → Quiz**; **⚡ AI Xulosa** turns the
  lesson into a full study pack (key subtitles, grammar patterns, usage rules, culture tips, cards,
  quiz) in the active language. No screen-off audio, no scroll overlap.
- **Audio Studio** — 16 bilingual audio lessons that keep playing on a **locked phone** via
  `navigator.mediaSession` and dock into a persistent Spotify-style **mini-player**.
- **Ilhom (Inspiration)** — Uzbek heritage & motivation layer across all regions, woven into both
  the landing page and the daily routine.

### 🏆 Motivation, community & AI

- **Natija (Results)** — compact score hero with forecast range, 2×3 skill grid, **Overview ·
  Trophies · Roadmap** switcher, mistake notebook, five animated 3D achievement emblems and
  **printable QR-verified certificates** (verify any ID publicly at `?cert=`).
- **Jamoa (Community)** — 24-hour stories, results/notes posts with likes, comments, follows by
  `.handle`, a speaking leaderboard, report & block. Real accounts only — no seeded demo profiles
  for signed-in users.
- **AI Ustoz** — a ChatGPT/Claude-style tutor in a bottom sheet: streaming answers, **Google Search
  grounding** for open-web questions, photo/PDF upload, a slide-over **Recent Chats** drawer with
  per-chat delete, multi-engine routing (Gemini → Upstage Solar → Workers AI) and a **bring-your-own-key**
  vault for unlimited use. Free accounts get 15 turns a day, +25 per invited friend.
- **One account per person** — Google, KakaoTalk, Telegram and email sign-ins all land on the same
  `user_id` (`user_identities`); Telegram bot notifications via `@iqra_uz_bot`.
- **KIIP & TOPIK newsletter** — `/news` in `@iqra_uz_bot` (and the 📰 button inside ⏱️ KIIP Sinov)
  shows verified 2027 KIIP/TOPIK registration and exam dates with live KST D-day countdowns and
  track/stage-matched book picks; a daily 09:00 KST (`0 0 * * *` UTC) cron sends opening-day and
  closing-tomorrow alerts plus a Monday digest to opted-in learners (deduplicated in D1
  `newsletter_sends`, 1-tap unsubscribe).
- **Apple-HIG design system** — Warm Paper & Sage Teal by day, Soft Obsidian & Muted Turquoise by
  night, AA contrast in both themes, spring motion, a floating glass dock, full phone → tablet →
  laptop layout, and a complete **Oʻzbekcha / English** interface.

---

## Architecture

```mermaid
flowchart LR
    U[Learner — iPhone / Android / Mac / Windows<br/>PWA · installable · offline shell] --> CF["Cloudflare Pages<br/>iqra.useclasspilot.com<br/>React 18 · TypeScript · Vite · Tailwind · motion"]
    CF -->|/api/* JSON + SSE| W["Cloudflare Worker<br/>kiip-uzbek-api"]
    W --> D1[(Cloudflare D1<br/>kiip-uzbek-db)]
    W --> R2[(Cloudflare R2<br/>kiip-uzbek-uploads<br/>1 GB / account)]
    W --> AI["Workers AI<br/>Llama 3.3 70B"]
    W --> G["Google Gemini<br/>gemini-3.5-flash-lite<br/>+ Google Search grounding"]
    W --> UP["Upstage<br/>document-parse · solar-pro-4"]
    W --> TTS["Edge Neural TTS<br/>uz-UZ-SardorNeural · ko · en"]
    W --> B["Brevo — 6-digit email codes"]
    W --> O["Google · KakaoTalk · Telegram OAuth"]
    W --> TG["@iqra_uz_bot<br/>Telegram bot"]
```

### Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, TypeScript 5.6, Vite 6, Tailwind CSS 3, `motion` (Framer Motion), `lucide-react`, `qrcode.react`, Inter + Noto Sans KR (bundled via `@fontsource`) |
| **App shell** | PWA — manifest, service worker (network-first navigation, cached shell), installable on iOS / Android / Mac / Windows, full-screen viewport, safe-area aware |
| **Audio** | `navigator.mediaSession` + `audioSession.type='playback'` lock-screen controls, persistent mini-player, Web Speech API for speaking practice |
| **Backend** | Cloudflare Workers (TypeScript), streamed SSE for AI replies |
| **Data** | Cloudflare D1 (SQLite) — users, identities, sessions, placements, state sync, AI threads, social graph, certificates, files metadata, auth-attempt limits; Cloudflare R2 — 1 GB file vault per account |
| **AI** | Google Gemini `gemini-3.5-flash-lite` (multimodal + **Google Search grounding**), Upstage `document-parse` + `solar-pro-4`, Cloudflare Workers AI `llama-3.3-70b` fallback; per-user BYOK vault (AES-GCM) |
| **Speech** | Edge Neural TTS (`uz-UZ-SardorNeural` for Uzbek, neural Korean & English voices with Google TTS fallback), cached at the edge / R2 |
| **Auth** | Google OAuth 2.0, KakaoTalk OAuth (Iqra app), Telegram Login via `@iqra_uz_bot`, 6-digit email codes (Brevo), email + password (PBKDF2-SHA-256), offline guest mode |
| **Source control & CI** | GitHub, GitHub Actions (`npm ci → typecheck → test:all → build`), MIT License |
| **QA** | 8 Node test suites (400+ assertions), Playwright live QA scripts covering every screen × UZ/EN × Day/Night × 3 tracks × 390 / 820 / 1440 |

### Repository layout

```
src/                     React app
  screens/               Landing, Auth, Onboarding, Bugun, Mashq, Sinov, WrittenExam,
                         OralExam, Natija, Jamoa, Settings, AudioStudio, Materiallar, …
  components/            VideoStudio, AgentSheet (AI Ustoz), MiniPlayer, OralRubricCoach,
                         GapCalculator, TextbookMap, KiipDdayBanner, CertificateCard, ui kit
  data/                  vocab, grammar, passages, speaking, microTracks, videoStudio,
                         audioLessons, oral, oralRubric, textbooks, exam sets, kiip2027 …
  data/en*               Oʻzbekcha → English dictionary (applied live by the i18n renderer pass)
  lib/                   api, store, i18n, theme, audioStudio, mediaSession, plans, score,
                         speech, studioPlayer, audio(equence), workbook, install, hints …
  index.css              Day & Night design tokens + component classes
worker/                  Cloudflare Worker (kiip-uzbek-api)
  src/                   index (router), auth, ai, tts, mail, lib, …
  migrations/            D1 schema migrations
  wrangler.toml          D1 kiip-uzbek-db · R2 kiip-uzbek-uploads · Workers AI · daily 09:00 KST cron
public/                  manifest, service worker, icons, launch films, badges, OG image
scripts/                 overnight-qa.py (full-app Playwright QA), v18-live-check.py, portfolio-shots.py, i18n tools
tests/                   9 suites: v5, v6, v9, v12, v13, v14, v16, v17, v19 (+ v18 behaviour checks)
docs/screenshots/        Live app screenshots used in this README
```

### API highlights (`kiip-uzbek-api`)

- `POST /api/auth/*` — Google, Kakao, Telegram login / link, email-code sign-up & sign-in, password
  sign-in, `GET /api/auth/me`, config-driven provider detection.
- `POST /api/sync` · `GET /api/sync` — per-account progress sync (study state, XP, streak, plan).
- `POST /api/agent/chat` (SSE) · `GET/DELETE /api/agent/conversations/:id` — AI Ustoz with search
  grounding, uploads and per-user chat history.
- `POST /api/studio/pack` — lesson → Deep AI Study Pack (in the lesson's language).
- `GET /api/tts` — neural TTS for Uzbek / Korean / English with edge cache.
- `POST /api/files` · `GET/DELETE /api/files/:id` — 1 GB R2 vault with allowlist + quota.
- `/api/social/*` — Jamoa posts, stories, likes, comments, follows, leaderboard, reports, blocks.
- `POST /api/certificates` · `GET /api/certificates/verify/:id` — QR-verifiable certificates.
- `DELETE /api/account` — full data deletion (D1 rows + R2 objects).
- `GET /health` — liveness and capability probe.

---

## Quality & verification

- **`npm run test:all`** — 8 suites, 400+ assertions: auth & money rules, i18n dictionary, Video
  Studio language matching, AI Ustoz endpoints, Results redesign, daily-goal logic (45/80/120 never
  snaps back), TTS voices, security headers, clean-room rules.
- **`scripts/overnight-qa.py`** — Playwright QA on the live site: landing (hero, features, showcase,
  Jamoa, Ilhom, footer, legal sheets, launch film), auth (Google/KakaoTalk/Telegram redirects,
  email code, offline guest), every app tab, sub-screen, overlay and modal across
  **UZ / EN × Day / Night × General / TOPIK / KIIP × 390×844 / 820×1180 / 1440×900**, with
  horizontal-overflow, footer-overlap checks and a WCAG AA contrast scan in both themes.
- **`scripts/v18-live-check.py`** — 83 live checks: Video Studio (no screen-off audio, zero scroll
  overlap, strict EN/UZ video + AI pack), AI Ustoz (1-row 52 px header, drawer + delete, scoped
  `DELETE`, live Google Search sources), Results tab, English footer copy.
- **Accessibility** — WCAG AA contrast in Day & Night (dark-mode bright fills carry dark ink),
  44 px+ tap targets, keyboard-operable dialogs (Escape closes sheets, quiz battle, AI Ustoz),
  `aria-label`s in both languages, visible focus rings.
- **Languages** — every screen is 100 % Uzbek or 100 % English via one dictionary + renderer pass;
  the live QA sweeps fail on any untranslated Uzbek word in English mode.

---

## Privacy, security & honest claims

- **Public = no personal data.** The app, its demo personas and this repository carry no real
  learner's name, email, phone or student ID. Example learners are invented.
- **Security by design:** PBKDF2-SHA-256 passwords, HMAC-hashed session tokens, per-user scoping on
  every query, brute-force limits and D1 rate limits on paid endpoints, upload allowlist, encrypted
  BYOK keys, strict security headers with a tight CSP, full account deletion. See
  [`SECURITY.md`](SECURITY.md) for the policy and how to report a vulnerability privately, and the
  engineering guides in [`docs/security/`](docs/security/) — [AUTH](docs/security/AUTH.md),
  [DATA_SECURITY](docs/security/DATA_SECURITY.md), [THREAT_MODEL](docs/security/THREAT_MODEL.md),
  [SECURITY_CHECKLIST](docs/security/SECURITY_CHECKLIST.md).
- **Honest scope:** KIIP and TOPIK are official exams administered on `socinet.go.kr` and
  `topik.go.kr`. Iqra is an independent study platform — it helps learners prepare and register,
  and never claims affiliation with the government or exam bodies.
- **Original work:** all code, copy, illustrations and practice data are original. Public
  behaviour of reference products was studied clean-room (see [`CLEANROOM_TEARDOWN_V4.md`](CLEANROOM_TEARDOWN_V4.md),
  [`DUOLINGO_RE_V6.md`](DUOLINGO_RE_V6.md)); no third-party assets, screens or content are reused.
  YouTube lessons are embedded from their authors' official channels through `youtube-nocookie`.

---

## Local development

```bash
# 1 · install & run the web app (http://localhost:5173)
npm ci
npm run dev

# 2 · checks
npm run typecheck      # tsc -b --force
npm run test:all       # all v5–v24 check suites (includes v24 security/hardening checks)
npm run build          # production bundle → dist/

# 3 · optional: worker + database
cd worker && npx wrangler d1 migrations apply kiip-uzbek-db --remote && npx wrangler deploy
npx wrangler pages deploy dist --project-name kiip-uzbek-prep --branch main
```

The frontend reads the API base URL from `.env.production` (`VITE_API_URL`). With no API reachable
the app opens in offline guest mode. Worker secrets (Google / Kakao OAuth, Brevo, Gemini, Upstage,
Telegram bot token) live in Cloudflare Worker secrets — never in the repository.

Live Playwright QA (optional, creates & deletes throwaway D1 test accounts):

```bash
python3 scripts/overnight-qa.py --quick      # or --only=landing|sheets|app|overlays|extras
python3 scripts/v18-live-check.py
python3 scripts/portfolio-shots.py           # refresh docs/screenshots
```

---

## Roadmap

- Room-code **Word Battle** and picture dictionary
- TOPIK II Q51–54 writing templates and K-drama listening snippets
- Native Hangul stroke tracing
- More KIIP sets and oral tasks; teacher/classroom dashboards

---

## License & contributing

- **License:** [MIT](LICENSE)
- **Contributing:** see [`CONTRIBUTING.md`](CONTRIBUTING.md) — no personal data, no secrets, original work only.
- **Security:** report privately via [GitHub Security Advisories](https://github.com/akhliyor/iqra/security/advisories/new) — see [`SECURITY.md`](SECURITY.md).

<div align="center"><sub>© 2026 Iqra · Busan, South Korea · Built for learners who speak Uzbek — and for everyone learning Korean.</sub></div>
