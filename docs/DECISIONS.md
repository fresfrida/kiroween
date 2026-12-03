# Decisions — My Horror Diary

Key decisions with date, reason, trade-off, and whether each is **final** or
**tentative**. Add new entries at the top.

---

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
- **Status:** final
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
- **Status:** final (for this build)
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
- **Status:** tentative — **owner to decide**
- **Reason:** the build prompt says not to guess a provider; the choice depends
  on the owner's available key, cost and latency within the Vercel limit.
- **Trade-off:** no story generation runs until this is chosen and configured via
  the server-side env vars (`LLM_PROVIDER/LLM_API_KEY/LLM_MODEL/LLM_BASE_URL`).
  The code is written provider-agnostically behind `llmClient` so the choice is a
  config change.
