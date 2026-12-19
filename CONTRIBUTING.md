# Contributing to Iqra

Thanks for caring about Iqra — a Korean-learning platform for Uzbek speakers preparing for
KIIP, TOPIK I / TOPIK II and everyday life in Korea.

## Ways to help

- **Vocabulary, grammar and reading content** for KIIP levels 0–5 or TOPIK I / II — Uzbek and English.
- **Bug reports** — open an issue with the template; screenshots at phone width (390×844) help a lot.
- **Translations** — the `Oʻzbekcha / English` dictionary lives in `src/data/en*`.
- **Accessibility** — keyboard, screen-reader, contrast (Day & Night palettes).
- **Code** — small, focused pull requests are the easiest to review.

## Ground rules

1. **No personal data.** Never add a real person's name, email, phone number, student ID,
   photo or `.handle` — in code, data, tests, fixtures or screenshots. Every example learner
   in the product is invented (Aziza, Jasur, Madina, Sardor, Dilnoza, Oybek).
2. **No secrets.** API keys, tokens, passwords, `.dev.vars` and `.env` files never go into a commit.
3. **Original work only.** Do not copy another app's text, questions, artwork, icon set, audio or
   code. Public behaviour may be studied; the implementation and content stay original.
4. **Keep the design bar.** Apple HIG restraint, Day (Warm Paper & Sage Teal) and Night
   (Soft Obsidian & Muted Turquoise) palettes, 390 px phone first, no overflowing or clipped UI.
5. **Content claims stay honest.** KIIP and TOPIK are official exams run on `socinet.go.kr` and
   `topik.go.kr`; Iqra is an independent study platform and must not claim to be affiliated with them.

## Local setup

```bash
git clone https://github.com/abdulhamidovahliyor0222-svg/kiip-uzbek-prep.git
cd iqra
npm ci
npm run dev          # http://localhost:5173
```

The frontend reads the API base URL from `.env.production` (a public URL). With no API reachable the
app still works offline in guest mode.

```bash
npm run typecheck    # tsc -b --force
npm run test:all     # 8 static / behaviour suites (v5 → v18)
npm run build        # production bundle → dist/
```

Live Playwright checks (optional — they create and delete throwaway accounts in Cloudflare D1):

```bash
python3 scripts/overnight-qa.py --quick     # full-app QA across tabs, languages, themes, viewports
python3 scripts/v18-live-check.py           # Video Studio, AI Ustoz, Results tab
```

## Pull request checklist

- [ ] `npm run typecheck`, `npm run test:all` and `npm run build` pass
- [ ] No personal data, secrets or credentials added
- [ ] UI verified at 390×844 and 1440×900 in Day and Night, Uzbek and English
- [ ] New UI text is translated in both Uzbek and English
- [ ] Screenshots included for visible changes

By contributing you agree that your changes are licensed under the MIT License in `LICENSE`.
