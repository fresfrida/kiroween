# Requirements — Journal and reading UI

## Purpose

The visitor-facing surfaces: the journal input + intensity selector, the reading
view where the story plays beside the map, diary history (localStorage), and the
loading/empty/error/offline states.

## Context

- Steering: `.kiro/steering/design.md` (layout, tokens, states),
  `.kiro/steering/product.md` (intensity labels), `.kiro/steering/tech.md`
  (`historyRepo` interface).
- Shared contract: `src/shared/timeline.ts` for the story shape; the story
  comes from the `/api/story` route (spec a).

## Requirements

### R1 — Journal input
- One text box with "Dear diary..." framing and an example placeholder ("I go to
  class") and a submit button.
- Submitting sends `{ entry, intensity }` to the story route via the data layer
  (never calling the LLM from the browser).

### R2 — Intensity selector
- A 1–5 selector. Shows the label of the chosen level (per product.md:
  Unsettling → Gory). Keyboard operable.

### R3 — Reading view
- The story plays scene by scene **next to the map** (desktop/landscape) or
  stacked (portrait), per the layout spec.
- As each scene is read, the affected characters highlight on the map
  (`affectedCharacterIds`). Playback itself is owned by spec (d)'s hook; this
  spec renders what the hook exposes.

### R4 — Diary history (localStorage only)
- Past entries are saved through the `historyRepo` interface
  (`list/save/get`) backed by `localStorage`. No accounts, no database.
- A visitor can reopen a past entry and replay its story.
- Never delete to reset; hide with a marker.

### R5 — Visible states
- Loading (in theme, "the diary is writing back..."), empty (first-entry
  prompt), error (friendly in-theme, shown on the route's error payload or a
  network failure), offline (story generation online-only; history still
  readable).

### R6 — Reusable, separated UI
- Reusable primitives for button, card, form field, badge, and the empty /
  loading / error / offline states. Presentational components hold no API or
  storage calls; those live in the data layer.

### R7 — Website-first, responsive, nothing hidden
- Desktop 1280+ first (hero, map beside story, generous spacing, dramatic type),
  no app chrome. Works on phone portrait/landscape and tablet. Story text, the
  journal box and controls are never covered by map, characters or bubbles.

## Acceptance

- A visitor can write an entry, pick an intensity (label shown), submit, see an
  in-theme loading state, then read the story beside the map.
- Entries persist across reloads via `historyRepo`; reopening replays.
- Empty/error/offline states render correctly; nothing overlaps at the tested
  viewport sizes; keyboard works throughout.
