# Story-store HTTP contract (frozen)

The HTTP contract between the app's `src/lib/storyStore.ts` client and the future
live-growing SQLite service (Lightsail). It is **frozen**: neither side changes
it unilaterally. v2 (the service) is built to exactly these shapes; v1 (this
repo) is built to them but always falls through to the committed seed JSON.

TypeScript shapes: [`src/shared/storeContract.ts`](../src/shared/storeContract.ts).
`tsc` catches drift between the two sides.

## Transport

- **Base URL** from env `STORY_STORE_URL` (server-side only, never `VITE_`).
- **Auth:** every request carries header `X-Story-Store-Key: <STORY_STORE_KEY>`
  (except `GET /health`). Key is server-side only; it must never reach the
  browser bundle, logs or error messages — the same rule the repo enforces for
  `LLM_API_KEY`.
- **Bodies:** `application/json; charset=utf-8`.
- **Transport must be HTTPS end-to-end.** A shared-secret header over plain HTTP
  is a leaked key. The key authenticates "a Vercel route is calling", nothing
  finer — acceptable because there is exactly one legitimate caller.

## Endpoints

### `GET /health`
Liveness only. No auth. Leaks nothing — no row counts, no samples.

- `200 {"status":"ok"}`

### `POST /stories` — save on successful Live-AI generation
Request body:

```json
{
  "journal_entry": "string",
  "intensity": 1,
  "embedding": [0.0],
  "embedding_model": "string",
  "timeline_json": { "...": "a schema-valid Timeline" },
  "source": "seed | live"
}
```

Responses:

- `201 {"saved": true,  "id": "string", "skipped_duplicate": false}`
- `200 {"saved": false, "id": null,     "skipped_duplicate": true}` — when
  similarity `> 0.95` to an existing row (duplicate skipped)
- `400 {"error":"invalid_body","detail":"string"}` — schema/size violation
- `401 {"error":"unauthorized"}` — bad/missing key

### `POST /stories/closest` — retrieve the single closest story
Request body:

```json
{ "embedding": [0.0], "embedding_model": "string", "intensity": 1 }
```

Responses (both `200`):

- `{"found": true, "timeline_json": { "..." }, "similarity": 0.0, "matched_intensity": 1, "source": "seed | live"}`
- `{"found": false}` — table empty / no eligible row; client then falls to the
  committed seed JSON
- `400` / `401` as above

`embedding_model` is **mandatory** in every body. The service must reject a
`/stories/closest` whose model disagrees with the stored rows' model: those rows
are ineligible, not scored with a meaningless number (see
[`src/shared/embedding.ts`](../src/shared/embedding.ts)).

## Client timeout / failure semantics (v1 and v2)

The client aborts any store call at **3s** (`STORE_TIMEOUT_MS`). These ALL map to
the one outcome **"store unusable → fall to the committed seed JSON"**:

- timeout / abort
- connection error
- HTTP `>= 500`
- `found: false`

`400` / `401` are config bugs: logged server-side, and the client still falls
through to the seed JSON so the user never sees a break. The store is
**best-effort, never a hard dependency**. In v1 the store is never configured,
so every call falls through — which is exactly the v1 behaviour. v2 plugs in with
zero app change.

## Save is fire-and-forget

On a valid Live-AI story the client renders the Timeline to the user FIRST, then
attempts the save asynchronously. A save failure / timeout / down box / bad key
produces **zero** user-visible change (logged only). The save is never awaited
before the story is returned. This is the single most important correctness rule
in the fallback design.

## Security notes (for the v2 service)

- Parameterised queries only — journal entries are free user text; never
  string-build SQL.
- No list/dump endpoint. `/stories/closest` returns exactly one story, never a
  browsable corpus.
- Error responses never echo stored rows or stack traces.
- Hard max body size; cap embedding length at `EMBEDDING_DIM`; mirror the
  4000-char entry cap the story route already enforces.
- `/health` leaks nothing.
