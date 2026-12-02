# Design steering — My Horror Diary

The UI is the judged thing: a haunting, polished, unforgettable **website** whose
spooky design enhances the app's function. This file is the visual language Kiro
follows. UI code uses only the tokens named here; no colour, size or copy is
hardcoded in a component outside these rules.

## Concept: toy-block horror

Think a cheerful toy-block / Lego-style schoolhouse that is quietly turning into
a horror scene. The base is bright, blocky, innocent; the horror arrives as
things done **to** that toy world — stains on clean plastic, X-ed-out eyes on a
smiling minifig, a light that will not hold steady, a little door that should
stay shut. The contrast (cute shape, wrong content) is the whole mood. The map
never redraws; the innocence just curdles in place.

## Palette (design tokens)

Dark theme, toy-bright accents, blood as the one hot colour. Use CSS custom
properties; these names are the tokens.

| Token | Value (intended) | Use |
|-------|------------------|-----|
| `--bg` | `#0c0a12` | page background, deep near-black violet |
| `--surface` | `#17141f` | cards, panels, journal box |
| `--surface-raised` | `#211c2e` | raised panels, dialogs |
| `--ink` | `#ece8f5` | primary text |
| `--ink-dim` | `#a49fb5` | secondary text, labels |
| `--toy-red` | `#e5453b` | toy-block primary (friendly) |
| `--toy-yellow` | `#f2c14e` | toy-block accent, highlights |
| `--toy-blue` | `#4a8fe7` | toy-block accent |
| `--toy-green` | `#5fb87a` | toy-block accent |
| `--blood` | `#8a0f12` | bloodstains, high-intensity danger |
| `--blood-bright` | `#c01417` | fresh blood at intensity 5 |
| `--glow` | `#b388ff` | uncanny glow, haunted highlight on a character |
| `--danger-text` | `#ff6b6b` | error states, on dark |

Contrast must meet WCAG AA for body text on `--bg`/`--surface`. Blood tones are
decoration on the map, not body text; never set readable text in `--blood`.

## Typography

- **Display / headings:** a heavy, slightly childish display face (rounded,
  poster-like) — the "toy" voice. Token `--font-display`.
- **Diary / story body:** a readable serif or humanist face with a handwritten
  diary feel for the diary lines. Token `--font-body` for story prose,
  `--font-diary` for the live-writing diary lines.
- **UI / labels:** a clean sans for controls and labels. Token `--font-ui`.
- Scale with `clamp()` so headings are dramatic on desktop and still fit a phone.
  No fixed px font sizes that break on small screens.
- The "surprise" diary line may use a slightly degraded / inky treatment but must
  stay legible, and must render instantly (no effect) under reduced motion.

## Map rules

- ONE fixed school schematic, blocky toy-block style, built as **SVG with a
  `viewBox`** (or CSS) so it is crisp and scales to any size. One map, always.
- It **never moves and never changes scene.** Rooms keep their positions. Each
  character sits at a fixed spot keyed by its `mapPositionId` (frozen in
  `src/shared/cast.ts`): `map.classroom`, `map.office`, `map.boilerRoom`,
  `map.backRow`, `map.canteen`, `map.sickbay`.
- The map and characters sit on a **lower z-index layer**; text and controls sit
  above. `pointer-events` are set so map decorations never block the journal box
  or buttons.
- The map is responsive via `viewBox`, not hardcoded width. On narrow screens it
  shrinks and reflows (see layout); it is never cropped or horizontally scrolled.
- Every map effect has a **text alternative** (e.g. `aria-label` / visually
  hidden text) so the horror is conveyed without relying on colour or shape.

## Effect rules (scale with intensity)

Effects change the map **in place** only. They fade in; no movement across the
map. Each effect has a stable id that matches the `mapEffects` the story timeline
returns, and each scales with the chosen intensity (see product.md table).

The effect ids are the five frozen in `src/shared/timelineSchema.ts`
(`MAP_EFFECT_KINDS`): `bloodstain`, `kaputEyes`, `flicker`, `lockedDoorCracks`,
`storm`. The renderer draws only these; it never invents an effect the schema
cannot validate.

| Effect id | What it is | First appears | At intensity 5 |
|-----------|------------|---------------|----------------|
| `flicker` | a room light stutters / dims | intensity 1 | rapid, near-dark flicker (reduced-motion: steady dim) |
| `storm` | story-driven rain/lightning localised over a room (neutral weather, layered on top of the global atmosphere) | intensity 1 | storm breaking, rain + a lightning bolt (reduced-motion: steady rain, non-strobing bolt) |
| `bloodstain` | a spreading stain, reads as grime low, blood high | intensity 2 (grime) | heavy `--blood` / `--blood-bright` pooling |
| `kaputEyes` | X-X eyes on an affected character ("kaput") | intensity 4 | bold X-X, drained character |
| `lockedDoorCracks` | the janitor's locked boiler-room door cracking open | intensity 3 (hairline) | door open, glow leaking out |

- Effects respect `prefers-reduced-motion`: flicker and fade become a static
  state; nothing strobes.
- An effect only ever renders for a character/room the story's `mapEffects` names
  for the current beat; nothing is invented in the component.

## Layout: website-first, responsive, nothing hidden

Design for a **desktop browser (1280px and wider) first**: a full-width hero, a
large school map beside the story, generous spacing, dramatic typography. **No
app chrome** — no bottom tab bar, no phone-frame, no centred narrow column.

Then it must open and work well on **phone portrait, phone landscape, and
tablet**. Use CSS grid/flex with container queries or `clamp()` sizing driven by
viewport size and orientation (use the orientation media query). No fixed pixel
widths, no horizontal scroll.

| Viewport | Layout |
|----------|--------|
| Desktop ≥1280 | Hero full width; map and story side by side; thoughts beside/under their character on the map. |
| Tablet | Map and story side by side where width allows, else stacked; thoughts in a panel if space is tight. |
| Phone portrait | Map and story **stacked** (map above, story below); thoughts move into a **panel below the map**, never floating over it. |
| Phone landscape | Map and story **side by side**; thoughts stack in a panel if they would overlap. |

Test at 360×800, 390×844, 430×932 portrait, the same sizes rotated to landscape,
plus tablet and desktop.

### Nothing covers anything (hard rule)

Characters, map effects and thought bubbles must **never** cover the story text,
the journal box or the controls.

- Characters and effects live on the lower map layer, under the UI.
- A `ThoughtBubble` component plus **one** layout helper places bubbles from the
  `mapPositionId`s, detects overlap, and falls back to **stacking in a panel
  below the map** on narrow or landscape-short screens. The overlap rules live in
  that one helper, not scattered in components.
- Labels and bubbles reposition or stack when space is tight. If a character has
  no thought in a beat, show nothing for it — never a placeholder.

## Accessibility

- Readable contrast on the dark theme (AA for body text).
- Fully keyboard operable: journal box, intensity selector, submit, play/pause,
  skip-animation and history all reachable and operable by keyboard.
- `prefers-reduced-motion` respected everywhere: diary lines and the surprise
  line appear instantly, no flicker, no strobe.
- Text alternatives for every map effect; never convey state by colour alone.

## In-theme states

- **Loading:** in theme, e.g. "the diary is writing back...".
- **Empty:** inviting first-entry prompt, "Dear diary...".
- **Error:** friendly, in-theme message (used on LLM failure after one retry).
- **Offline:** clearly offline; story generation is online-only, history still
  readable.
