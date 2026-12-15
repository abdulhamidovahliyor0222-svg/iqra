# KIIP Uzbek Prep — v4

A working web app for **KIIP** preparation, built for an Uzbek learner living in Busan.
Four tabs, seven Mashq sections, **two full 75-point papers**, a **25-point oral interview in the five
real task types**, and an honest score forecast — all driven by real interaction, persisted on the
device, with no dead buttons.

**v4 — clean-room upgrade.** Everything below was specified in `CLEANROOM_TEARDOWN_V4.md` from public
sources only (the three KIIP App Store listings, the public `moonlearn.org` app, and the published UX
patterns of Spotify, KakaoTalk, Instagram, Netflix and YouTube); no code, asset or brand of those apps
is used, and every Korean line, Uzbek line and illustration here was written for this project.

1. **Hands-free audio mini-player** docked above the tab bar — the day's SRS cards plus the day's
   dialogue, 0.75× / 1× / 1.25×, prev/next, auto-advance, hidden under any modal.
2. **KakaoTalk-shaped dialogue roleplay** in `Mashq → Suhbat` — four authored scenes, reply chips or free
   typing, and an **AI Ustoz correction** (`POST /api/agent/dialogue`) with a natural alternative; the
   scenario's own guidance carries the same lesson when the Worker is offline.
3. **Instagram-shaped daily micro-deck** of six story cards on `Bugun` (seen state per day, tap-quiz) and a
   **shareable/downloadable 1080 × 1350 result card** in `Natija`, drawn on canvas.
4. **Netflix-shaped «Davom ettirish» hero** on `Bugun` that remembers the last section, and a video modal
   with **0.75× / 1× / 1.25× speed** through YouTube's own player API plus tappable expression cards.
5. **Five-task oral simulator** (read aloud · text Q&A · self-introduction · picture description · culture
   card, model audio and model answers), a **test-day OMR sheet with weak-section pointers** in the written
   result, and a **「한국어 + Oʻzbekcha」 bilingual toggle** for practising with a Korean speaker.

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
| `POST /api/agent/dialogue` | roleplay correction: corrected/rephrased Korean, one Uzbek reason, the partner's next line |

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

## Verification (this phase)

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
