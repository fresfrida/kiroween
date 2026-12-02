# Tasks — Story Bank (second, no-LLM mode)

> Depends on the shared contract (`src/shared/timeline.ts`,
> `src/shared/timelineSchema.ts`) and the pinned embedding constant
> (`src/shared/embedding.ts`). If any is missing, stop and flag it; do not
> redefine those types here. The v2 HTTP seam is frozen in
> `src/shared/storeContract.ts` + `docs/story-store-contract.md`.

- [ ] **1. Pin the embedding model + dim** (`src/shared/embedding.ts`).
  - One exported `EMBEDDING_MODEL` + `EMBEDDING_DIM`; nothing hardcodes a model
    name. v1 id `stub-hash-v1`, dim 256. _Requirement: R3._

- [ ] **2. Deterministic stub embedder** (`src/lib/stubEmbed.ts`).
  - Pure, key-free, length `EMBEDDING_DIM`; same text → same vector. _R3, R4._

- [ ] **3. Embed route** (`api/embed.ts`).
  - `POST /api/embed → { embedding, model }`. Stub while the pinned model is the
    stub id; OpenAI via `LLM_*` env once bumped. `200 {error:true}` on failure.
    Key server-side only, never logged. _Requirements: R4, R7._

- [ ] **4. Retrieval** (`src/lib/storyBank.ts`).
  - `cosineSimilarity`, `findClosest` (intensity filter → highest cosine;
    nearest-intensity + approximate notes; cross-model rows ineligible),
    `keywordMatch`, `embedText`, `SIMILARITY_THRESHOLD`, the `BankEntry` type.
    _Requirements: R2, R3, R4._

- [ ] **5. Seed bank loader** (`src/lib/seedBank.ts`) importing
  `data/seed-stories.json` as the typed bank. _Requirement: R2._

- [ ] **6. v2 store client** (`src/lib/storyStore.ts`) to the frozen contract;
  3s timeout; timeout / conn error / `>=500` / `found:false` all fall through to
  the seed JSON; v1 never configures it. _Requirements: R6, R7._

- [ ] **7. Orchestrator** (`src/lib/produceStory.ts`) — the fallback decision
  tree: live → 200/valid badge + fire-and-forget save; live miss → bank with the
  slow-diary note; bank mode → embed → findClosest → keyword overlap; always a
  seed story. Bank mode NEVER calls `/api/story`. _Requirements: R1, R5, R6._

- [ ] **8. Mode toggle** (`src/lib/useMode.ts`) persisted in localStorage; badge
  in the UI. _Requirement: R1._

- [ ] **9. Build + review scripts** (owner-run; see the note below).
  - `scripts/seed-entries.json` — plain entries, ≥5 per intensity, across the six
    cast places.
  - `scripts/build-seed-stories.ts` — reuse `generateStory` + the pinned embedder
    (no duplicated prompt); resumable; cost + count summary; keys from env only;
    REAL mode dry-runs without `--write`; writes a gitignored preview by default,
    `--commit` for the shipped bank.
  - `scripts/build-starter-bank.ts` — authors the committed v1 stub bank
    (deterministic, key-free).
  - `scripts/review-bank.ts` — read-only; prints each story's title, intensity,
    first lines so the owner can prune weak stories. _Requirements: R2, R3._

- [ ] **10. Tests.**
  - `findClosest`: intensity filter, approximate notes, cross-model row ineligible.
  - Fallback: live miss → bank; bank mode never calls `/api/story` (fetch spy).
  - Seed bank: ≥2 per intensity, every row schema-valid + safety-passing, every
    embedding the pinned length + model.
  - Bundle: built `dist/` contains no store key or direct store module reference.
  - Build pipeline (stub): seed entries generate valid, safe stories; the stub
    embedder is deterministic + pinned. _Requirements: R2, R3, R5, R7._

- [ ] **11. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.**

### Owner-run-in-Kiro note
Authoring and running this spec inside the **Kiro IDE** (opening the spec, having
Kiro generate tasks/code from it, iterating) is the **owner's** to do so the
`docs/KIRO_LOG.md` reflects real Kiro use. Likewise, the build pipeline
(`scripts/build-seed-stories.ts`) is **owner-run**: it can COST MONEY in REAL
mode (it calls the LLM + embedding provider), it reads keys from env only, and an
agent must not run its real path. Do **not** claim Kiro (or an agent) authored or
ran anything it did not — leave the KIRO_LOG blanks for the owner to fill with
what actually happened in Kiro.
