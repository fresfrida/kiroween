# Requirements — Story Bank (second, no-LLM mode)

## Purpose

A second production mode for My Horror Diary. Alongside **Live AI** (which calls
the LLM through `/api/story`), **Story Bank** replays the *saved* story closest
in meaning to the visitor's entry — through the **same timeline player** — with
**no story-writing model at runtime**. It ships and tests entirely against a
committed `data/seed-stories.json`; a live-growing store is a droppable v2 behind
one seam.

## Context

- Steering: `.kiro/steering/product.md` (cast, intensity, safety),
  `.kiro/steering/tech.md` (stack, env vars, Story Bank rules),
  `.kiro/steering/design.md` (badge, states).
- Plan review: `.artifacts/plan-review-r4.md` findings 2 (embedding-model
  pinning) and 5 (ship v1 seed-JSON first, v2 Lightsail droppable).
- Shared contract: `src/shared/timeline.ts`, `src/shared/timelineSchema.ts`,
  `src/shared/embedding.ts` (pinned model/dim), `src/shared/storeContract.ts`
  (the frozen v2 HTTP seam). This spec imports those; it does not redefine them.

## User-facing behaviour

1. A mode toggle lets the visitor choose **Live AI** or **Story Bank**; the choice
   persists (localStorage) and shows a badge on the result ("Live AI" / "Story
   Bank").
2. In Story Bank mode the visitor's entry is embedded and matched to the closest
   saved story at the chosen intensity; the matched story plays back exactly like
   a live one (diary lines, surprise line, thoughts, map effects).
3. If the match is approximate (below threshold, or a different intensity), an
   in-theme note says so ("the closest saved story…"); the visitor is never shown
   an empty state.
4. In Live AI mode, a failed/slow/offline generation **falls back** to Story Bank
   with the note "the live diary was slow — here is the closest saved story."
5. No story-writing model runs in Story Bank mode — only the embedding route.

## Requirements

### R1 — Two modes, one player, a badge
- A `Mode = 'live' | 'bank'` toggle, persisted in localStorage, drives which
  path `produceStory` takes. Both paths return the same `Timeline` the existing
  player renders; the result carries a `source` badge ('live' | 'bank') and an
  optional in-theme `note`, both OUTSIDE the strict `Timeline` shape.

### R2 — Retrieval over the committed seed bank
- `data/seed-stories.json` holds reviewed stories (**≥5 per intensity 1–5** in
  the full build), each a schema-valid, safety-passing `Timeline` plus the entry
  it was built from and its embedding.
- `findClosest(queryEmbedding, intensity, bank)` filters to the requested
  intensity, then picks the highest cosine similarity; if none at that intensity,
  it uses the nearest intensity and notes it; below `SIMILARITY_THRESHOLD` it
  still returns the closest but marks it approximate.

### R3 — Embedding model / dimension pinning (finding 2)
- The embedding model id and dimension are a **single pinned constant**
  (`src/shared/embedding.ts`: `EMBEDDING_MODEL`, `EMBEDDING_DIM`). Four places
  must agree: the seed JSON embeddings, the `/api/embed` route, the save path,
  and `findClosest`. Nothing hardcodes a model name.
- Every seed/stored row is **stamped** with its `embedding_model`. `findClosest`
  (and the v2 service) **refuse to compare across models**: a row with a
  different model is ineligible, never scored with a meaningless number.
- Switching models (X→Y) invalidates old vectors: bump the constant, rebuild the
  seed JSON, and let the live table self-heal (old-model rows ineligible). No
  mixing. Recorded in `docs/DECISIONS.md`.

### R4 — Runtime embedding + graceful fallback
- The visitor's entry is embedded server-side via `/api/embed` (same key rule as
  `/api/story`; key never reaches the browser). In v1 the pinned model is the
  deterministic local stub (`stub-hash-v1`), so the route needs **no key** and CI
  is green.
- If embedding is unavailable, the client falls back to a keyword-overlap match
  over the seed JSON — still "no story-writing model", just a cruder match. There
  is **always** a seed story to show (never an empty state).

### R5 — No story-writing model in Story Bank mode
- On the bank path, the only model call that can happen is `/api/embed`. The Live
  provider (`/api/story`) is never called. Enforced by a test that spies on fetch.

### R6 — The v2 store seam (droppable)
- All store access goes through one module (`src/lib/storyStore.ts`) implementing
  the frozen contract (`src/shared/storeContract.ts`, `docs/story-store-contract.md`):
  `GET /health`, `POST /stories` (fire-and-forget save), `POST /stories/closest`.
- The store is **best-effort, never a hard dependency**: timeout (3s) / connection
  error / `>=500` / `found:false` all map to "fall to the committed seed JSON". In
  v1 the store is never configured, so every call falls through — which is exactly
  v1's behaviour. v2 plugs in with zero app change.
- On a successful Live-AI story, the client renders FIRST, then fire-and-forget
  saves to the store; a save failure produces zero user-visible change.

### R7 — Secret + privacy handling
- `STORY_STORE_URL` / `STORY_STORE_KEY` and any embed config are **server-side
  only**, never `VITE_`-prefixed, never in the client bundle (enforced by a test
  that greps the built `dist/`).
- v2 persists visitor journal entries server-side; that is a privacy change from
  v1's browser-only storage and is recorded in `docs/DECISIONS.md`.

## Acceptance

- Toggling to Story Bank and submitting an entry plays back a saved story with a
  "Story Bank" badge; an approximate match shows the in-theme note.
- A forced Live-AI failure falls back to a Story Bank story with the slow-diary
  note; offline shows the offline state.
- `findClosest` returns no cross-model match (a differently-stamped row is
  ineligible); the seed bank has ≥2 stories per intensity (≥5 in the full build).
- No bank-path code calls `/api/story`; the built bundle contains no store key or
  direct store module reference.
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` all pass.
