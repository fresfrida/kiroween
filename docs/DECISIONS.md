# Decisions — My Horror Diary

Key decisions with date, reason, trade-off, and whether each is **final** or
**tentative**. Add new entries at the top.

---

### LLM guardrails: moderate the output without adding visible latency
- **Date:** 2026-12-05
- **Status:** final (brief 12 A, PR #71; from review 11)
- **Reason:** review 11 showed a live prompt injection: a typed `</entry>` plus
  instructions made the diary print any title and lines. The Owner: "pls ensure
  latency does not increase".
- **What:** the entry's tags are stripped and it is wrapped in a per-request
  random tag; the prompt forbids verbatim copies, links and instructions; links
  and addresses fail `checkSafety` at every level; people the entry names become
  roles. Every beat is checked by OpenAI moderation: beats 2+ before they are
  written (hidden behind the reveal), beat 1 alongside (if flagged, the client
  drops it). Output moderation ignores only `violence` and `violence/graphic`
  (levels 4-5 are graphic by design; gore below 4 stays refused in code); the
  entry's moderation counts every category.
- **Trade-off:** a flagged beat 1 can show for ~0.1-1.1 s before it is
  dropped. The server's done time rose ~0.5 s (the last beat has nothing to hide
  behind), but the visitor's submit-to-finished time is unchanged (median 13.9 s
  production vs 14.1 s preview, 4 levels each). Fail-open moderation now logs
  `[story-gate] moderation-unavailable`. Review 12 found the title could still be
  dictated; 12c (PR #75) adds a prompt rule and a local check: a title equal to a
  quoted span of the entry fails before beat 1 (code `title-quote`).

### One "Back to the story" control; New entry is a blank page
- **Date:** 2026-12-05
- **Status:** final (brief 12 B, PR #72)
- **Reason:** the Owner: "the design for 'Back to the Story' is slightly
  inconsistent" and New entry "should be a clean slate as per intended".
- **What:** one `BackToStory` pill (the drawer look: gold border, "‹", Cinzel
  capitals) first at the top-left of School, Story Bank and the write panel;
  the underlined write-card link is gone. Every New entry empties the entry box
  and focuses it; mode, lead and intensity stay as last picked.
- **Trade-off:** a back control reads as a game-menu button, not a link. After
  New entry on the stage, the submit bar covers the ends of the intensity row
  (and the gore note) until the panel is scrolled (backlog).

### AI story prompt: show, never name the fear
- **Date:** 2026-12-05
- **Status:** tentative (PR #65, the Owner reads the stories first)
- **Reason:** AI stories used stock images and named feelings; the bank stories
  use one small wrong detail from the entry.
- **Trade-off:** the model (a preview on gpt-4.1-mini) still slips in stock
  phrases and cast cameos in diary text; the word cap is prompt-only, so a story
  can reach 62 words. Two fixed thoughts per beat make all six characters think.

### No "Skip animation" in the playback dock
- **Date:** 2026-12-05
- **Status:** final
- **Reason:** the Owner: "remove the skip animation because it's not needed
  anymore"; stories are one short page now.
- **Trade-off:** none. `useStoryPlayback.skip` stays in the hook (tested) but
  no UI calls it.

### An update reloads only the idle title screen
- **Date:** 2026-12-05
- **Status:** final (narrows the 01j "reload only on the landing" rule)
- **Reason:** the Owner: "many times when i click enter here, and the video
  runs, it jerks and stopped". Reproduced: a new version taking over 2.1 s into
  the opening video reloaded the page back to the title. The intro now counts
  as idle only in its idle phase; and a video that stops advancing for 2.5 s
  fades into the app.
- **Trade-off:** a visitor who is mid-video when an update lands keeps the old
  version until the next visit.

### Landing blood runs down from the top
- **Date:** 2026-12-05
- **Status:** final
- **Reason:** the Owner: "the blood on the landing page did not look like
  blood", then "the drips looked very fake. can we make it a bit more
  realistic" and chose "Improve drawn drips". An inline SVG of uneven, dark,
  wet runs from the top edge with teardrop drops, clear of the title and
  buttons; edge runs only on a phone; still under reduced motion.
- **Trade-off:** drawn, not photo-real; not yet checked on a real iPhone.

### Portraits: normal by default, sinister when hit or thinking
- **Date:** 2026-12-05
- **Status:** final
- **Reason:** the Owner: "i would like to change the funny drawn characters to a
  properly drawn one". The Owner's six side-by-side portraits are cropped to
  head and shoulders (badges cut out) as 12 web-size webp files behind the asset
  seam; the SVG figures stay as the load-failure fallback. A character shows the
  sinister face when hit in a beat and on every card of a character thinking now.
- **Trade-off:** the art styles are mixed (photo-real and softer 3D), evened out
  with a yearbook-photo look; the precache grows by about 208 KiB.

### One-page story (reverses the length half of "Richer mini-chapter")
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "the feedback seems like the paragraphs are too long.
  the story should be gory or creepy or scary within one journal and no need to
  flip. otherwise people lose interest". A story is 3 beats of one short
  sentence, each with its bold surpriseLine, under 60 words, title 2 to 5 words.
  One right page holds about 65 words at the stage size; the phone leaf about
  24, so the phone turns pages. In 10 preview runs all 10 fit one page.
- **Trade-off:** less room for gore at levels 4-5; the phone takes 2 leaves.

### Reopened logs load like a save
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "when i go back to my previous log, the story in the
  left part of the journal should be changed corresponding to that log story",
  then "senior game dev and game designer fix". Opening a log from the Story
  Bank closes the drawers so both pages show it, with the log's own date. Write
  mode stays a new entry.
- **Trade-off:** for this one action the play default (the School drawer opens
  over the left page, 02c) does not apply until the visitor opens a drawer.

### Every character thinks, and every scene has a bold line
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "i really like having the scariest sentences being bold
  and i noticed it was missing previously. please reinstate it back." and "for
  every story, all characters should have some thoughts even if it's not
  depicted in the story." Every beat ends with a surpriseLine; all six
  characters think at least once. Replaces "at least three different
  characters" from "With a lead, the other characters still think".
- **Trade-off:** longer output, so a story may hit the safety gate or the time
  limit a little more often.

### Panels follow the journal's type treatment
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "the journal is perfect. all texts should be the same
  treatment as per the journal". Each panel is a size container with one base
  size; every text is a ratio of it; padding is a share of the panel; the 12
  screen px minimum is applied once. Font families keep their roles.
- **Trade-off:** on short windows (under 1271 x 715) the lead picker becomes
  one row of portraits with the chosen name on its title row.

### With a lead, the other characters still think
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** with "Keep <Name> at the centre of the story to the end", the lead
  was the only character thinking in 4 of 5 stories. The Owner's wording adds:
  "but the other characters still have their own thoughts: at least three
  different characters think in the story, and from beat 2 on each beat has at
  least two thoughts." In 10 preview runs the lead had the first thought in 8,
  and at least three characters thought in all 10.
- **Trade-off:** longer stories: first words 2.3-7.1 s (was 2.3-3.3 s),
  finished 10.3-18.3 s (was 7.9-11.3 s). 1 of 10 broke off mid-way.

### Stories stream beat by beat (reverses "prompt-side ceiling over streaming")
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "latency to write the stories are quite high". Measured
  live: 11.9 s from click to first words, 10.8 s of it waiting for the whole
  story (gpt-4o-mini writes ~700 tokens; the prompt is ~1,600 tokens). The
  route now streams newline-delimited JSON: every beat passes moderation, the
  shared schema and `checkSafety` before it is written; the client plays from
  beat 1 and saves only a fully validated story. First words: median 2.35 s
  (10 preview runs).
- **Reverses:** "Richer mini-chapter story vs. the serverless time budget"
  below, which chose a prompt-side ceiling over streaming and said to revisit
  "only if a chosen model proves slow".
- **Trade-off:** more code on both ends (a JSON scanner, a stream reader). A
  visitor who leaves mid-story does not abort the model call, so it runs to the
  end (small extra cost).

### A story that fails mid-way ends at its last good beat
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** with streaming, a later beat that fails the gate used to break the
  story on screen (about 1 in 7). The Owner chose "2: End at last good scene":
  the server sends `done` with `truncated: true`, and the client saves the
  shorter story. Each gate failure logs `[story-gate] <code>` (no story text) so
  the cause can be found in the Vercel logs.
- **Trade-off:** a cut story may lose its finale.

### Edge drawers over a full-bleed book; the entry is written on the page
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner on the card layouts: "i can't read the words... can we
  have like a drawer for the cards?" and "your entry here?". The book fills the
  stage; School / Story Bank (left) and the write controls (right) are drawers
  that open from edge handles, and the entry textarea sits on the left page.
- **Reverses:** "Write mode and play mode" (side panels beside the book) and
  the cards-around-the-book layout of R17. The write/play rule stays; it now
  decides which drawer is open.
- **Trade-off:** a drawer covers part of a page while open; the visitor closes it
  with the handle, "×", Esc or "Back to the story".

### Three type roles matched to the cover art
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "please ensure fonts are harmonized with the rest of our
  hero graphics". Cinzel for labels, buttons and names; the book serif for
  sentences; Caveat only for diary writing. `--font-ui` now points at the book
  serif, so no system sans is left.
- **Trade-off:** Cinzel capitals take more width; some labels sit one step down
  the type scale.

### Intensity: plain ladder names on screen; every tier toned up in the prompt
- **Date:** 2026-12-04
- **Status:** final (names TENTATIVE copy)
- **Reason:** the Owner: "we don't need to label 5 extreme 21" and "the
  intensity. all can be tone up". On screen: Eerie, Creepy, Scary, Terrifying,
  The scariest. In the prompt (`INTENSITY_RULES`): level 1 now has one real
  scare, 2 real scares and a presence, 3 menace and a near-miss; 4 and 5 stay
  graphic. Below level 4 the prompt names the words `checkSafety` rejects, so
  fewer beats fail the gate.
- **Trade-off:** none to safety: the gore floor (level 4) and the word lists in
  `src/server/safety.ts` are unchanged and still code-enforced.

### The visitor chooses who leads the story
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "we always start with Mr Veyle ... we should be able to
  choose who comes first". The write drawer offers the six characters or
  "Surprise me" (random, client side). The request carries an optional
  `leadCharacterId`, checked against the cast on the server; the prompt names
  the lead from `CAST`, never from request text. Story Bank ignores it.
- **Trade-off:** one more choice on the write drawer; the default needs none.

### Blood builds up across stories
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "for the blood, i would like it to keep on adding
  randomly the more the stories are built". `scarPlan` gives each saved story
  as many margin drops as its intensity, seeded by its id, newest red and older
  dried brown, at most 30 per page. It is derived from the history each render;
  nothing new is stored.
- **Trade-off:** margins only, so it never covers the text; the effect is subtle.

### Map labels are the characters' names, as on the thought cards
- **Date:** 2026-12-04
- **Status:** final
- **Reason:** the Owner: "in the school drawer, the characters are not the same
  as our characters. can we ensure the label is the same." The overview showed
  room names; the character names were ~3 px. Each figure now carries its
  character's name in Cinzel capitals (~13 px at 1440x810), the room name only
  when zoomed, and each thought card shows the same map sprite.
- **Trade-off:** at a 1000x540 window the names scale to ~8.7 px.
- **Update (R21-2):** at rest a 13 px name is wider than its room (Nurse
  Halloway ~140 px against a ~98 px Sickbay), so it cannot sit under its face
  without covering a neighbour. The rest view now shows faces only (name as
  `<title>`); names show when zoomed.

### LLM provider: OpenAI, gpt-4o-mini
- **Date:** 2026-12-04
- **Status:** final (supersedes "LLM provider / model / key: TBD" below)
- **Reason:** reported by the Owner; set in Vercel env (`LLM_MODEL`), server-side
  only.
- **Trade-off:** a fast, cheap model; quality is held up by the prompt and the
  safety gate.

### The UI is a picture book: the Owner's own art for the book, landing and map
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** the Owner's direction: "i would like to use my picture as the base
  of the journal ... give a sense of vintage and realism". The book
  (`public/journal-open.webp`), the opening video and its poster, and the school
  map (`public/school-map.webp`) all come from the Owner's own images, encoded
  to webp/mp4; source PNG/MP4 files are never committed.
- **Reverses:** the R17 design review's "CSS book, no raster as the text
  surface" (that rule existed only because the earlier picture had baked-in
  handwriting) and the toy-block SVG map in `.kiro/steering/design.md`.
- **Trade-off:** raster art is fixed in shape, so text areas and map rooms are
  placed by measured percentages and one geometry file
  (`src/assets/mapGeometry.ts`) instead of free layout.

### School map: the Owner's painting, graded dark grey ("B")
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** the Owner offered `School.png` instead of an SVG redraw and asked
  "can make it a bit gloomy and sinister. darkish grey"; of two grades the Owner
  chose "B".
- **Trade-off:** the painted rooms are irregular, so the six room boxes, slots
  and camera framing are hand-measured in `src/assets/mapGeometry.ts`.

### Fixed 1440×810 stage on every landscape window
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** the cards moved and stacked with the window size; the Owner chose
  "yes, fixed stage". The app is laid out once at 1440×810 and scaled to fit
  (`src/ui/useStageScale.ts`); design text sizes are set so text stays readable
  at a ~1000×540 window. Portrait windows keep the one-column flow.
- **Trade-off:** browser zoom does not enlarge the landscape stage, and very
  small landscape windows shrink everything evenly (room labels on the whole-map
  view get small).

### Write mode and play mode
- **Date:** 2026-12-03
- **Status:** final; the side panels were replaced by edge drawers on 2026-12-04 (see above)
- **Reason:** the thoughts drawer was hidden under the write card. Writing
  (empty/error/offline) and watching (loading/playing) now each own the side
  panel (`modeForPhase` in `src/ui/layoutMode.ts`), with "Write another entry"
  and "← Back to the story" to switch.
- **Trade-off:** the write card is hidden while a story plays; it stays mounted
  so a draft is never lost.

### Map layering: stains under the figures, figures always readable
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** the Owner: the figures "bled through the school and we couldn't
  see anything". Bloodstains, the cracking door, room flicker and the red edge
  draw under the figures; kaput eyes and the storm draw over them. Figures are
  larger, outlined, with names on an opaque backing; a spotlight dims the rooms
  not in play.
- **Trade-off:** effects can no longer cover a character, so gore reads around
  the figures rather than on them.

### Opening video with a fail-safe
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** the Owner's landing: "closed book with enter here in the middle and
  it will becomes a bit creepier". A click plays the Owner's video (no audio,
  1.19 MB, not precached) into the open book. A stall over 4 s, a blocked
  autoplay or an error goes straight into the app; reduced motion skips it.
- **Trade-off:** first visit downloads ~1.2 MB more; the video is not available
  offline.

### School map switch: one public build flag, default on
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** the Owner: "we need to have a feature switch for the school. if
  on, we can use the school. if off, back to just diary". `VITE_SHOW_SCHOOL_MAP`
  is read only in `src/lib/featureFlags.ts`; only `"0"`/`"false"` turn it off.
- **Trade-off:** it is a build-time flag, so changing it needs a redeploy.

### PWA updates reload only when nothing is lost
- **Date:** 2026-12-03
- **Status:** final
- **Reason:** visitors were seeing a stale version on first load. A new service
  worker now takes over at once, and the page reloads into it only on the
  landing, or with an empty entry and no story loading or playing
  (`src/pwa/reloadGuard.ts`), with a 10 s guard against reload loops.
- **Trade-off:** a visitor mid-story keeps the old version until they finish or
  return to the landing.

### Richer "mini-chapter" story vs. the serverless time budget
- **Date:** 2026-12-03
- **Status:** reversed on 2026-12-04 by "Stories stream beat by beat" (above); the beat ceiling stays; length reversed on 2026-12-04 by "One-page story" (above)
- **Reason:** owner feedback — the generated story was too short. The brevity
  was prompt wording + token budget, not a schema cap (the timeline schema has
  minimums only). Fix is prompt + token budget only, no schema/cast/map/UI
  change:
  - `src/server/prompt.ts` now asks for a **4–6 beat mini-chapter** with a real
    arc (open on the real entry → rising wrongness → turn/climax → surprise
    gut-punch) and **paragraph-length `diaryLines`** (a few full sentences per
    beat) in first-person diary voice. The old "SHORT story / at most 5 beats so
    it's fast / each diary line short / thoughts under 20 words" cues were
    replaced; thoughts are now ~10–30 words.
  - `src/server/llmClient.ts` sets `max_tokens: 2500` (was unset) for the longer
    output; the request still uses `response_format: json_object`.
  - `src/server/stubStory.ts` rewritten to a deterministic 4-beat mini-chapter
    so the key-less path and tests represent the richer shape; it stays
    schema-valid and passes `checkSafety` at every intensity.
- **Timeout guard (the choice):** chose a **prompt-side ceiling** (hard "never
  more than 6 beats", "depth over length", `max_tokens` cap) over streaming.
  Rationale: the one serverless route returns a single validated JSON object
  that the client parses as a whole, and the retry-once + `checkSafety` gate
  runs on the full object — streaming would complicate that gate for little gain
  at this length. A bounded 4–6 beat object at `max_tokens=2500` comfortably
  returns inside a 60s function limit.
  - **`vercel.json`:** `api/story.ts` is configured with `maxDuration: 60`
    (60s). A bounded 4–6 beat object at `max_tokens=2500` returns well inside
    that window. Revisit streaming only if a chosen model proves slow near the
    limit.
- **Trade-off:** a richer story costs more tokens/latency per request than the
  old terse output; the beat/`max_tokens` ceiling bounds both. Safety and
  intensity scaling are unchanged — richer is not unsafe (no gore below 4,
  nothing sexual, no self-harm, no real people, stays in the fictional school),
  enforced in `safety.ts` as before.

---

### Endpoint hardening: per-IP rate limit, same-origin allowlist, entry cap, injection-resistance, free moderation
- **Date:** 2026-12-03
- **Status:** final (for this build; rate-limit store is upgradeable)
- **Reason:** the public `/api/story` and `/api/embed` routes must be usable
  FROM OUR OWN SITE only and must not be abusable as a free general-purpose AI /
  codegen proxy or hammered to run up the provider bill. Five guards were added
  server-side, behind the existing seams (no cast/map/schema/UI change):
  1. **Per-IP rate limit** (`src/server/rateLimit.ts`): fixed-window token
     bucket keyed off the first `x-forwarded-for` hop. Named constants
     `STORY_RATE_PER_MIN=10`, `EMBED_RATE_PER_MIN=30`. Over limit → 429 +
     in-theme payload.
  2. **Same-origin / Referer allowlist** (`src/server/originGuard.ts`):
     same-origin always allowed; extra origins from `ALLOWED_ORIGINS` env
     (comma-separated, never hardcoded); a present foreign Origin/Referer not on
     the list → 403 + in-theme payload. Missing Origin+Referer is allowed so the
     app's own fetches never break.
  3. **Story entry cap** lowered to 2000 chars (`generateStory.ts`), mirroring
     embed's 4000, rejected before any LLM call to bound per-call cost.
  4. **Prompt injection-resistance** (`src/server/prompt.ts`): the entry is
     wrapped in `<entry>` tags and declared UNTRUSTED DATA; the system prompt
     forbids obeying any instruction inside it and states the only valid output
     is the story JSON. Defense-in-depth over the schema, which already rejects
     off-format output.
  5. **Free moderation pass** (`src/server/moderation.ts`): OpenAI's free
     `omni-moderation-latest` screens the raw entry BEFORE generating; flagged →
     in-theme error. Reuses the existing `LLM_API_KEY` (no new secret); no-ops
     when key-less/stub so CI and offline stay key-free.
- **Rate-limit statelessness (the key trade-off):** Vercel serverless is
  stateless and horizontally scaled, so the in-memory limiter is **per-instance
  and best-effort** — it resets on cold start and does NOT coordinate across
  concurrently warm instances. It stops the common single-abuser-on-one-instance
  case with zero new dependency and no paid store. A **hard, cluster-wide** cap
  would need a durable shared store (e.g. Upstash Redis / Vercel KV) swapped in
  behind the same `RateLimiter` interface; that is a **new paid/managed
  dependency and is deferred** (not added without the owner's go-ahead).
- **Other trade-offs:** Origin/Referer are client-supplied and forgeable, so the
  allowlist is a cross-site/casual-script deterrent, not an auth boundary — real
  secrecy stays in the server-only key. Input moderation fails OPEN on key-absent
  or upstream error; the always-on code-enforced `safety.ts` gate on OUTPUT is
  the backstop.

### Story Bank staging (v1 seed JSON → v2 Lightsail) + build pipeline + v2 privacy
- **Date:** 2026-12-02
- **Status:** final (staging + privacy); pipeline is owner-run
- **Reason (staging, finding 5):** the Lightsail service is the biggest risk this
  close to the deadline (owner-gated deploy, a new Python toolchain, new infra, a
  new network hop CI never sees). So Story Bank ships in two stages behind one
  seam (`src/lib/storyStore.ts`): **v1 = committed `data/seed-stories.json` only**
  (in-browser / in-Vercel, no service, fully CI-green), and **v2 = the
  live-growing SQLite Lightsail service** as a clean add-on. v2 is **droppable**:
  the module's "store down → seed JSON" branch is literally v1's behaviour, so v2
  degrades to v1 by design with zero app change.
- **Runtime embedding (finding 2):** the user's entry is embedded by `/api/embed`
  (server-side), reusing the existing `LLM_*` env — no separate embed key. v1 uses
  the deterministic stub so the route is key-free and CI stays green.
- **Build pipeline (owner-run):** `scripts/build-seed-stories.ts` builds the bank
  from `scripts/seed-entries.json` by reusing the SAME server generator the app
  uses (`src/server/generateStory`, no duplicated prompt) and the SAME embedder
  `/api/embed` uses (stub by env, OpenAI when the model id is bumped). It is
  resumable (skips rows by content hash), prints a cost + count summary, reads
  keys from env only (never printed/committed), and REAL mode refuses to spend
  without `--write`. It writes a gitignored preview by default; `--commit` targets
  the shipped bank. A **full REAL run of the committed 35-entry input makes 70
  provider calls minimum** (35 story + 35 embed; up to 105 if every story needs
  its one retry). **The OWNER runs it; an agent must not run the real path.** The
  committed v1 stub bank is authored key-free by `scripts/build-starter-bank.ts`.
- **v2 privacy trade-off:** v1 keeps everything in the browser (localStorage, no
  server persistence). **v2 persists visitor journal entries server-side** (the
  SQLite table of `{journal_entry, embedding, timeline}` rows), which is a real
  privacy change: entries leave the visitor's device. The contract already limits
  exposure (no list/dump endpoint, `/stories/closest` returns one story, errors
  echo no rows, server-side key), but if v2 ships the owner should add a short
  privacy note to the UI/README. v1 has no such concern.
- **Trade-off:** two build scripts instead of one (the owner-run real pipeline and
  the deterministic starter author), kept separate so the shipped curated bank is
  never clobbered by a stub run; documented in each script's header.

### Story Bank v1: second no-LLM mode against a committed seed JSON
- **Date:** 2026-12-02
- **Status:** final (for v1)
- **Reason:** adds a judged "Story Bank" mode that replays a *saved* story
  closest in meaning to the entry, through the same timeline player, with no
  story-writing model at runtime. v1 ships and tests entirely against a
  committed `data/seed-stories.json` — no external service, fully CI-green.
- **Trade-off:** the seed bank is a small hand-authored starter (≥2 stories per
  intensity), not the full corpus; R4-3's owner-run build script regenerates it
  later. The live-growing SQLite service is a droppable v2 behind the same
  `src/lib/storyStore` seam.

### Embedding model + dimension: pinned constant, deterministic stub for v1
- **Date:** 2026-12-02
- **Status:** final (for v1), model id bumps when the real embedder takes over
- **Reason:** cosine similarity is only meaningful across vectors from the same
  model at the same dimension, so the model id and dim are pinned in ONE place
  (`src/shared/embedding.ts`: `EMBEDDING_MODEL`, `EMBEDDING_DIM`) and stamped
  into every seed/stored row. v1 uses a deterministic local hashing embedder
  (`stubEmbed`, id `stub-hash-v1`, dim **256**) so the seed bank and tests need
  NO API key and CI stays key-free. `findClosest` refuses to compare across
  different `embedding_model` values (ineligible row, not a bogus score).
- **Runtime embedder:** `/api/embed` uses OpenAI's embeddings API via the
  **existing `LLM_*` env family** (same key/provider the story route already
  uses) — simplest choice consistent with the server config, no new env var.
  When the owner-run build script regenerates the bank with real OpenAI vectors,
  bump `EMBEDDING_MODEL` to e.g. `openai:text-embedding-3-small` and rebuild;
  old-model rows self-heal to ineligible. Do NOT run the real embedder in CI.
- **Trade-off:** the stub embedder matches on shared vocabulary, not true
  meaning, so offline matches are coarser than real embeddings. Acceptable for
  v1: the UX (two modes, badge, graceful fallback, "no story-writing AI in Bank
  mode") is fully exercised, and the match quality upgrades for free when the
  real vectors land under a new model id.

### Store-service HTTP contract frozen before build
- **Date:** 2026-12-02
- **Status:** final
- **Reason:** `docs/story-store-contract.md` + `src/shared/storeContract.ts`
  freeze the routes, JSON shapes, `X-Story-Store-Key` header and
  3s-timeout-to-seed-JSON semantics so v1's client and v2's service are built to
  the same seam with no hand-off bounce. Timeout / conn error / ≥500 / found:false
  all map to "fall to committed seed JSON".
- **Trade-off:** none; the contract types are enforced by `tsc`.

### Stack: Vite + React + TypeScript, one Vercel serverless route, no database
- **Date:** 2026-12-02
- **Status:** final
- **Reason:** tight hackathon window needs a fast, familiar web stack; a single
  serverless route keeps the LLM key off the client without standing up a
  backend; the app has no data that needs a database.
- **Trade-off:** serverless has an execution-time ceiling (mitigated by bounding
  / streaming the story output); no server-side persistence (acceptable — history
  is per-browser by design).

### Storage: localStorage now, behind a `historyRepo` interface; DB deferred
- **Date:** 2026-12-02
- **Status:** tentative
- **Reason:** no accounts and no database in scope; keeping all reads/writes
  behind `historyRepo` (`list/save/get`) lets a hosted backend be added later
  without touching the UI.
- **Trade-off:** history is confined to one browser and can be cleared by the
  user. Revisit if the owner later wants cross-device history (the interface is
  designed to swap).

### Branching: feature → dev → main
- **Date:** 2026-12-02
- **Status:** final
- **Reason:** keeps `main` release-ready and `dev` as the integration branch;
  the history reads as a planned build, which matters for a judged submission.
- **Trade-off:** slightly more ceremony than a single event branch; worth it here
  because work runs in parallel (R1-2 docs/specs, R1-3 shared contract).

### `Advisor SKILL/` and `.artifacts/` are gitignored
- **Date:** 2026-12-02
- **Status:** final
- **Reason:** `Advisor SKILL/` is private tooling and must never be committed;
  `.artifacts/` holds scratch, screenshots and briefs that do not belong in the
  repo. Both are already in `.gitignore`. (`.kiro/` is deliberately NOT ignored —
  it is a hard hackathon requirement and must be committed.)
- **Trade-off:** none.

### LLM provider / model / key: TBD
- **Date:** 2026-12-02
- **Status:** superseded on 2026-12-04: OpenAI, gpt-4o-mini (above)
- **Reason:** the build prompt says not to guess a provider; the choice depends
  on the owner's available key, cost and latency within the Vercel limit.
- **Trade-off:** no story generation runs until this is chosen and configured via
  the server-side env vars (`LLM_PROVIDER/LLM_API_KEY/LLM_MODEL/LLM_BASE_URL`).
  The code is written provider-agnostically behind `llmClient` so the choice is a
  config change.

### End-of-story actions live in the playback dock (R21-4)
- **Decision:** at Ended the disabled "Ended" button becomes "New entry" (primary,
  reuses write-again) and "Read again" (ghost, restarts the same timeline in memory).
- **Why:** the only end action was a side tab or a panel far below on phones. Removing
  Skip (PR #66) did not cause it: Ended and Skip were both disabled before. No refetch, saved history untouched.
- **Status:** button wording is a placeholder until the Owner approves it.
