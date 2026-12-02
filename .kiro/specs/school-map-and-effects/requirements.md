# Requirements — School map and effects

## Purpose

One fixed toy-block school map that renders the cast at fixed positions and
shows horror effects **in place**, scaling with intensity, as the story plays.

## Context

- Steering: `.kiro/steering/design.md` (map rules, effect rules, tokens, layout),
  `.kiro/steering/product.md` (cast, `mapPositionId`s, intensity).
- Shared contract: `src/shared/cast.ts` for `mapPositionId` lookup; the story
  timeline's `mapEffects` / `affectedCharacterIds` drive what renders.

## Requirements

### R1 — One fixed map
- A single school schematic in blocky toy-block style, SVG with a `viewBox` (or
  CSS), crisp and responsive. It never moves, never changes scene, never redraws.
- Rooms keep fixed positions. Each character renders at the spot keyed by its
  `mapPositionId` (frozen in `src/shared/cast.ts`): `map.classroom`,
  `map.office`, `map.boilerRoom`, `map.backRow`, `map.canteen`, `map.sickbay`,
  looked up via `getCharacter` from `src/shared/cast.ts`.

### R2 — Effects in place, scaling with intensity
- Supported effect ids are the frozen `MAP_EFFECT_KINDS` from
  `src/shared/timelineSchema.ts`: `bloodstain`, `kaputEyes`, `flicker`,
  `lockedDoorCracks`. Each renders in place and scales with the chosen intensity
  (strength/visibility), per the design.md table.
- An effect renders only for the character/room the current beat's `mapEffects`
  names. Nothing is invented in the component.
- The timeline's top-level `affectedCharacterIds` highlights the matching
  characters as the story plays.

### R3 — One effect rules helper
- The mapping from `(effect id, intensity)` to its visual state lives in ONE
  helper, shared by the map and any other view. Not duplicated per component.

### R4 — Layering and non-blocking
- Map and characters on a lower z-index layer; `pointer-events` set so map
  decorations never block the journal box or controls.

### R5 — Responsive and accessible
- Scales via `viewBox`, no hardcoded width, no horizontal scroll, reflows on
  phone/tablet/orientation.
- Every effect has a text alternative (aria-label / visually hidden text). State
  is never conveyed by colour alone. `prefers-reduced-motion` turns flicker/fade
  into a static state; nothing strobes.

## Acceptance

- The map renders all six characters at their `mapPositionId` spots from the
  shared cast.
- Feeding a beat's `mapEffects` plus the timeline's `affectedCharacterIds` shows
  the right effects on the right characters, stronger at higher intensity, with
  text alternatives.
- Reduced-motion yields static effects; no layout shift of rooms; nothing covers
  the UI.
