# Product steering — My Horror Diary

## What the app is

My Horror Diary is an atmospheric **website** (not an app-like UI) for the
Kiroween 2026 Costume Contest. A visitor writes an ordinary school-day journal
entry ("Dear diary... I go to class"), picks an intensity from 1 to 5, and a
fixed cast of school characters rewrites the entry into a horror story at that
intensity. One static toy-block school map changes **in place** (bloodstains,
X-X "kaput" eyes, flickering lights, a locked-room door cracking open) as the
story plays scene by scene. Past entries are saved in the browser only.

The judged thing is the **UI**: a haunting, polished, unforgettable website
whose spooky design enhances what the app does. Scope is a working, deployed,
polished MVP (submission closes Sat 5 Dec 2026, 06:00 SGT).

### What a visit looks like

1. The visitor types a plain diary entry and chooses intensity 1–5.
2. They submit. An in-theme loading state shows ("the diary is writing back...").
3. The server turns the entry + intensity + cast into a typed story timeline.
4. The diary writes itself line by line, then adds a surprise next line.
5. The story plays scene by scene beside the map; affected characters highlight,
   map effects fade in, and every character's inner thought updates per beat.
6. The entry is saved to local history. The visitor can reopen past entries.

## The cast (6 characters)

The cast is **fixed** and lives in ONE shared data module,
`src/shared/cast.ts` — never hardcoded inside components. Each character has a
stable `id`, a `name`, a one-line **public face**, a **hidden story**, a
**speech style**, and a **map position id** (`mapPositionId`) that places them
on the single school map. The map position ids are the contract between the cast
and the map/effects layer; `src/shared/cast.ts` also exposes `mapPositionId`
helpers so the map and the story view never duplicate the lookup.

> **Source of truth for ids:** the exact string `id` and `mapPositionId` values
> are frozen in `src/shared/cast.ts` (owned by task R1-3). The ids below are the
> intended values; if R1-3 freezes different strings, `src/shared/cast.ts` wins
> and this file is reconciled to it. Characters, faces, hidden stories and speech
> styles below are the product definition and do not change.

### Three fixed characters (required by the brief)

**1. The new teacher** — `id: teacher`, `mapPositionId: classroom`
- Public face: the warm, encouraging new teacher everyone already loves.
- Hidden story: a Jekyll-and-Hyde — the kindness is a mask over something that
  feeds on the children's small fears; the nicer the smile, the worse the thing
  underneath.
- Speech style: gentle, over-reassuring, uses the visitor's name warmly. Out
  loud: soothing. Thoughts: cold, appraising, hungry.

**2. The principal** — `id: principal`, `mapPositionId: office`
- Public face: uptight head of the school who runs everything by the rulebook
  and cannot take or make a joke.
- Hidden story: so rigid because the rules are the only thing keeping something
  in the building contained; a single broken rule and the containment slips.
- Speech style: clipped, formal, humourless, speaks in policy. Never jokes.
  Thoughts: brittle dread hidden behind procedure.

**3. The janitor** — `id: janitor`, `mapPositionId: basement`
- Public face: the ancient caretaker who has "always been here", older than the
  building, keeper of a locked room in the basement.
- Hidden story: he is not keeping the school clean, he is keeping it shut; the
  locked room holds whatever the school was built to bury, and the door is
  cracking.
- Speech style: slow, few words, old proverbs and warnings. Thoughts: tired,
  resigned, counting down.

### Three chosen characters (ours; ids match `src/shared/cast.ts`)

**4. The quiet classmate** — `id: classmate`, `mapPositionId: hallway`
- Public face: the shy kid at the back who never speaks and never causes trouble.
- Hidden story: sees every wrong thing the adults pretend not to, writes it all
  down, and is the only one who already knows how the story ends.
- Speech style: almost silent out loud; one short, too-knowing line at a time.
  Thoughts: clear-eyed, matter-of-fact about the horror, unsettlingly calm.

**5. The canteen auntie** — `id: canteen`, `mapPositionId: canteen`
- Public face: the beloved lunch lady who feeds everyone and remembers every
  child's favourite dish.
- Hidden story: the food is how she keeps count of who is left; she has fed this
  school for far too many generations and the recipes are not all for people.
- Speech style: warm, bustling, motherly, pushes second helpings. Thoughts:
  bookkeeping — who ate, who is next, what the pot needs.

**6. The school nurse** — `id: nurse`, `mapPositionId: infirmary`
- Public face: the calm nurse who patches scraped knees and sends everyone back
  to class good as new.
- Hidden story: the cures work because she takes something in exchange; nobody
  leaves the infirmary quite the same, and she keeps what she takes.
- Speech style: soft, clinical, reassuring in a flat way. Thoughts: inventory of
  what each visit cost the child, satisfaction at a fair trade.

## Intensity rules (1–5)

The visitor picks one level; the chosen level's **label** is shown. Intensity
drives both the story's tone and how strong the map effects are.

| Level | Label | Feel | Map effects |
|-------|-------|------|-------------|
| 1 | Unsettling | Wrong, uncanny, off. Nothing violent. | Subtle: a flicker, a shadow, one cold detail. |
| 2 | Eerie | Dread building, small physical wrongness. | Light: faint stains, dimming lights. |
| 3 | Frightening | Clear threat, fear, chase, near-misses. | Moderate: visible stains, flicker, door creaks. |
| 4 | Horrifying | Real danger and harm; restrained gore allowed. | Strong: blood, X-X eyes begin, door cracking. |
| 5 | Gory | Full horror, explicit gore permitted. | Maximum: heavy blood, X-X "kaput" eyes, locked-room door open. |

Effects **scale with intensity**: the same effect ids render stronger at higher
levels; they never change the map's layout, only its state.

## Safety rules (hard limits at every level)

These apply to story text, thoughts, titles and every surprise line. The server
prompt enforces them and the schema/validation rejects output that breaks them.

- **No gore below intensity 4.** Levels 1–3 may be frightening but not graphic:
  no blood, wounds or body horror described.
- **Nothing sexual** at any level.
- **No real people** — no named public figures, no real individuals.
- **No self-harm or suicide content** at any level.
- The story must stay **in character** for the cast and build from the visitor's
  **real entry** as its starting point.
- On output that violates these rules or fails the schema: retry once, then show
  a friendly in-theme error. Never show unsafe or malformed content.

## Out of scope

Login, accounts, payments, a database, multiple maps, movement or scene changes
on the map, game mechanics, image generation, video.
