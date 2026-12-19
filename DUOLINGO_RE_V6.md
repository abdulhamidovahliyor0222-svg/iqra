# Duolingo patterns, clean-room — v6

Reference product: **Duolingo: Language Lessons**, App Store id `570060128`
(https://apps.apple.com/kr/app/duolingo-language-chess/id570060128). Only the **public behaviour** of
the product was studied — what a learner sees, in what order, and what it rewards. No Duolingo artwork,
mascot, character, icon set, copy, audio, font, colour values, source code or data were copied or
downloaded, and nothing from the app or the App Store page is redistributed in this repository. Every
visual in KIIP Uzbek Prep is drawn with our own tokens (`src/index.css`, `tailwind.config.js`), our own
Korean/Uzbek copy, and `lucide-react` icons.

Purpose: the project owner asked for the *methods and best practices* of Duolingo — the psychology of showing
up daily — applied to KIIP preparation. This file records which patterns were adopted, where each lives
in the code, and how the Korean-exam content changes their shape.

---

## 1. The loop we are borrowing (and why it works)

| Duolingo pattern (public behaviour) | Why it works | What v6 does | Where |
|---|---|---|---|
| **A path, not a menu.** Lessons are stepping stones in one vertical trail; one node is "here", earlier ones are ticked, later ones are locked. | Removes the "what should I do now?" decision. The next action is spatial and single. | `Bugun` shows the day's eight steps as a stepping-stone path: green ✓ for done, a breathing blue ring for the current node, quiet grey for what is next. Tapping a node opens that drill. | `src/screens/Bugun.tsx` (`unit-path`) |
| **Three daily quests** with individual progress bars and XP prizes. | Small, finite, achievable goals convert a "big app" into a "today" task. Three is enough choice to feel personal and few enough to finish. | Cards ×20 (+20 XP), correct answers ×10 (+30 XP), 3 checklist steps (+30 XP). A quest pays **once, the moment its bar fills**, and never again that day. | `src/lib/quests.ts`, `Bugun` (`daily-quests`), `Settings` |
| **XP for everything, visible at all times.** | Immediate feedback on effort, not only on correctness. It is the currency that makes the streak meaningful. | 10 XP for a card known, 5 for a hard one, 2 for a missed one; 10 for a correct answer, 2 for a wrong one; 15 for a written sentence pair. Total XP and streak live in the app header and the control panel. | `src/components/Lesson.tsx` (`StreakXp`), `src/lib/store.ts` (`award`) |
| **Streak flame.** | Loss aversion on a personal record is the strongest daily-return lever Duolingo has. | `streakDays()` counts consecutive days with a ticked step **or** any XP, so finishing a lesson on a rest day keeps the flame. | `src/lib/quests.ts` (`streakFrom`) |
| **Green / red answer banner that slides up and owns the next step.** | The learner never has to hunt for "next"; the explanation and the only button are in one place, at the thumb. | `FeedbackBanner`: full-width slide-up card, coloured header with ✓/✕, one-line reason, the answer or the example, `+N XP`, and a single `Davom etish`. | `src/components/Lesson.tsx` |
| **Lesson complete celebration.** | A clear end, a score, and a reward — the moment that makes the next session likely. | `LessonComplete`: trophy ring with stars by accuracy, accuracy %, XP earned, and one primary button (plus an optional secondary such as "Boshqa matn"). | `src/components/Lesson.tsx` |
| **A persistent progress bar at the top of a lesson.** | Knowing "how much is left" reduces abandonment mid-drill. | `LessonTopBar`: close button, one continuous bar with a spring animation, count on the right, section name underneath. | `src/components/Lesson.tsx` |
| **One thing per screen; a single primary button.** | Reduces mis-taps and decision fatigue on a phone. | Grammar/Oqish/So'zlar show one item, one action area; the primary button is pinned and never scrolls away. | `Sozlar`, `Grammatika`, `Oqish` |
| **A personal control panel** (profile, streak, XP, settings). | Ownership turns an app into "my progress". | `Profil va sozlamalar`: editable display name, verified-email badge, streak + XP + stage, daily-quest summary, the 1 GB vault, theme, language, daily goal, audio speed, AI engine + BYOK key, retake placement, sign out. | `src/screens/Settings.tsx` |
| **Big touch targets, system-like surfaces.** | The phone is held in one hand, often while walking. | Buttons are ≥ 48 px tall, the tab bar floats above the home indicator with `env(safe-area-inset-bottom)`, and every screen is a locked column with one scroll area. | `src/index.css` (`.appframe`, `.appscroll`), `TabBar` |

## 2. Where we deliberately **did not** follow Duolingo

Duolingo optimises for a general language learner over years. KIIP is a dated, scored exam.

1. **No hearts / lives.** A wrong answer never locks the learner out for hours. For an exam prep app
   with a 61-point threshold, being blocked from practising is worse than being wrong.
2. **No gem shop, no purchases, no ads, no energy.** The app has nothing to sell; money pressure is
   already high for this learner.
3. **No leaderboards or social leagues.** A public ranking of a handful of early users would discourage
   rather than motivate, and would expose one learner's pace to another.
4. **No push-notification nagging** at this stage. The streak is shown, not enforced.
5. **Accuracy is reported honestly** — the 100-point paper (75 written + 25 oral) and the forecast band
   are the real target; XP is a layer on top, never a substitute for the score.

## 3. Colour, state and accessibility rules we kept

- Colour never carries meaning alone: ✓/✕ icons, the words "to'g'ri"/"xato", and the button label all
  agree with the colour. `good` / `bad` / `accent` are the only answer colours.
- The banner is a `role="status"` live region; the progress bar exposes `aria-valuenow`.
- Every icon-only control has an Uzbek `aria-label` ("Yopish", "Orqaga", "Chiqish").
- Motion respects the same durations across the app (0.18–0.28 s, spring for layout); no screen depends
  on animation to become usable.
- Day and Night come from one token set, so a green banner stays legible on both.

## 4. How the Korean-exam content reshapes the loop

| Duolingo step type | KIIP Uzbek Prep equivalent |
|---|---|
| New word card, graded by self-report | SRS flashcard with `Qiyin` / `Yodladim`, per-card XP, example sentence on the answer card |
| Translate / fill the blank, instant check | Grammar tile drill (`Grammatika`) with the rule shown on a miss, and a two-blank writing drill |
| Read and answer | `Oqish`: passage → 3 questions, one explanation per answer |
| Speak / listen | `Gapirish` + the 25-point oral interview (5 real task types, mic) |
| Unit checkpoint | `Sinov`: two 75-point papers + two oral interviews, combined into one 100-point result |

## 5. Surfaces a future version could still borrow (not done in v6)

- Per-lesson "practice mistakes" queue that pays double XP.
- A streak freeze the learner can buy with XP (needs a date-aware ledger).
- Weekly quest boards.
- A "perfect lesson" bonus when no wrong answer was made.

## 6. Files that implement the patterns

```
src/lib/quests.ts            XP values, the three quests, payout-once, streak maths (pure, unit-tested)
src/lib/store.ts             award() — one call moves XP, today's counters, quest payouts and the streak
src/components/Lesson.tsx    LessonTopBar · FeedbackBanner · LessonComplete · StreakXp
src/screens/Bugun.tsx        daily quests card + stepping-stone path + streak/XP row
src/screens/Sozlar.tsx       per-card XP, feedback banner with the example, celebration at the end
src/screens/Grammatika.tsx   rule-bearing feedback, writing check banner, celebration
src/screens/Oqish.tsx        per-question banner with the correct option, celebration
src/screens/Settings.tsx     the personal control panel
tests/v6-check.mjs           16 checks over XP, quest payout, clamping and streak
```

The methods are Duolingo's public product behaviour; the implementation, copy, colours and artwork are
this project's own.
