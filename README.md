# KIIP Uzbek Prep — 100-point exam build

A working web app for **KIIP** preparation, built for an Uzbek learner living in Busan.
Four tabs, six Mashq sections, **two full 75-point papers**, a **25-point live oral interview** and an
honest score forecast — all driven by real interaction, persisted on the device, with no dead buttons.

- **Live app:** https://kiip-uzbek-prep.pages.dev/ (Cloudflare Pages)
- **Live API:** https://kiip-uzbek-api.allen-ali.workers.dev (Cloudflare Worker + D1 + Workers AI)
- **Repo:** https://github.com/abdulhamidovahliyor0222-svg/kiip-uzbek-prep
- **Stack:** React 18 · TypeScript · Vite 6 · Tailwind 3 · `motion` · `lucide-react`
  · Cloudflare Workers · D1 (SQLite) · Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)
- **Target:** 390 × 844 (iPhone 14 Pro) first, 1280 × 800 desktop second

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
| `GET /api/health` | service, D1 and AI binding status |
| `POST /api/auth/signup` · `signin` · `signout`, `GET /api/auth/me` | account + bearer session |
| `GET /api/sync` · `POST /api/sync` | authenticated state read / write with `updatedAt` |
| `POST /api/video-ai` | Uzbek notes, expressions, 5 flashcards, 4-question quiz (cached in D1) |
| `POST /api/agent/chat` | answer + actions, history in `agent_history` when signed in |

### Deploy

```bash
export CLOUDFLARE_API_TOKEN=…            # from the vault; never committed
npx wrangler d1 execute kiip-uzbek-db --remote --file=worker/schema.sql
npx wrangler deploy --config worker/wrangler.toml                   # API
npm run build                                                        # bakes VITE_API_URL from .env.production
npx wrangler pages deploy dist --project-name kiip-uzbek-prep --branch main
```

## What is inside

| Tab | What it does |
|---|---|
| **Bugun** | Tier switch (Asosiy 45 · Standart 80 · To‘liq 120 min) that rebuilds the day, ice-blue hero card with an animated completion ring and the next step, a 4–8 row checklist persisted in `localStorage`, a 14-day dot matrix, the week’s official unit video, and a printable A4 study sheet (`window.print()`). |
| **Mashq** | Six sections: **So‘zlar** (56-word SRS deck, FSRS-style intervals inferred from response speed, `ko-KR` Web Speech audio marked *sintetik ovoz*, Latin/Kirill toggle, unit video modal), **Grammatika** (20 particle/ending tile drills with Uzbek interference diagnostics + 8 two-blank 주관식 items), **O‘qish** (6 passages, 3-peek sentence reveal that fades back after 6 s, TTS bar at 0.8× / 1.0×), **Gapirish** (real `getUserMedia` + `AudioContext` 4-bar waveform, recording playback, automatic 4-signal rubric marked *taxminiy*), **Xatolar & Madaniyat** (mistake notebook auto-filled by every wrong answer + 12 culture trap cards that re-queue inverted when missed), **Materiallar** (all 30 official `@kiip7543` unit videos grouped by 초급1/초급2 with the `youtube-nocookie` player, plus 6 real-life reference sheets — 주민센터 서류, 근로기준법 핵심, 국경일 vs 공휴일, 쓰레기 종량제, 외국인등록증, 은행 — each row in Korean + Uzbek). |
| **Sinov** | A **100-point** paper: **Yozma 75** (two 50-item sets — *1 · 사전평가* and *2 · 중간·종합평가* with a 한국사회·문화·법·제도 block, 70-minute timer, CBT/PBT, navigator, per-section breakdown) + **Og‘zaki 25** (45-second read-aloud with MediaRecorder, live waveform, playback and a mic-denial fallback, then four examiner questions spoken through `ko-KR` TTS with 60-second answers, an expandable model answer with an Uzbek gloss, and a 0–5 self-score per part). The written and oral score combine into a **/100** total here and in **Natija**. |
| **Natija** | 1PL (Rasch) forecast with an 80 % confidence band that narrows as answers accumulate, 61/81 threshold ticks, the **100-point written + oral card**, 5-level roadmap, four skill bars (answers where there are ≥6 of them, the model otherwise), and the Busan PBT watch status. |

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

## Verification (this phase)

- `npm run build` — 0 TypeScript / Vite errors.
- `scripts/shoot.py` — headless Chromium at 390×844 and 1280×800, clicking Bugun → all six sections
  (including Materiallar) → the oral interview (both parts, scored) → Sinov (all 50 items answered) →
  Natija → the paper sheet → **AI Ustoz** → **AI video notes and test** → the cloud sheet:
  **0 console errors, 0 page errors, 0 horizontal overflow**, 60 screenshots in `screenshots/`,
  including `02c-materiallar.png`, `04b-sinov-oral.png`, `07-ai-ustoz.png` and `08-video-ai.png`.
- `scripts/tests.py` — 38 behaviour assertions against the **live** site, the Worker included
  (persistence, SRS advance, Uzbek diagnostics, peek budget, mic fallback, video embed, navigator,
  grading, forecast, print sheet, set 2 paper, oral simulator, 100-point total, materials library,
  **agent context + a real `create_flashcard` run, AI card landing in the deck, video AI notes and
  quiz, cloud sign-in sheet**): **38/38**.
- `screenshots/06-kunlik-varaq.pdf` — the A4 print output, one page.

## Notes and limits

- Audio is the browser’s synthetic Korean voice, labelled `sintetik ovoz` everywhere. Official KIIP
  MP3s are still gated behind a K-center login (Phase 1 finding), so shadowing uses TTS.
- Pronunciation in the speaking rubric is fixed at 70 % by design — there is no pronunciation model,
  so the screen says *taxminiy* instead of faking a score. The oral interview is scored by the learner
  against a published 0–5 rubric and says *o‘z bahoyingiz*: examiners grade in person.
- Oral recordings stay in the browser (`blob:` URLs); nothing is uploaded.
- Progress lives in `localStorage` first; with an account it also syncs to D1. Two devices that both
  edit offline resolve by `updatedAt` (the newer state wins) — there is no field-level merge yet.
- Workers AI and D1 run on the free tier (10 000 neurons and 5 M reads a day). A brand-new video
  companion takes ~20 s the first time; the agent answers in 3–5 s. If the day's allowance runs out the
  app says so and keeps working offline.
- PBKDF2 runs at 5 000 iterations because the Workers free tier caps CPU at 10 ms per request; the
  hash format stores the iteration count, so it can be raised on a paid plan without breaking accounts.
- The AI notes and quiz are a study aid, not the video's transcript, and the screen says so.
- This is an unofficial study aid: *norasmiy mashq — rasmiy imtihon emas*.
