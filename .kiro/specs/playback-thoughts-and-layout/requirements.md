# Requirements — Story playback, thought bubbles and layout

## Purpose

Play the story timeline back beat by beat: the diary writes itself line by line
then adds a surprise line, every character's inner thought updates per beat, and
bubbles place themselves without ever covering the UI — across every screen and
orientation, respecting reduced motion.

## Context

- Steering: `.kiro/steering/design.md` (layout table, nothing-covers rule,
  reduced motion), `.kiro/steering/product.md` (thoughts in character).
- Implementation notes: the build prompt items 9–13. The server returns the
  whole story as an ordered timeline; the UI only **plays it back**. No story
  logic in components.
- Shared contract: `src/shared/timeline.ts` — `Timeline` is
  `{ title, beats, affectedCharacterIds }`; each `Beat` has `diaryLines`,
  optional `surpriseLine`, `thoughts`, `mapEffects`. `affectedCharacterIds` is
  top-level (not per beat).

## Requirements

### R1 — Playback as data
- The UI never generates story content. It consumes the timeline and advances
  through ordered beats only.

### R2 — One playback hook
- One hook (e.g. `useStoryPlayback(timeline)`) owns current beat, `play`,
  `pause`, `skip` and reduced-motion handling. Presentational components get
  plain props. All timers / animation frames are cleaned up on unmount.

### R3 — Live diary + surprise beat
- The diary writes itself line by line; then a surprise next line is added as a
  **separate step** after the normal lines, with a short flicker / ink-blot
  effect. Thoughts update at the same moment as the surprise.
- `prefers-reduced-motion`: show all lines instantly, no flicker, no strobe.
- Never block the whole story behind animation: a **skip animation** control is
  always available and keyboard accessible.

### R4 — Thought bubbles for ALL characters
- While the story plays, show the inner thought of every character that has one
  this beat, in its own voice, consistent with its hidden story, updating beat by
  beat, next to or under its map position.
- A thought may contradict what the character says out loud. Thoughts hint, never
  spoil. If a character has no thought this beat, show nothing — never a
  placeholder.

### R5 — Bubble layout helper (one place)
- One `ThoughtBubble` component plus ONE layout helper that places bubbles from
  the `mapPositionId`s, detects overlap, and falls back to **stacking in a panel
  below the map** on narrow or landscape-short screens. Overlap rules live only
  in that helper.

### R6 — Layering / non-blocking
- Map + characters + bubbles on the lower z-index layer; text and controls above.
  `pointer-events` set so bubbles never block the journal box or buttons. On
  small screens, thoughts move to the panel below the map rather than floating.

### R7 — Responsive layout
- CSS grid/flex with container queries or `clamp()`, driven by viewport size and
  orientation (orientation media query). No fixed px. Works at 360×800, 390×844,
  430×932 portrait, the same rotated, tablet and desktop.

## Acceptance

- Beats play in order; `play/pause/skip` work; skip reveals the full story
  immediately; reduced motion shows everything instantly with no flicker.
- Every character with a thought this beat shows one, in voice; none shows a
  placeholder when it has no thought.
- Bubbles never overlap each other or cover the UI; on narrow/short screens they
  stack in the panel below the map. No horizontal scroll at any tested size.
