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

**Hard rules:**

- **Never** prefix an LLM var with `VITE_`. A `VITE_` prefix inlines the value
  into the browser bundle and leaks the key to every visitor.
- The API key is read **only** inside the serverless route, never imported into
  client code.
- The service worker never caches the API response or any env value.
- The provider is **TBD** — the owner chooses provider/model/key before deploy.
  Do not guess or hardcode one.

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
