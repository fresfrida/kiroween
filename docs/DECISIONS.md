# Decisions — My Horror Diary

Key decisions with date, reason, trade-off, and whether each is **final** or
**tentative**. Add new entries at the top.

---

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
