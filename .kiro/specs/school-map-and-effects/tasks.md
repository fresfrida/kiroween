# Tasks — School map and effects

> Depends on `src/shared/cast.ts` (R1-3) for the cast and `mapPositionId`s, and
> on the timeline types for `mapEffects` / `affectedCharacterIds`.

- [ ] **1. Effect rules helper** (`src/shared/effectRules.ts` or
  `src/map/effectRules.ts`): `effectState(effect, intensity)` → `{ visible,
  strength, label }` keyed by `MapEffectKind`, with intensity floors for
  `kaputEyes`, heavy `bloodstain`, `lockedDoorCracks`. _Requirement: R2, R3._

- [ ] **2. `SchoolMap` SVG** with a `viewBox` and a fixed position table keyed by
  `mapPositionId`; render all six rooms. _Requirement: R1._

- [ ] **3. `MapCharacter`** at each room slot, from the shared cast; shows
  affected highlight. _Requirements: R1, R2._

- [ ] **4. Effect primitives** `Bloodstain`, `FlickerLight`, `KaputEyes`,
  `LockedDoorCracks`, each taking `strength` and rendering a text alternative
  from the helper's `label`. `lockedDoorCracks` anchored to `map.boilerRoom`.
  _Requirements: R2, R5._

- [ ] **5. Wire props:** `SchoolMap` takes the active beat's `mapEffects` and the
  timeline's top-level `affectedCharacterIds`; renders only what they name. No
  story logic in the component. _Requirement: R2._

- [ ] **6. Layering:** low z-index map layer, `pointer-events:none` on decorative
  effects so the UI is never blocked. _Requirement: R4._

- [ ] **7. Responsive + reduced motion:** `viewBox` scaling, no fixed px, reflow
  on phone/tablet/orientation; guard flicker/fade behind
  `prefers-reduced-motion`. _Requirement: R5._

- [ ] **8. Test** the `effectRules` helper (floors + strength scaling) and that
  `SchoolMap` renders the right effects for a given beat.

- [ ] **9. Run lint, typecheck, test, build.**

### Owner-run-in-Kiro note
The owner opens and runs this spec in the Kiro IDE (generating the map/effect
components and the helper from it) so the Kiro use is genuine; capture it in
KIRO_LOG.
