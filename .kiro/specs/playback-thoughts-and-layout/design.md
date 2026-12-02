# Design — Story playback, thought bubbles and layout

## The playback hook

`useStoryPlayback(timeline)` → `{ beat, index, total, isPlaying, isSurprise,
play, pause, skip, reducedMotion }`.

- Holds `index` into `timeline.beats`; advances on a timer while playing.
- Within a beat: reveal `diaryLines` one at a time, then enter the `isSurprise`
  step to show `surpriseLine` (if present) with the flicker effect; thoughts for
  the beat update when the surprise shows.
- `skip`: reveal the current beat (and all lines) immediately; `skip` again
  jumps to the end. `pause`/`play` toggle the timer.
- Reads `prefers-reduced-motion`; when set, `reducedMotion` is true, line reveal
  and surprise are instant, no flicker.
- **All timers and `requestAnimationFrame` handles are cleared on unmount** and
  when the timeline changes. No story content is created here — it only steps
  through the given timeline.

## Components (presentational, plain props)

- `DiaryWriter` — renders the revealed diary lines and the surprise line; applies
  the ink-blot/flicker CSS only when `reducedMotion` is false. Guarded by
  `prefers-reduced-motion` in CSS as well.
- `ThoughtBubble` — one character's current thought; nothing rendered if the
  character has no thought this beat.
- `ThoughtLayer` — places all active `ThoughtBubble`s using the layout helper.
- `PlaybackControls` — play / pause / **skip animation**, keyboard operable,
  focus-visible.

## Bubble layout helper (one place)

`src/playback/placeBubbles.ts`:

```ts
function placeBubbles(
  thoughts: { characterId: string; thought: string }[],
  positions: Record<string /*mapPositionId*/, { x: number; y: number }>,
  viewport: { width: number; height: number; orientation: 'portrait'|'landscape' }
): { mode: 'float'; items: {...} } | { mode: 'stack' };
```

- Resolves each thought's anchor from its character's `mapPositionId` (via
  `src/shared/cast.ts`).
- Detects overlap between bubbles and against UI bounds.
- Returns `mode: 'stack'` (render all thoughts in the panel below the map) on
  narrow or landscape-short screens, or when floating would overlap; otherwise
  `mode: 'float'` with resolved positions. **All overlap rules live here.**

## Layering and layout

- Map + characters + bubbles: lower z-index layer. `DiaryWriter` and
  `PlaybackControls`: upper layer. Decorative bubble containers use
  `pointer-events: none`; interactive controls keep pointer events.
- Layout is CSS grid/flex with container queries / `clamp()` and the orientation
  media query — the same layout table as `.kiro/steering/design.md`. No fixed px.
- On stack mode the `ThoughtLayer` renders the thoughts panel **below the map**,
  not floating over the story.

## Reduced motion

- A single `prefers-reduced-motion` check feeds both the hook and the CSS. When
  reduced: instant reveal, no flicker/strobe on the surprise line, fades become
  instant. The skip control remains.
