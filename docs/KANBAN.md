# Kanban — My Horror Diary

Small, actionable tasks. Move cards between sections as work progresses. The
`.kiro/specs/*/tasks.md` files hold the detailed per-area checklists; this board
is the high-level view.

## Backlog

- **Shared contract (R1-3):** `src/shared/cast.ts` (frozen 6-char cast + ids +
  `mapPositionId` helpers), `src/shared/timeline.ts`, `src/shared/timelineSchema.ts`.
- **Spec (a) story-generation-function:** LLM client, prompt builder, `/api/story`
  route, schema validation + retry-once + in-theme error, tests.
- **Spec (b) school-map-and-effects:** one effect-rules helper, SVG `SchoolMap`,
  `MapCharacter`, effect primitives, layering, reduced motion, tests.
- **Spec (c) journal-and-reading-ui:** data layer (`storyApi`, `historyRepo`),
  reusable primitives, state components, intensity selector, journal form,
  reading view, history drawer, app shell, tests.
- **Spec (d) playback-thoughts-and-layout:** `useStoryPlayback` hook,
  `DiaryWriter` + surprise beat, `ThoughtBubble`/`ThoughtLayer`, `placeBubbles`
  helper, playback controls, responsive layout, tests.
- **PWA:** manifest + service worker via `vite-plugin-pwa` (shell cache only).
- **Pick LLM provider/model/key** (owner decision) and wire env.
- **Owner: run the Story Bank build** (`scripts/build-seed-stories.ts`) with a
  real key to regenerate `data/seed-stories.json` with real embeddings (bump
  `EMBEDDING_MODEL` first); review with `scripts/review-bank.ts` before committing.
  Costs money; owner-run only.
- **Story Bank v2 (droppable):** the live-growing SQLite Lightsail service behind
  `src/lib/storyStore.ts`; if it does not land, v1 still ships.
- **Deploy to Vercel**, verify live URL, screenshot (owner go-ahead).
- **README:** what it is, run locally, env vars, live URL, how cast + map work.
- **Demo video** per `docs/DEMO_SCRIPT.md`.

## Doing

- **R1-2 .kiro + docs** (this task): steering ×3, four spec triplets, two hooks,
  docs HANDOFF/KANBAN/DECISIONS/KIRO_LOG(template)/DEMO_SCRIPT — on
  `feature/kiro-docs`, PR into `dev`.

## Done

- Repo baseline: README, MIT LICENSE, `.gitignore`.
- Scaffold: Vite + React + TS, ESLint flat config, Vitest, GitHub Actions CI.
- `.env.example` (server-side LLM vars), `docs/ARCHITECTURE.md`.
- **Story Bank v1 (R4-1):** second no-LLM mode over a committed
  `data/seed-stories.json`; mode toggle + badge; `findClosest` + keyword fallback;
  pinned embedding (`src/shared/embedding.ts`); `/api/embed` route.
- **Story Bank spec + scripts + docs (R4-3):** `.kiro/specs/story-bank/` triplet;
  `.kiro/steering/tech.md` Story Bank section; owner-run `scripts/build-seed-stories.ts`
  + `scripts/seed-entries.json` + `scripts/review-bank.ts`
  (+ `scripts/build-starter-bank.ts` for the v1 stub bank); DECISIONS/HANDOFF/KANBAN
  + KIRO_LOG updated.

## Blocked

- Story route and any real generation are blocked on the **LLM provider
  decision** (owner) — no call is made until a provider/key is configured.
- Specs that import `src/shared/*` wait on the **R1-3 shared contract** landing.
