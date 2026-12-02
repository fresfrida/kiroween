# Design — School map and effects

## Components

- `SchoolMap` — the SVG `viewBox` schematic: rooms at fixed coordinates, one
  slot per `mapPositionId`. Presentational; receives the active beat's
  `mapEffects` and `affectedCharacterIds` as props. No story logic, no fetching.
- `MapCharacter` — one toy-block character at a room slot. Props: the cast entry
  (from `src/shared/cast.ts`), whether it is affected, and its active effects.
- Effect primitives (SVG/CSS): `Stain`, `FlickerLight`, `Shadow`, `KaputEyes`,
  `DoorCrack`. Each takes an intensity-derived strength.

## Room / position map

Fixed slots keyed by `mapPositionId`, laid out as a simple floorplan:

| `mapPositionId` | Room | Character id |
|-----------------|------|--------------|
| `map.classroom` | Classroom | teacher |
| `map.office` | Principal's office | principal |
| `map.boilerRoom` | Boiler room (locked room) | janitor |
| `map.backRow` | Classroom back row | classmate |
| `map.canteen` | Canteen | auntie |
| `map.sickbay` | Sickbay | nurse |

Coordinates live in the `SchoolMap` SVG as a small position table keyed by
`mapPositionId` — the single source of placement. `lockedDoorCracks` is anchored
to the `map.boilerRoom` room specifically (the janitor's locked room).

## Effect rules helper

`src/shared/effectRules.ts` (or `src/map/effectRules.ts`): one function
`effectState(effect, intensity)` → a small descriptor
`{ visible, strength, label }` where `strength` (0–1) scales opacity/size/flicker
rate and `label` is the text alternative. Both the map and any legend read this
helper; the rules are not copied into components.

```ts
import type { MapEffectKind } from '../shared/timeline'; // frozen effect kinds
function effectState(effect: MapEffectKind, intensity: 1|2|3|4|5):
  { visible: boolean; strength: number; label: string };
```

`MapEffectKind` is `'bloodstain' | 'kaputEyes' | 'flicker' | 'lockedDoorCracks'`.

- `kaputEyes` and heavy `bloodstain`/`lockedDoorCracks` are gated to their
  intensity floor (per design.md): below the floor `visible` is false.

## Layering

- `SchoolMap` sits in a container at low z-index. Story text and controls render
  in a sibling layer above with higher z-index.
- The map layer uses `pointer-events: none` on decorative effect elements so they
  never intercept clicks meant for the UI.

## Responsive and reduced motion

- SVG `viewBox` + CSS; the container sizes with `clamp()`/container queries from
  the layout spec. No fixed px.
- `prefers-reduced-motion`: `FlickerLight` renders a steady dimmed state;
  fade-ins become instant. Guard all animation behind the media query.
- Each effect element carries `aria-label` or adjacent visually hidden text from
  `effectState(...).label` (e.g. "blood pooling in the classroom").
