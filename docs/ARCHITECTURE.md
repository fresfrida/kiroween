# Architecture

## Where each piece runs

| Piece | Runs | Notes |
|-------|------|-------|
| Frontend | Browser | Vite + React + TypeScript single-page app. All UI, the school map, story playback and the diary history live here. |
| Story generation | Server | ONE Vercel serverless API route. Receives the journal entry, intensity and cast data; calls the LLM; returns typed, schema-validated JSON. |
| Database | None | There is no database. Diary history is kept in the browser (see below). |
| LLM | Behind the server route | Called **only** from the serverless route, never from the browser. The API key never reaches the client. |

The browser never talks to the LLM directly. It calls our own API route; the
route holds the key and talks to the provider. This keeps the secret server-side
and lets us swap providers without touching the frontend.

## Portability via environment variables

Every provider detail comes from server-side env vars, documented in
`.env.example`:

- `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`.

None are `VITE_`-prefixed, so none are inlined into the browser bundle. There is
no hardcoded `localhost` and no hardcoded endpoint or model name. Pointing the
app at a different provider or a self-hosted gateway is a config change, not a
code change.

## Vercel time limit

A Vercel serverless function has a bounded execution time (the exact ceiling
depends on the plan and runtime). The story-generation route must finish within
that window. If the model is slow, shorten the requested output or stream the
response rather than letting the request run long and time out.

## Storage: localStorage now, swap-ready later

Diary history is stored in the browser's `localStorage` only — no accounts, no
server-side persistence. All reads and writes go through one small repository
interface so the storage backend can be swapped later (e.g. for a hosted
database) without changing the UI:

```ts
interface HistoryRepo {
  list(): DiaryEntry[];
  save(entry: DiaryEntry): void;
  get(id: string): DiaryEntry | undefined;
}
```

The UI depends on `historyRepo.list` / `save` / `get`, not on `localStorage`
directly. A future backend implements the same interface. User data is never
deleted to "reset" state; entries are hidden with a marker instead.
