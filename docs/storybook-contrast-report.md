# Storybook contrast report — ornate frame + chapter ink, all soak levels

**Item:** R9-A (ornate fairy-tale storybook skin + closed-book empty state) ·
branch `feature/storybook-hero`.
**Requirement:** adding the ornate gilt frame must NOT push chapter body-text
contrast below WCAG AA (4.5:1) at **any** soak level 1–5, and the gilt/frame must
not sit under the text. Numbers reproduce with `node scripts/contrast-storybook.mjs`.

## Why the ink number is unchanged

The ornate frame is drawn on `.diary::before` / `.diary::after`, **inset into the
page margin** (`inset: clamp(8px,1.1vw,14px)`), on a layer BELOW `.diary__page`
(z-index 2 vs 4) and `pointer-events:none`. The diary padding was widened
(`clamp(var(--space-5),3vw,var(--space-8))`) so the chapter text in `.diary__page`
sits inside the frame, never under the gilt rule. The blood soak stays masked off
the central text column exactly as before. So the real reading condition — chapter
ink on clean aged paper — is identical to the D-build measurement.

## Results (WCAG 2.x relative luminance, sRGB)

Chapter ink `--diary-ink #2a2015` on paper `--diary-paper #e9dec4`: **11.94:1**
(AA ✅, AAA ✅). Ink on the page-edge/vignette `#d8c79e`: 9.56:1 ✅.

The ornate frame colour `--gilt-live` **curdles** off the ONE existing `--soak`
driver: `color-mix(in srgb, var(--soak-color) calc(var(--soak) * 62%), var(--gilt))`.
Fresh gold at level 1 tarnishes toward blood at level 5. No second ladder.

| Lvl | `--soak` | soak colour | `--gilt-live` (frame) | ink-on-paper | gilt-on-paper* |
|----:|---------:|-------------|-----------------------|-------------:|---------------:|
| 1 | 0.12 | `--blood` `#8a0f12` | `#c49746` | **11.94:1** ✅ | 2.00:1 |
| 2 | 0.34 | `--blood` | `#bc833e` | **11.94:1** ✅ | 2.43:1 |
| 3 | 0.56 | `--blood` | `#b36f37` | **11.94:1** ✅ | 2.99:1 |
| 4 | 0.78 | `--blood-bright` `#c01417` | `#c55d31` | **11.94:1** ✅ | 3.15:1 |
| 5 | 1.00 | `--blood-bright` | `#c34a2a` | **11.94:1** ✅ | 3.63:1 |

\* `gilt-on-paper` is reported **only** to show the frame is decoration, never a
legible text pair. It is correctly below the 4.5:1 body-text bar because no
readable body text is ever set in gilt — chapter ink keeps its own AA pair. The
frame is `pointer-events:none`, inset in the margin, and below the text layer.

## Closed-book empty state

- The invitation copy ("Dear diary…" + the one-line prompt) is `--ink #ece8f5` on
  the dark page `--bg #0c0a12` — high contrast, unchanged.
- The cover's gilt **title plate** ("My Horror Diary") is large decorative display
  text: `--gilt-deep #8a6b22` on `--diary-paper` = **3.73:1**, which meets AA for
  **large** text (≥ 3:1), and it carries a dark engraved text-shadow edge. It is a
  decorative cover plate, not body copy (the real heading is the page `<h1>`).
- The cover gilt uses the same `--gilt-live` curdle; on the empty page `--soak` is
  0, so it reads as fresh fairy-tale gold.

## Reduced motion

One home only (`src/styles/effects.css` reduced-motion block). The closed-book
cover sheen (`.closed-book__sheen`) is added there: animation off, held as a
static highlight. Nothing in the frame or closed book animates layout; the gilt
curdle is a static per-level colour. No strobe, static end-states.

## Conclusion

Chapter ink is 11.94:1 at every level with the ornate frame in place — ~2.65× the
AA floor, above AAA. The requirement (≥ 4.5:1 at every level, frame included) is
met with large headroom, because the gilt is margin decoration and never sits
under or colours the body text.
