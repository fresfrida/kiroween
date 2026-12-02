# Tasks — Story playback, thought bubbles and layout

> Consumes `src/shared/timeline.ts` (beats) and `src/shared/cast.ts`
> (`mapPositionId`). Pairs with the map (spec b) and reading UI (spec c).

- [ ] **1. `useStoryPlayback(timeline)`** hook: current beat, `play/pause/skip`,
  per-line reveal, surprise step, `reducedMotion`. Clean up all timers / rAF on
  unmount and on timeline change. No story logic beyond stepping. _Req: R1, R2._

- [ ] **2. `DiaryWriter`** renders revealed lines + surprise line; ink-blot /
  flicker CSS only when not reduced-motion, also guarded in CSS. _Req: R3._

- [ ] **3. `PlaybackControls`** play / pause / **skip animation**, keyboard
  operable, focus-visible. _Req: R3._

- [ ] **4. `placeBubbles` helper** (`src/playback/placeBubbles.ts`): anchor from
  `mapPositionId`, overlap detection, `float` vs `stack` (panel below map) on
  narrow / landscape-short. All overlap rules here. _Req: R5._

- [ ] **5. `ThoughtBubble`** (nothing when no thought this beat) and
  `ThoughtLayer` (places via `placeBubbles`, stack mode = panel below map).
  _Req: R4, R5._

- [ ] **6. Layering:** lower map/bubble layer, upper text/controls layer,
  `pointer-events` so bubbles never block the UI. _Req: R6._

- [ ] **7. Responsive layout** per design steering: grid/flex, container queries
  / `clamp()`, orientation media query, no fixed px. _Req: R7._

- [ ] **8. Tests:** timeline player (beat order, skip, reduced motion); the
  bubble overlap helper (float vs stack). _Req: R2, R3, R5._

- [ ] **9. Run lint, typecheck, test, build; verify at 360×800, 390×844,
  430×932 portrait + rotated, tablet, desktop — no overlap, no horizontal
  scroll.**

### Owner-run-in-Kiro note
The owner authors/runs this spec in Kiro (generating the hook, helper and
components) and does the multi-viewport verification; log it in KIRO_LOG.
