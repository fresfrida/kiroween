# Design — Story Bank (second, no-LLM mode)

## Where each piece runs

- **Client:** the mode toggle, retrieval (`findClosest` / keyword overlap over
  the committed seed JSON), the badge + note, and the fallback decision tree.
- **Server (Vercel routes):** `/api/embed` embeds the entry (key server-side);
  the future v2 store is reached only by a server route, never the browser.
- **No story-writing model on the bank path.** The only model call in Story Bank
  mode is `/api/embed`.

## Modules (separation of concerns)

- `src/shared/embedding.ts` — the pinned `EMBEDDING_MODEL` + `EMBEDDING_DIM`.
  Single source of truth; everything that embeds reads it.
- `src/lib/stubEmbed.ts` — deterministic local hashing embedder (v1, key-free),
  stamped `stub-hash-v1`.
- `api/embed.ts` — `POST /api/embed → { embedding, model }`. Stub while the pinned
  model is `stub-hash-v1`; OpenAI (via the existing `LLM_*` env) once the model id
  is bumped. Returns `200 {error:true}` on failure (client then keyword-matches).
- `src/lib/storyBank.ts` — `cosineSimilarity`, `findClosest` (intensity filter →
  highest cosine, cross-model rows ineligible), `keywordMatch` fallback,
  `embedText` (calls `/api/embed`), `SIMILARITY_THRESHOLD`, the `BankEntry` type.
- `src/lib/seedBank.ts` — imports the committed `data/seed-stories.json` as the
  typed bank (bundled with the client).
- `src/lib/storyStore.ts` — the v2 HTTP client to the frozen contract; always
  falls through to the seed JSON in v1.
- `src/lib/produceStory.ts` — the orchestrator that chains mode → live/bank →
  fallback and attaches the badge + note.
- `src/lib/useMode.ts` — the persisted mode toggle (localStorage).
- `scripts/build-seed-stories.ts` — OWNER-RUN pipeline that builds the bank from
  `scripts/seed-entries.json`. `scripts/build-starter-bank.ts` authors the
  committed v1 stub bank. `scripts/review-bank.ts` prints the bank to eyeball it.

## Data flow

### Build (offline, owner-run) — `scripts/build-seed-stories.ts`
```
seed-entries.json (plain "Dear diary" entries, ≥5 per intensity)
  → generateStory({entry, intensity})      // SAME server generator /api/story uses
  → parseTimeline + checkSafety            // schema + safety gate (reused, not copied)
  → embed(journal_entry)                   // SAME embedder /api/embed uses (stub or OpenAI)
  → row { journal_entry, intensity, embedding, embedding_model, timeline, source:"seed" }
  → data/seed-stories.json                 // the committed bank the client bundles
```
The pipeline reuses app code (no duplicated prompt/logic), is resumable (skips
rows already present by content hash), prints a cost + count summary, reads keys
from env only, and never spends without an explicit flag. It writes a gitignored
preview by default; committing the shipped bank is the owner's deliberate action.

### Retrieve (runtime) — `produceStory('bank', …)`
```
entry
  → embedText(entry)  →  /api/embed  →  queryEmbedding (model-stamped)
      embed fails? → keywordMatch(entry, intensity, SEED_BANK)
  → storeGetClosest(...)        // v2 store first; v1 always falls through
  → findClosest(queryEmbedding, intensity, SEED_BANK)   // cosine, cross-model ineligible
  → Timeline + source:'bank' + optional note → the existing player
```

### Fallback decision tree (finding 3)
```
offline            → offline state (no generation; history still readable)
mode 'live'        → POST /api/story (client timeout)
    200 + valid    → badge "Live AI";  THEN fire-and-forget save to store
    error/timeout/ → Story-Bank retrieval, note:
    network/>=500     "the live diary was slow — here is the closest saved story."
mode 'bank'        → embed → findClosest; embed fail → keyword overlap
last resort        → there is ALWAYS a seed story; never an empty state
```

## Embedding-model pinning (finding 2)

Cosine is only meaningful across vectors from the **same model at the same
dimension**. The model name and dim are a **pinned constant**, not a free env var,
because a silent change corrupts every stored similarity. Every row is stamped
with `embedding_model`; `findClosest` and the v2 service skip any row whose model
differs (ineligible, not a bogus score). Migration X→Y: bump the constant, rebuild
the seed JSON, let the live table self-heal. The provider/key for the *runtime*
embedder still comes from env (the existing `LLM_*` family); only the model id and
dim are pinned.

## The v2 store seam (droppable)

`docs/story-store-contract.md` + `src/shared/storeContract.ts` freeze the routes,
JSON shapes, `X-Story-Store-Key` header, and 3s-timeout-to-seed-JSON semantics.
v2 is a FastAPI + SQLite service on Lightsail that implements exactly these shapes
and grows its table as Live-AI stories are saved. It is **droppable**: if it never
deploys, the module's "store down → seed JSON" branch is literally v1's behaviour,
so v2 degrades to v1 by design with zero app change. Security of the service:
parameterised queries only, no list/dump endpoint, `/stories/closest` returns one
story, errors echo no rows, hard body-size + embedding-length caps.

## Fire-and-forget save

On a valid Live-AI story the client renders the Timeline FIRST, then attempts the
save asynchronously. A save failure / timeout / down box / bad key produces zero
user-visible change (logged only). The save is never awaited before the story is
returned — the single most important correctness rule in the fallback design.

## States (design steering)

- **Loading:** in theme ("the diary is writing back…").
- **Approximate match:** in-theme note under the Story Bank badge.
- **Error:** friendly in-theme message (only if the bank is truly empty — it is
  not, with the committed seed).
- **Offline:** clearly offline; bank retrieval of the bundled seed still works for
  the keyword path, story generation is online-only.
