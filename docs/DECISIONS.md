# Decisions — My Horror Diary

Key decisions with date, reason, trade-off, and whether each is **final** or
**tentative**. Add new entries at the top.

---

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
