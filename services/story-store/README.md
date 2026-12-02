# story-store (My Horror Diary — v2, DROPPABLE)

A small, **separate** FastAPI + SQLite service that keeps a live-growing cache of
validated horror-story timelines. It is a v2 add-on: **the app ships fully without
it** and degrades to its seed bank if this service is absent.

- Only the app's **Vercel server routes** call this service. The browser never
  does. The key authenticates "a Vercel route is calling", nothing finer.
- Lives entirely in `services/story-store/`. It does not import or touch any app
  TypeScript, `src/`, `api/`, or the client.
- Built to the HTTP contract in `docs/story-store-contract.md` on `dev` when
  present; otherwise to the contract summarised below (authoritative until the
  file lands).

## HTTP contract

All authed requests carry `X-Story-Store-Key: <STORY_STORE_KEY>`.

| Method + path | Auth | Body | Success | Errors |
|---|---|---|---|---|
| `GET /health` | none | — | `200 {"status":"ok"}` | — |
| `POST /stories` | key | `{journal_entry, intensity 1..5, embedding[], embedding_model, timeline_json, source "seed"\|"live"}` | `201 {"saved":true,"id","skipped_duplicate":false}`; dup → `200 {"saved":false,"id":null,"skipped_duplicate":true}` | `400 {"error":"invalid_body","detail"}`, `401 {"error":"unauthorized"}` |
| `POST /stories/closest` | key | `{embedding[], embedding_model, intensity 1..5}` | `200 {"found":true,"timeline_json","similarity","matched_intensity","source"}` or `200 {"found":false}` | `400`, `401` |

- **Dedup:** on save, cosine similarity `> 0.95` to an existing row at the **same
  intensity AND same embedding_model** skips the insert.
- **Retrieve:** filters by intensity **and** embedding_model, refuses to compare
  across models (ineligible, never a bogus score), returns exactly ONE story.

## Security

- Parameterised SQLite queries only (`?` placeholders). Journal entries are free
  user text and are never string-built into SQL.
- Key read from env only, server-side only; compared constant-time; never logged,
  never echoed. Missing key config → fail closed (every authed request 401s).
- Caps: pinned `EMBEDDING_DIM` (1536), `journal_entry` ≤ 4000 chars, hard max body
  size, in-process rate limit. No list/dump endpoint. Error bodies carry a short
  code only — never stored rows or stack traces.
- Intended to bind to `127.0.0.1` behind an HTTPS reverse proxy (see `DEPLOY.md`),
  not an open internet endpoint relying on the header alone.

## Config (env)

| Var | Purpose |
|---|---|
| `STORY_STORE_KEY` | shared secret for every authed request (server-side only) |
| `DB_PATH` | SQLite file path (gitignored; default `story_store.db`) |

## Local development

```bash
cd services/story-store
python3.11 -m venv .venv            # 3.11+/3.12; keep the venv in this folder, not /tmp
./.venv/bin/pip install -r requirements.txt
STORY_STORE_KEY=dev-key ./.venv/bin/uvicorn story_store.app:app --port 8099
```

## Tests

```bash
./.venv/bin/python -m pytest
```

CI runs this as a separate `story-store` job (Python 3.12) scoped to this folder,
so the Node app's lint/typecheck/test/build is unaffected.

## Deploy

Owner-run only. See `DEPLOY.md` — it lists the facts needed from the owner first,
then exact fenced commands with blast radius for each.
