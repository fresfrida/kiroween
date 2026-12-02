# Tech steering — My Horror Diary

Authoritative companion to `docs/ARCHITECTURE.md`. Where both mention a detail,
`docs/ARCHITECTURE.md` and this file must agree; this file adds the conventions
and env-var rules Kiro should follow when generating code.

## Stack

- **Frontend:** Vite + React + TypeScript, single-page app. All UI, the school
  map, story playback and diary history run in the browser.
- **Server:** exactly **ONE** serverless API route (Vercel). It takes the
  journal entry + intensity + cast, calls the LLM, and returns typed,
  schema-validated JSON. The LLM is called **only** here.
- **PWA:** `vite-plugin-pwa`. Web app manifest (name, theme colour, icons),
  standalone display, orientation **not locked**. Service worker caches the app
  shell only. Never cache the story API response or any key. Story generation
  stays online-only; show the offline state.
- **No database.** Diary history lives in the browser's `localStorage`.
- **Validation:** Zod schemas validate the LLM response and stored entries.

## Conventions

- **Separate the layers.** UI components, data access (storage), business/
  playback logic, validation and config are kept apart. Presentational
  components receive plain props and hold no API calls, storage or AI calls.
- **Shared contracts live in `src/shared/`** and are imported, never duplicated:
  - `src/shared/cast.ts` — the frozen 6-character cast with stable `id`s and the
    `mapPositionId` helpers (owned by R1-3).
  - `src/shared/timeline.ts` — the story timeline types (`Timeline`, `Beat`,
    `Thought`, `MapEffect`, `Intensity`) re-exported from the schema, plus
    `INTENSITY_LABELS`.
  - `src/shared/timelineSchema.ts` — the Zod schema for the timeline, used by the
    server route to validate LLM output and reusable on the client.
- **One rule, one place.** Cast lookup and effect rules live in one helper each
  (cast lookup in `src/shared/cast.ts`); the map and the story view both call it.
- **Typed everywhere.** API payloads, stored entries, form values and AI
  responses have TypeScript types and Zod schemas. No `any` on a contract.
- **No hardcoded strings for config.** Provider, model, endpoint and key come
  from env vars. No hardcoded `localhost`, endpoint or model name.
- **Names over cleverness.** Small focused components and files; split files that
  grow large. No speculative abstraction.
- **Visible states.** Every async surface shows loading, empty, error and
  offline states in theme.

## Environment variables

All LLM config is **server-side only** and documented in `.env.example`:

| Var | Purpose |
|-----|---------|
| `LLM_PROVIDER` | which provider to call (openai, anthropic, groq, openrouter, ...) |
| `LLM_API_KEY` | secret API key — never leaves the server |
| `LLM_MODEL` | model name to request |
| `LLM_BASE_URL` | provider base URL / self-hosted gateway; blank uses the default |
| `ALLOWED_ORIGINS` | comma-separated extra origins allowed to call the API (on top of same-origin); blank = single-origin deploy |

**Hard rules:**

- **Never** prefix an LLM var with `VITE_`. A `VITE_` prefix inlines the value
  into the browser bundle and leaks the key to every visitor.
- The API key is read **only** inside the serverless route, never imported into
  client code.
- The service worker never caches the API response or any env value.
- The provider is **TBD** — the owner chooses provider/model/key before deploy.
  Do not guess or hardcode one.

### Story Bank env vars (also server-side only)

| Var | Purpose |
|-----|---------|
| `STORY_STORE_URL` | base URL of the future store service; blank = not configured (v1 falls to the seed JSON) |
| `STORY_STORE_KEY` | shared secret sent as the `X-Story-Store-Key` header; server-side only |
| `DB_PATH` | the v2 service's SQLite file path (the service's own env, not the app's) |

The runtime embedder reuses the **existing `LLM_*` family** (same key/provider as
the story route); there is no separate embed key. Any future `EMBED_*` override
would also be server-side only. **Never** prefix any of these with `VITE_` — it
would inline the value into the browser bundle and leak the key.

## Story Bank: the second, no-LLM mode

Story Bank is a second production mode next to Live AI. It replays the *saved*
story closest in meaning to the entry through the **same timeline player**, with
**no story-writing model at runtime**. v1 ships and tests entirely against a
committed `data/seed-stories.json`; the live-growing store is a droppable v2.

- **No story-writing model in Story Bank mode.** On the bank path the ONLY model
  call that may happen is `/api/embed`. The Live provider (`/api/story`) is never
  called in bank mode — enforced by a test that spies on `fetch`.
- **Embedding-model pinning (one constant, model-stamped rows, cross-model
  refusal).** `EMBEDDING_MODEL` + `EMBEDDING_DIM` live in ONE place
  (`src/shared/embedding.ts`); the seed JSON, `/api/embed`, the save path and
  `findClosest` all read them. Nothing hardcodes a model name. Every seed/stored
  row is stamped with its `embedding_model`, and `findClosest` (and the v2
  service) **refuse to compare across models**: a differently-stamped row is
  ineligible, never scored with a meaningless number. Cosine is only meaningful
  across vectors from the same model at the same dimension, so the model id and
  dim are a pinned constant — not a free env var — because a silent change would
  corrupt every stored similarity. Switching models means bump the constant and
  rebuild the seed JSON; old-model rows self-heal to ineligible. No mixing.
- **Retrieval + fallback.** `findClosest` filters by intensity, then picks the
  highest cosine; if embedding is unavailable the client falls to keyword overlap
  over the seed JSON. There is ALWAYS a seed story — never an empty state.
- **The store is best-effort, never a hard dependency.** All store access goes
  through `src/lib/storyStore.ts` against the frozen contract
  (`src/shared/storeContract.ts`, `docs/story-store-contract.md`): a 3s timeout /
  connection error / `>=500` / `found:false` all map to "fall to the committed
  seed JSON". In v1 the store is never configured, so every call falls through.
- **Build pipeline is owner-run.** `scripts/build-seed-stories.ts` reuses the
  server generator and the pinned embedder (no duplicated prompt), is resumable,
  prints a cost + count summary, reads keys from env only, and never spends
  without an explicit flag. The committed v1 stub bank is authored by
  `scripts/build-starter-bank.ts` (deterministic, key-free).

## Storage: `historyRepo` interface (swap-ready)

Diary history is `localStorage` now, behind one named repository interface so the
backend can be swapped later without touching the UI. The UI depends on the
interface, never on `localStorage` directly.

```ts
// src/shared (or src/data) — single source of truth for the storage contract
interface HistoryRepo {
  list(): DiaryEntry[];            // newest first
  save(entry: DiaryEntry): void;   // insert or update by id
  get(id: string): DiaryEntry | undefined;
}
```

- The default implementation (`localStorageHistoryRepo`) reads/writes a single
  JSON array under one versioned key (e.g. `mhd.history.v1`).
- A future hosted backend implements the **same** interface.
- Never delete user data to "reset"; hide entries with a marker instead. The
  past is not rewritten.

## Checks (the repo's own)

Run before any report; these are the scaffold's scripts:

- `npm run lint` — ESLint (flat config).
- `npm run typecheck` — `tsc --noEmit`.
- `npm test` — Vitest.
- `npm run build` — typecheck + Vite build.

CI (GitHub Actions) runs lint, typecheck, test and build on Node 22.

## Server timing

A Vercel serverless function has a bounded execution time. The story route must
finish inside it; if the model is slow, shorten the requested output or stream
the response rather than letting the request time out.

## Endpoint hardening (abuse / cost / access)

The public `/api/story` and `/api/embed` routes serve **our own site only** and
must not be usable as a free general-purpose AI/codegen proxy or hammered to run
up the provider bill. The guards are server-side and sit behind the existing
seams (never in client code):

- **Per-IP rate limit** (`src/server/rateLimit.ts`): a per-instance in-memory
  token bucket keyed off the first `x-forwarded-for` hop. Limits are named
  constants (`STORY_RATE_PER_MIN`, `EMBED_RATE_PER_MIN`); over limit → **429** +
  in-theme payload. It is best-effort (stateless/per-instance); a cluster-wide
  cap needs a durable store behind the same interface (see `docs/DECISIONS.md`).
- **Same-origin allowlist** (`src/server/originGuard.ts`): same-origin is always
  allowed; extra origins come from `ALLOWED_ORIGINS` (env, never hardcoded); a
  foreign Origin/Referer not on the list → **403** + in-theme payload.
- **Entry cap**: `/api/story` rejects entries over 2000 chars (embed over 4000)
  before any LLM call, bounding per-call cost.
- **Prompt injection-resistance**: the visitor entry is wrapped in `<entry>`
  tags and declared untrusted DATA; the only valid output is the story JSON.
- **Free moderation pass** (`src/server/moderation.ts`): screens the entry with
  OpenAI's free moderation endpoint before generating, reusing `LLM_API_KEY`
  (no new secret); no-ops when key-less so CI/offline stay key-free.

Never leak internals on refusal: every rejection returns the in-theme payload
shape, not a stack or reason.
