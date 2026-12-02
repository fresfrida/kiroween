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
> are frozen in `src/shared/cast.ts` (owned by task R1-3). The values below are
> **confirmed against the landed `src/shared/cast.ts`** (merged on `dev`); if it
> changes later, that file wins and this one is reconciled to it. Names, faces,
> hidden stories and speech styles below are the product definition.

### Three fixed characters (required by the brief)

**1. The new teacher — Mr. Veyle** — `id: teacher`, `mapPositionId: map.classroom`
- Public face: the warm, encouraging new teacher everyone already loves; remembers
  every student's name.
- Hidden story: a Jekyll-and-Hyde — the kindness is a lid on something that feeds
  on the children's small fears, and the lid is slipping.
- Speech style: gentle, encouraging, a beat too soothing. Out loud: a lullaby
  that will not end. Thoughts: cold, appraising, hungry.

**2. The principal — Principal Oorde** — `id: principal`, `mapPositionId: map.office`
- Public face: ramrod-straight head of school who runs every assembly to the
  second and cannot take or make a joke.
- Hidden story: so rigid because any crack in the routine would let out what the
  rules were built to contain.
- Speech style: clipped, formal, humourless, speaks in regulations. Never jokes.
  Thoughts: brittle dread hidden behind procedure.

**3. The janitor — Old Mr. Hesk** — `id: janitor`, `mapPositionId: map.boilerRoom`
- Public face: the ancient caretaker who seems to have mopped these halls longer
  than the school has stood; keeper of a locked room.
- Hidden story: keeps one locked room no key fits anymore; whatever he sweeps away
  each night comes back by morning.
- Speech style: slow, rural, riddling; trails off as if listening to something
  behind the walls. Thoughts: tired, resigned, counting down.

### Three chosen characters (ours; ids match `src/shared/cast.ts`)

**4. The quiet classmate — Pim** — `id: classmate`, `mapPositionId: map.backRow`
- Public face: the quiet kid in the back row who never raises a hand.
- Hidden story: sees the wrong things before they happen and fills notebook after
  notebook with them; nobody has read page two.
- Speech style: barely above a whisper, literal, states coming horrors as plain
  facts. Thoughts: clear-eyed, unsettlingly calm.

**5. The canteen auntie — Auntie Mei** — `id: auntie`, `mapPositionId: map.canteen`
- Public face: the beloved canteen auntie who always has an extra scoop for you.
- Hidden story: the recipe that keeps the children coming back is older than the
  recipe book, and it needs feeding.
- Speech style: loud, doting, sing-song; every sentence ends in an endearment or
  "did you eat?". Thoughts: bookkeeping — who ate, who is next, what the pot needs.

**6. The school nurse — Nurse Halloway** — `id: nurse`, `mapPositionId: map.sickbay`
- Public face: the calm nurse who makes every scrape feel survivable.
- Hidden story: keeps a ledger of every injury on the grounds; the tally is
  climbing and she already knows whose name is next.
- Speech style: measured, clinical, reassuring in a way that lands like a
  diagnosis. Thoughts: a running tally of what each visit cost the child.

## Intensity rules (1–5)

The visitor picks one level; the chosen level's **label** is shown. The five
levels are a **film-rating ladder** that escalates the horror ceiling: each rung
up is noticeably scarier and more graphic than the one below it. Intensity
drives both the story's tone and how strong the map effects are. The ladder
raises how intense/graphic the horror may get — it **never** loosens the hard
safety limits below (nothing sexual, no real people, no self-harm/suicide, gore
still only from level 4). "R21" here means intense fictional horror, not adult
or sexual content.

The labels and the per-tier `feel`/escalation are owned by the code
(`INTENSITY_LABELS` in `src/shared/timeline.ts`, `INTENSITY_RULES` in
`src/server/prompt.ts`); this table is reconciled to those values.

| Level | Label | Feel | Map effects |
|-------|-------|------|-------------|
| 1 | G | Gentle and uncanny — a faint wrongness, suitable for anyone; nothing frightening-graphic. | Subtle: a flicker, a shadow, one cold detail. |
| 2 | PG-13 | Building dread and suspense, mild scares; no graphic gore. | Light: faint stains, dimming lights. |
| 3 | Mature 18+ | Genuinely frightening: real threat, fear, chase and near-miss tension; still no explicit gore. | Moderate: visible stains, flicker, door creaks. |
| 4 | R21 | Real danger and harm; graphic fictional horror and gore permitted (school setting). | Strong: `bloodstain`, `kaputEyes` begin, `lockedDoorCracks`. |
| 5 | Extreme R21 | The most intense the app goes: maximal graphic fictional horror, visceral dread, a real gut-punch — clearly a league above tier 4. | Maximum: heavy `bloodstain`, `kaputEyes` (X-X), `lockedDoorCracks` open. |

Effects **scale with intensity**: the same effect ids render stronger at higher
levels; they never change the map's layout, only its state. The effect ids are
the five frozen in `src/shared/timelineSchema.ts` (`MAP_EFFECT_KINDS`):
`bloodstain`, `kaputEyes`, `flicker`, `lockedDoorCracks`, `storm`. `storm` is
story-driven, tonally-neutral weather (rain/lightning localised over a room);
it has no gore meaning, so its intensity floor is 1 and it carries no safety
limit of its own. It is separate from — and layers on top of — the global
intensity-driven atmosphere layer (`weatherSvgs`).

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
