# KIIP Uzbek Prep — Clean-Room Teardown & Feature Spec (v4)

**Date:** 2026-12-16 · **Target:** KIIP Uzbek Prep v4, live at <https://kiip-uzbek-prep.pages.dev/>
**Method:** public-source study only. No IPA, APK or app-bundle was downloaded, unpacked or decompiled;
no DRM was touched; no third-party code, asset, screenshot or wordmark is reused. Every line of code,
copy, illustration and data in `work/kiip-uzbek-prep/` is original and written for this project.

---

## 1. What was studied, and what may be taken from it

| Source | Type | What is public there | What we take (pattern) | What we must not take |
|---|---|---|---|---|
| App Store **id6779969945** — *KIIP 사회통합프로그램: Learn Korean* (S.M. Bizsoft) | public product page | Level 0–5 map, vocabulary with examples, grammar notes in the learner's language, "dialogues and conversation bubbles", **"audio playlist — hands-free vocab review while walking or commuting"**, SRS flashcards, exam-style questions, offline, progress on the device | the *idea* of a hands-free audio playlist over the vocab deck and of chat-bubble dialogue practice | its text, its Nepali-oriented wording, its screens, name, icon |
| App Store **id6822168069** — *MOON: TOPIK, EPS & KIIP* | public product page + public web app `moonlearn.org` | per-level KIIP mock papers with real question counts and time limits, answer review, "interview questions", Anki-style flashcards (Again / Hard / Good / Easy), daily streak + mistake list, "a short motivation before each exam and a **result card you can share**", 20-language UI, "continue where you left off" (version notes) | the *pattern* of a shareable result card, of a resume affordance, of a mistake list that drives the next session | its question bank, its papers, its copy, its layout, its brand |
| App Store **id6829993605** — *KIIP Level 1: Stage Test Prep* (Jungyeon Kim) | public product page | 18 textbook units, picture→sentence / particle / dialogue-grammar / reading / life-info question types, full mock test "20 questions, 30 minutes, **an answer sheet just like test day**, then see your score against the 60-point pass line and **which units to go back to**", **five speaking tasks** ("read aloud, answer questions about a text, talk about yourself, describe pictures and explain a culture card — record yourself and compare with model audio"), "show Korean alongside English so your spouse or teacher can practice with you" | the *pattern* of an OMR answer sheet with weak-unit pointers, of the five real oral task types with model audio, and of a second-language toggle for practice with a Korean speaker | its content, its 18-unit data, its question wording, its art |
| `moonlearn.org` (public web app) | public site | one engine for TOPIK / EPS-TOPIK / KIIP: timed sitting, one question at a time, instant feedback, per-question explanation, 20 languages, streak, mistakes, flashcards, library | information architecture for "test → review → mistakes → next" and the calm, single-accent page rhythm | its markup, CSS, fonts, illustrations, dataset |
| **Spotify** mini-player | public UX pattern | a persistent bar docked above navigation; artwork, title, play/pause, prev/next, speed affordance; never covers content | placement and interaction grammar of a docked mini-player | Spotify's logo, green, artwork, iconography, copy |
| **KakaoTalk** chat view | public UX pattern | two-sided bubbles, own messages right-aligned, partner left with avatar, time under the last bubble, day divider | the bubble grammar of a conversation | Kakao's yellow, its brand, its mascots, its exact bubble metrics |
| **Instagram** Stories | public UX pattern | story circles at the top with a ring that dims once seen; full-screen deck; segmented progress; tap right/left; 24 h state | the micro-deck grammar: ring state, segmented progress, tap-to-advance | Instagram's gradient, its type, its chrome, its icons |
| **Netflix** "Continue watching" | public UX pattern | one wide hero with the title, a progress bar and a single resume action | the resume-hero hierarchy | Netflix's art, red, rank badges |
| **YouTube** player | public UX pattern | speed control (0.75× / 1× / 1.25× / …), chapters/transcript, playhead | speed selection and a transcript-like expression list beside the player | YouTube's player chrome, logo, thumbnails, API keys |

Public sources quoted above were read on 2026-12-16; the listing text is the developer's own public
description of their app, not documentation we may copy. Nothing here was obtained by bypassing a
paywall, a login or a technical protection measure.

---

## 2. Design direction (kept from v3, tightened for v4)

* **Apple-HIG–shaped, airy, zero clutter.** 24 pt page margins, one accent (`#007AFF`), hairlines instead
  of boxes, 22 pt card radius, 56 pt primary buttons, tabular numerals.
* **One idea per screen.** Every v4 addition is either a *strip* (stories, mini-player) or a *sheet/modal*
  (dialogue feedback, video speed) — never a second competing hero.
* **Type ramp** unchanged: 32/22/17.5/15/13/11/10 px. Korean gets `-0.02em` tracking and `keep-all`.
* **Motion is functional**: `motion` springs for layout, 180–240 ms for opacity/translate, nothing loops,
  nothing bounces for decoration. Story progress uses a linear 12 s fill per card.
* **Brandless borrowings.** No Kakao yellow, no Instagram gradient, no Netflix red, no Spotify green,
  no YouTube chrome. The app's own blue→teal story ring and its own bubble radii stand in for them.
* **Honest labels everywhere.** Anything synthetic is marked: *sintetik ovoz*, *o'z bahoyingiz*,
  *AI tuzgan*, *norasmiy mashq*. No invented exam rule, date or score.
* **Accessibility:** every new control has an `aria-label`; speed and language toggles use `aria-pressed`;
  the story viewer is keyboard-dismissable (Escape) and has a visible close button.

---

## 3. v4 feature specification

### 3.1 Persistent audio playlist mini-player (Spotify pattern)

**Purpose.** Hands-free KIIP audio while walking or commuting: the SRS deck plus the day's dialogue
lines, read by Korean TTS, auto-advancing.

* **Placement.** Fixed bar docked above the tab bar: `bottom: safe-area + 72 px`, width
  `min(420 px, 100 % − 32 px)` — the same envelope as the tab bar, so nothing shifts sideways.
  It is *hidden* whenever an overlay screen, the AI Ustoz sheet, or the exam tab is in front.
* **Anatomy.** 40 px rounded gradient tile with a note glyph → Korean title (1 line, truncated) +
  Uzbek meaning (1 line, 11 px) → playlist position `3/26` → speed chip `0.75× · 1× · 1.25×` (cycles) →
  prev / play-pause / next (44 pt hit areas) → a 2 px progress line at the top edge for playlist position.
* **Behaviour.** Pause/resume, previous/next, auto-advance at the end of each utterance; the last track
  loops back to the first; closing with × stops speech and hides the bar. Speed persists for the session.
* **Content.** „Kunlik audio" playlist = the 20 cards of today's SRS queue (word + its example sentence)
  followed by 6 lines of the day's dialogue. Tracks are labelled by kind (`SO'Z` / `SUHBAT`).
* **Failure state.** No Korean voice on the device → the bar still advances on a reading timer and says
  *„Bu qurilmada koreys ovozi yo'q — matn bilan davom etadi"*. Never silent-fails, never pretends to speak.

### 3.2 KakaoTalk-style Korean dialogue roleplay + AI Ustoz correction

**Purpose.** Practise a real Korean exchange, get an instant Uzbek correction and a natural phrasing.

* **Entry.** `Mashq → Suhbat` (a seventh section) and from `Bugun` via the resume hero when the last
  activity was a dialogue.
* **Scenarios (original, 초급2–중급1, life-in-Korea):** ① 식당 전화 예약 (phone booking), ② 부동산 집 보기
  (viewing a room), ③ 병원 접수 (clinic reception), ④ 회사 점심 (office lunch). Each has a place line,
  5–7 partner bubbles and 2–3 suggested replies per turn.
* **Bubble grammar.** Partner: left, avatar circle with the speaker's initial, white bubble with hairline,
  Korean 15 px + optional Uzbek 11 px. Own: right, accent-tinted bubble, Korean + Uzbek. Time under the last
  bubble only; a day divider at the top („Bugun").
* **Turn flow.** Partner bubble → „Sizning navbatingiz" with reply chips (each chip carries a short Uzbek
  gloss) plus a free-text field (Korean keyboard hint). Tapping a chip sends it; typing sends on Enter.
* **Feedback.** If online, `POST /api/agent/dialogue` returns `{correction_uz, corrected_ko, natural_ko,
  followup_ko, followup_uz}`; the card under the learner's bubble shows the corrected sentence, a one-line
  Uzbek reason and a more natural alternative, marked *AI tekshiruvi*. Offline, the same card is filled from
  the scenario's own author-written `why_uz` (good/awkward) and local keyword check — labelled *qo'llanma*,
  never passed off as AI.
* **End.** „Suhbat tugadi" card: turns sent, `good` count, the scenario's key phrase, and *Yana bir marta /
  Boshqa suhbat*.
* **Bilingual toggle.** `한국어 + O'zbekcha` pill in the header: on = Uzbek gloss under every Korean bubble,
  off = Korean only (for a Korean friend or teacher practising alongside). The same switch is on the oral
  task screen; the stories keep their Uzbek body.

### 3.3 Instagram-Stories daily micro-deck + shareable result card

**Micro-deck.** Six cards × 10 s ≈ 60 s at the top of `Bugun`:

* **Circles.** 56 px circles in a horizontally scrollable row with a blue→teal ring; unseen ring is full
  colour, seen ring dims to `#DEDEE3`; first circle carries the app mark („Bugun").
* **Viewer.** Full-screen, black-outside/card-inside; six 2 px segments at the top fill linearly (12 s each);
  tap right or press → next, tap left ← previous, × closes; `Escape` closes. Cards: grammar point, culture
  fact, phrase of the day, exam-date trap and one tap-quiz card that reveals *to'g'ri / noto'g'ri* with a
  one-line Uzbek reason.
* **Daily rotation.** The pool is larger than six; the deck for a day is a deterministic slice by day index,
  so it changes every day without a server. Seen state is stored per day (`stories[dayKey] = [ids]`).

**Result card.** In `Natija`, under the 100-point card:

* 1080 × 1350 PNG drawn on a `<canvas>` with the app's own palette: headline *KIIP mashq natijasi*,
  the score out of 100, two bars (yozma / og'zaki), the date, and the line
  *„Norasmiy mashq ilovasi — rasmiy ball emas"*.
* *Yuklab olish* saves `kiip-natija-YYYY-MM-DD.png`; *Ulashish* uses the Web Share API with the file when
  available, otherwise the same download. No score that has not been earned: an empty state says
  *„Avval sinov topshiring"* instead of drawing a zero.

### 3.4 Netflix „Continue studying" hero + interactive video modal

**Resume hero (`Bugun`).**

* Shown once there is a last activity; otherwise the v3 ice-blue next-step hero stays.
* Dark blue→indigo gradient, `DAVOM ETTIRISH` kicker, the activity's Korean title (24 px), the English/Uzbek
  sub-line, a 3 px progress bar of today's plan, a white *Davom ettirish* button, and a slim footer row
  *„Bugungi qadam · {next.title} →"* so the next step is never buried.
* Progress is real (today's completed steps ÷ plan steps), never a decorative 60 %.

**Video modal.**

* Speed row above the player: `0.75× · 1× · 1.25×` (aria-pressed). Commands go to the official
  `youtube-nocookie` player through its supported `postMessage` API (`setPlaybackRate`), with
  `enablejsapi=1` on the embed; the app never re-hosts the video. If the player has not answered, the row
  stays honest: the chip is marked selected, and the player keeps its own rate until it does.
* Expression cards: the unit's own authored sentences (Korean + Uzbek) as tappable rows under the player;
  tap speaks the Korean through TTS and highlights the row. When the AI companion notes exist, its six
  expressions replace them. No invented timestamps, no fake chapters.
* The modal keeps v3's AI notes and post-video test tabs unchanged.

### 3.5 Five-task oral simulator + OMR sheet + bilingual toggle

**Oral simulator (`Sinov → Og'zaki 25`).** The five real KIIP oral task types, 5 points each = 25:

| # | Task | What the screen shows | What is recorded |
|---|---|---|---|
| 1 | 소리 내어 읽기 · read aloud | 45 s passage, model audio, translation toggle | score 0–5 |
| 2 | 질의응답 · text Q&A | short Korean text (visible 20 s, then hidden), examiner question | score 0–5 |
| 3 | 자기소개 · self-introduction | four prompt bullets (name, city, study, goal) | score 0–5 |
| 4 | 그림 보고 말하기 · picture | an original flat illustration (bus stop / market / clinic / office) + keyword chips | score 0–5 |
| 5 | 문화 카드 설명 · culture card | a Korean culture card with 3 facts to explain in the learner's words | score 0–5 |

* Every task: mic recording with the v3 waveform, playback, **model audio** (TTS at 0.9×) and a model
  answer with an Uzbek gloss, then a 0–5 rubric row with the same six hints for every task.
* „Namuna bilan solishtirish" plays the model answer, then the learner's own recording, one after the other.
* Score screen: 25-point total, per-task rows with the Korean task names, the 100-point card (75 + 25) and
  the honest note that this is self-assessment.
* Illustrations are drawn in this repo as inline SVG (no stock, no photos).

**OMR answer sheet (`Sinov → Yozma → natija`).** A test-day answer sheet: one row per item in the official
order, four bubbles per multiple-choice item (filled = the learner's mark, ringed green = key, red fill =
wrong mark), a `쓰기` tag for written items, and a column of section totals. Below it, *Zaif bo'limlar*
lists every section under 60 %, its exact points, how many items were missed and where to review
(`Mashq → Grammatika`, `So'zlar`, `O'qish`, `Xatolar`). Printable via the existing print stylesheet rules
(no new print surface).

**Bilingual toggle.** One persisted flag (`bilingual`, default on) shared by the dialogue screen and the
oral tasks: on = Korean with Uzbek glosses; off = Korean only, for practising with a Korean speaker. The
stories keep their Uzbek body on purpose — a culture card with its explanation hidden would teach nothing.

---

## 4. Data & API additions

| Item | Shape | Where |
|---|---|---|
| Dialogue scenarios | `DialogueScenario[]` — 4 scenarios, 5–7 beats each, authored Korean at 초급2/중급1 | `src/data/dialogue.ts` (new) |
| Story pool | `StoryCard[]` — 14 cards, 6 per day by day index | `src/data/stories.ts` (new) |
| Oral tasks | `OralTask { kind: 'qa' \| 'intro' \| 'picture' \| 'culture', … }` — 5 per interview, two interviews | `src/data/oral.ts` (rewritten, same ids) |
| Scene art | inline SVG components for 4 scenes | `src/components/SceneArt.tsx` (new) |
| App state | `resume`, `stories`, `bilingual` added to `AppState` (v1 stays readable; defaults merged) | `src/lib/store.ts` |
| Dialogue API | `POST /api/agent/dialogue` → `{ok, correction_uz, corrected_ko, natural_ko, note_uz, followup_ko, followup_uz, model}`; Workers AI `llama-3.3-70b-instruct-fp8-fast`, one corrective retry, 502 `ai_unavailable` when the model is down | `worker/src/index.ts` |

**Rules for the model output.** Latin-script Uzbek, one-line correction reason, corrected Korean at the
scenario's level, and a follow-up line the learner can answer. The prompt forbids inventing grammar rules,
and the Worker drops any field that is not a string, so a bad generation degrades to the scenario's own
feedback instead of nonsense on screen.

---

## 5. Acceptance checks for v4 (all against the live URL)

1. Mini-player: opens from `Bugun → Tinglash`, shows `1/N`, next advances the count, speed cycles
   `1× → 1.25× → 0.75×`, pause flips the button, × hides the bar; hidden while an overlay is open.
2. Dialogue: `Mashq → Suhbat` lists 4 scenarios; a chosen scenario shows partner bubbles; a reply chip
   sends an own bubble and produces a feedback card; free text is checked; the conversation reaches its
   end card; the bilingual toggle removes Uzbek lines.
3. Stories: six circles on `Bugun`; viewer opens with six segments; tap advances; closing marks the cards
   seen (dimmed rings) and the state survives a reload; the quiz card reveals its verdict.
4. Resume hero: after opening a section, `Bugun` shows *DAVOM ETTIRISH* with that section's Korean title;
   *Davom ettirish* reopens it; the next-step row still works.
5. Video modal: embed carries `enablejsapi=1`; the three speed chips set `aria-pressed`; an expression card
   speaks and highlights.
6. Oral: five tasks listed and scoreable; the total is /25 and the 100-point card appears with the written
   paper; bilingual toggle hides Uzbek.
7. OMR: the sheet renders one row per item with the learner's mark, the key and a section column; the weak
   sections list only sections under 60 %.
8. Result card: canvas renders at 4:5, the download produces a `.png` file, and the empty state appears
   before any exam.
9. No console error, no page error, no horizontal overflow at 390 × 844 and 1280 × 800.
