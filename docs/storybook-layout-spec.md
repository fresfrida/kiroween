# Storybook hero — per-breakpoint layout spec (R9-A)

No headless screenshots are possible in this sandbox, so this is the precise
textual intent + the governing CSS. Branch `feature/storybook-hero`.

## Region order (AppShell, top → bottom)

1. **Hero** (`.app-hero`) — "My Horror Diary" title + tagline, centred, full width.
2. **Stage** (`.app-stage`) — THE HERO SURFACE: the ornate diary storybook, with
   the school map as a supporting panel. (`EmptyState` = closed book before a story.)
3. **Write band** (`.app-write`) — the entry controls as a secondary strip UNDER
   the diary: mode toggle → "Your school day" box → intensity → submit.
4. **History shelf** (`.app-history`) — "Past entries", a quiet grid of cards.

`.app-main` is now a vertical `flex` column (`stage` then `write`), so the form
always sits beneath the diary. History is a separate `<aside>` tier below that.

## Desktop ≥ 1280px (and the 760–1279 tablet range)

- Stage spans the full working width (max 1400px, centred). Inside it, the
  `.reading-view` is a container-query grid: once the stage is ≥ 720px wide, the
  **diary takes the dominant column** (`minmax(0, 1.6fr)`) and the **map is a
  narrower supporting panel beside it** (`minmax(16rem, 1fr)`) — ~62% / 38%.
- The diary is large and book-proportioned (ornate gilt frame, corner flourishes,
  leather spine on the left/gutter, aged paper). It carries the page on its own.
- The **write band** is centred and width-capped at 48rem, so it reads as a quiet
  secondary strip under the hero, not a competing column.
- History sits below as an auto-fill grid of compact cards.
- Empty state: the closed book (capped `min(26rem, 72%)`, 4:5 portrait) is centred
  in the stage with the invitation copy beneath; no map yet (map appears with a story).

## Tablet (760–1279px)

- Same vertical order. The stage still gives the diary the dominant column and the
  map the supporting one **where the stage is ≥ 720px**; on a narrower stage the
  reading-view falls back to stacked (diary above, map below).
- Write band centred at ≤ 48rem.

## Phone landscape (< 760px, orientation: landscape)

- Diary and map **side by side** inside the stage only if the stage reaches the
  720px container-query threshold; on short-wide phones it typically stacks
  (diary above, map below) — never cropped, never horizontally scrolled.
- Write band full column width under the stage.

## Phone portrait (360 / 390 / 430px)

- Everything stacks in one column: hero → diary (ornate, full width, grows with
  content; the inner `.reading-view__diary` scroll cap is removed on ≤ 759px) →
  map below the diary → write band → history.
- The persona drawer, when opened, drops to a full-width panel **below** the diary
  (existing rule), never over the text.
- Closed book: `min(26rem, 72%)` keeps it comfortably inside a 360px screen.
- No horizontal scroll: all columns use `minmax(0, …)` / `max-width` + `margin
  auto`; the map is responsive via its `viewBox`.

## The ornate hero composition — key CSS

```css
/* Gilt frame (curdles with the one --soak ladder), inset in the margin so it
   never sits under the chapter text; below .diary__page, pointer-events:none. */
.diary {
  --gilt-live: color-mix(in srgb,
    var(--soak-color, var(--blood)) calc(var(--soak, 0) * 62%), var(--gilt));
  padding: clamp(var(--space-5), 3vw, var(--space-8));   /* clears the frame */
  padding-left: clamp(var(--space-6), 4.5vw, var(--space-8));
}
.diary::before {            /* engraved gilt double-rule border */
  inset: clamp(8px, 1.1vw, 14px); left: clamp(18px, 2.6vw, 30px);
  border: 2px solid var(--gilt-live);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--gilt-hi) 55%, transparent),
    inset 0 0 0 6px color-mix(in srgb, var(--gilt-ink) 60%, transparent),
    0 0 10px color-mix(in srgb, var(--gilt-live) 28%, transparent);
  z-index: 2; pointer-events: none;
}
.diary::after { /* four gilt corner flourishes (radial-gradient arcs) */ }

/* Closed-book empty state: cover + spine + page-edge stack + gilt plate. */
.closed-book__volume { width: min(26rem, 72%); aspect-ratio: 4 / 5; }
.closed-book__spine  { /* leather gutter band, matches .diary__binding */ }
.closed-book__cover  { /* aged paper + gilt frame + corners + title plate + clasp */ }

/* Layout: stage is the hero tier, write is a capped band beneath it. */
.app-main  { display: flex; flex-direction: column;
             gap: clamp(var(--space-5), 3vw, var(--space-8)); }
.app-write { width: 100%; max-width: 48rem; margin-inline: auto; }
```

## Not covering text / controls (verified by construction)

- Frame, corners, soak, shimmer, grain: all below `.diary__page` (z 4) and
  `pointer-events:none`. The frame is inset in the padding margin.
- Closed-book layers are all decorative (`aria-hidden`); the invitation copy is a
  separate block for screen readers.
- Persona drawer and thought bubbles unchanged (already off the reading column).
