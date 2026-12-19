# Iqra — design direction (v16)

**Product.** A Korean-learning web app for Uzbek learners in Korea: 100-point KIIP/TOPIK mock exams, a 3-minute daily lesson, AI Ustoz, locked-screen audio, and a community feed (Jamoa).

**Character.** Calm, exact, a little warm — study-desk quiet, not a startup landing page.

**World.** Ink and paper, with a sage-teal highlighter and a brass-gold accent. Light theme = warm paper; dark theme = soft obsidian.

**Moments.** (1) The primary CTA card on Bugun (deep sage gradient, white type) and the KIIP D-Day banner (accent-soft surface with a live day counter). (2) The KIIP gap calculator + oral rubric coach on Sinov: a number you set, a verdict you read. Data and exam content carry the colour; chrome stays neutral.

**Signature.** The concentric numeric readout — every big score sits in a tabular-numeral tile whose radius is derived from its parent (`inner = outer − padding`), mirrored by the floating dock's 26px → 19px pill.

## Tokens

| Role | Light | Dark |
| --- | --- | --- |
| canvas | `#FAF8F5` | `#12161F` |
| card | `#FFFEFB` | `#1A202B` |
| inset | `#F3EFE9` | `#232B38` |
| ink | `#1C1B18` (16.3:1) | `#F1F4F8` (16.4:1) |
| ink2 | `#68635B` (5.6:1) | `#A8B3C2` (8.5:1) |
| ink3 | `#68625A` (5.7:1 / 4.6:1 on inset) | `#909CAE` (5.9:1 / 5.1:1 on inset) |
| accent | `#1E6F73` (5.5:1; white on accent 5.9:1) | `#38B2AC` (7.0:1) |
| good | `#22764C` (4.6:1 on goodSoft) | `#3ECF8E` (7.3:1) |
| bad | `#B63630` (4.9:1 on badSoft) | `#FF6B63` (5.5:1) |
| warn | `#945E0C` (4.7:1 on inset) | `#E8A33D` (8.4:1) |

One accent dominates (sage teal); gold (`#C9A227`) appears only inside content moments (story rings, avatars). No hue gradients on chrome, no gradient-clipped text, no decorative blur orbs, no purple/indigo.

## Type

- One family: Inter Variable (`@fontsource-variable/inter`) for Latin/Uzbek, Noto Sans KR (400/500/700) for Korean learning content. No display serif, no mono eyebrows.
- Weights 400–800 (800 only for numerals/headlines ≤ 3 uses per view), sentence case everywhere.
- Sizes from the `t-*` scale: `t-micro` 10–11px caps only for real units/labels (D-3 badge, column heads) never as decorative eyebrows, `t-caption` 12px, `t-secondary` 13px, `t-body` 15px, `t-headline` 17px, `t-title` 22px.
- Numbers use `.num` (tabular-nums, one decimal format).

## Spacing, radius, elevation

- 4/8pt grid; 2px half-steps allowed only inside dense controls. Card padding 16–20, page edges 16 (mobile) / 24–32 (desktop).
- Radii: `--r-card: 22px`, `--r-inset: 13px` (22 − 9 gap), tiles `8px` inside inset, `--r-dock: 26px` → `--r-dock-pill: 19px` (26 − 6 − 1 border). Nested radii always satisfy `outer = inner + padding (+ border)`.
- Elevation: 2 levels only — `shadow-card` (resting) and `shadow-lift` / `shadow-pill` / `shadow-hero` (floating dock, sheets, primary CTA).
- Borders: one hairline treatment (`border-hairline`, ink at ~8%).

## Blur budget

At most 2 backdrop-blur surfaces on a view: (1) the sticky glass masthead (`glassbar`, 28px blur) and (2) the floating bottom dock (`glassbar con-dock`, `backdrop-blur-2xl`). Modal/sheet backdrops use a 2px scrim blur which is a dimming layer, not a surface. No other blur.

## Icons

- Lucide only, `strokeWidth` 1.8–2 (2.2 for the active step, 3.2 only for the check overlay inside PulseConfirm), sizes 10 / 12 / 14 / 17 / 20 / 24. Icons inherit text role colour; the only filled icons are platform glyphs (Kakao bubble, streak flame).
- No emoji in chrome, labels, buttons, toasts or demo cards. No Sparkles AI icon — AI credits use `Zap`/`Star`, AI Ustoz uses `Brain`, speaking uses `Mic`.
- Icon-only buttons have `aria-label` and are ≥ 44×44px.

## Motion

- One easing family: `cubic-bezier(0.16, 1, 0.3, 1)` for enters, spring `{ stiffness: 160–170, damping: 22–24 }` for press feedback (`tap` scale 0.97, `PulseConfirm`, 260ms), 180–320ms durations.
- No infinite looping animations on static data; the current-step ring on Bugun is a static accent ring. Transitions name properties (`transition-colors`, `transition-[transform,opacity]`).
- Icon swaps crossfade with a 4px blur (`IconSwap`).
- `MotionConfig reducedMotion="user"` plus a CSS `@media (prefers-reduced-motion: reduce)` reset covers every animation.

## Access

- Global `:focus-visible` ring: 2px solid accent, 2px offset, applied with `!important` so it survives utility `outline-none`.
- Touch targets ≥ 44×44px on all new/changed controls; Segmented and accordion toggles are 44px min-height.
- Mobile inputs render at 16px minimum (no iOS zoom on focus).
- Contrast: all body/caption text ≥ 4.5:1 on canvas, card and inset; UI boundaries ≥ 3:1.
- One `<h1>` per view (landing hero, screen headers); Landing content is wrapped in `<main>`; Auth brand panel uses a `<p>`, not an `<h2>`.

## Ownable elements

- Floating Frosted-Glass Pill Dock (26px glass container, 19px sliding pill, safe-area padding) on mobile.
- 81/85 KIIP gap calculator + 3/5 vs 5/5 oral rubric coach with `간접화법` model answers.
- KIIP 2027 Round 1 D-Day banner with the Busan guide.
