# KIIP Uzbek Prep — Phase 2

A working web app for **KIIP 사전평가** preparation, built for an Uzbek learner living in Busan.
Four tabs, five drills, a full-length mock exam and an honest score forecast — all driven by real
interaction, persisted on the device, with no dead buttons.

- **Live:** https://abdulhamidovahliyor0222-svg.github.io/kiip-uzbek-prep/
- **Stack:** React 18 · TypeScript · Vite 6 · Tailwind 3 · `motion` · `lucide-react`
- **Target:** 390 × 844 (iPhone 14 Pro) first, 1280 × 800 desktop second

## What is inside

| Tab | What it does |
|---|---|
| **Bugun** | Tier switch (Asosiy 45 · Standart 80 · To‘liq 120 min) that rebuilds the day, ice-blue hero card with an animated completion ring and the next step, a 4–8 row checklist persisted in `localStorage`, a 14-day dot matrix, the week’s official unit video, and a printable A4 study sheet (`window.print()`). |
| **Mashq** | Five drills: **So‘zlar** (56-word SRS deck, FSRS-style intervals inferred from response speed, `ko-KR` Web Speech audio marked *sintetik ovoz*, Latin/Kirill toggle, unit video modal), **Grammatika** (20 particle/ending tile drills with Uzbek interference diagnostics + 8 two-blank 주관식 items), **O‘qish** (6 passages, 3-peek sentence reveal that fades back after 6 s, TTS bar at 0.8× / 1.0×), **Gapirish** (real `getUserMedia` + `AudioContext` 4-bar waveform, recording playback, automatic 4-signal rubric marked *taxminiy*), **Xatolar & Madaniyat** (mistake notebook auto-filled by every wrong answer + 12 culture trap cards that re-queue inverted when missed). |
| **Sinov** | 50-item / 75-point paper (38 Korean MCQs at 1.5 pt, 10 culture MCQs at 1 pt, 2 주관식 at 4 pt), 70-minute timer, CBT/PBT modes, question navigator, instant grading, per-section breakdown, and every wrong answer written into the notebook. |
| **Natija** | 1PL (Rasch) forecast with an 80 % confidence band that narrows as answers accumulate, 61/81 threshold ticks, 5-level roadmap, four skill bars (answers where there are ≥6 of them, the model otherwise), and the Busan PBT watch status. |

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
- **50 exam items** authored for this app at the 초급2/중급1 level.
- **30 official unit videos** of the Ministry of Justice channel `@kiip7543`, embedded through
  `youtube-nocookie.com` using the IDs verified by oEmbed in Phase 1 — never re-hosted.

Nothing is copied from 견본, a textbook or a paid item bank. Textbook *themes* are referenced; the
Korean sentences and every Uzbek line were written for this project.

## Run

```bash
npm install
npm run dev        # http://localhost:5173/kiip-uzbek-prep/
npm run build      # tsc -b && vite build
npm run preview    # serves dist on :4173
```

## Verification (this phase)

- `npm run build` — 0 TypeScript / Vite errors.
- `scripts/shoot.py` — headless Chromium at 390×844 and 1280×800, clicking Bugun → all five drills →
  Sinov (all 50 items answered) → Natija → the paper sheet: **0 console errors, 0 page errors,
  0 horizontal overflow**, 36 screenshots in `screenshots/`.
- `scripts/tests.py` — 16 behaviour assertions (persistence, SRS advance, Uzbek diagnostics, peek
  budget, mic fallback, video embed, navigator, grading, forecast, print sheet): **16/16**.
- `screenshots/06-kunlik-varaq.pdf` — the A4 print output, one page.

## Notes and limits

- Audio is the browser’s synthetic Korean voice, labelled `sintetik ovoz` everywhere. Official KIIP
  MP3s are still gated behind a K-center login (Phase 1 finding), so shadowing uses TTS.
- Pronunciation in the speaking rubric is fixed at 70 % by design — there is no pronunciation model,
  so the screen says *taxminiy* instead of faking a score.
- Progress lives in `localStorage` on the device; there is no account and no server.
- This is an unofficial study aid: *norasmiy mashq — rasmiy imtihon emas*.
