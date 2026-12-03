# Handoff — My Horror Diary

## What the app is

An atmospheric **website** (Kiroween 2026, Costume Contest). A visitor opens a
closed diary ("Enter here"), writes a plain school-day journal entry and picks an
intensity 1–5; a fixed cast of six school characters rewrites it into a horror
story at that intensity. The story writes itself into an open journal while a
painted, gloomy school beside it changes **in place** (bloodstains, X-X "kaput"
eyes, flickering rooms, a locked door cracking, a storm), and every character's
inner thoughts are shown. Past entries are saved in the browser. The judged
thing is the UI.

- **Live (production):** https://kiroween-gilt.vercel.app (`main`).
- Full product definition: `.kiro/steering/product.md`.

## What the visitor sees (current UI)

- **Landing** (`src/intro/`): a still of the closed diary with "Enter here" on
  its plate; over ~25 s the scene slowly turns colder and darker (CSS only). A
  click plays a short opening video (`public/intro-open.mp4`, not precached)
  that ends on the open book, then cross-fades into the app. Skip button; a 4 s
  stall or a blocked video goes straight in; reduced motion skips the video.
- **Fixed stage** (`src/ui/useStageScale.ts`): on every landscape window the app
  is laid out once on a 1440×810 design stage and scaled to fit, so cards never
  move or stack with the window size. Portrait windows (phones) use a
  one-column flow instead. Known limit: browser zoom does not enlarge the
  landscape stage.
- **Write mode / play mode** (`src/ui/layoutMode.ts`, `modeForPhase`): empty,
  error and offline show the write card; loading and playing show the thoughts
  panel instead. "Write another entry" returns to writing; "← Back to the story"
  returns to the story.
- **The book** is the Owner's journal picture (`public/journal-open.webp`); the
  entry writes on the left page, the story on the right, paginated by
  `src/playback/useBookPages.ts`. Blood splatter grows with intensity.
- **The school map** is the Owner's painting, graded dark grey
  (`public/school-map.webp`). Six rooms; their geometry lives in ONE file,
  `src/assets/mapGeometry.ts`. Stains and the cracking door sit under the
  figures, kaput eyes and the storm over them; the camera spotlights the rooms
  in play. The map can be switched off with the public build flag
  `VITE_SHOW_SCHOOL_MAP` (default on; `"0"`/`"false"` = off), read only in
  `src/lib/featureFlags.ts`.

## Architecture

See `docs/ARCHITECTURE.md` (source of truth for "where each piece runs") and
`.kiro/steering/tech.md` (conventions, env vars).

- **Frontend:** Vite + React + TypeScript SPA (all UI, map, playback, history).
- **Server:** ONE Vercel serverless route (`/api/story`) that calls the LLM and
  returns a typed, schema-validated story timeline. The LLM is called only here.
- **No database.** Diary history is `localStorage` only, behind a `historyRepo`
  interface (`list/save/get`) so a backend can be swapped in later.
- **PWA:** `vite-plugin-pwa` — installable, app-shell cached, orientation not
  locked. Story generation stays online-only (`/api` is never cached). A new
  version installs itself and reloads the page only when nothing is lost: on
  the landing, or with no draft and no story playing
  (`src/pwa/reloadGuard.ts`).
- **Validation:** Zod schemas for the LLM response and stored entries.

## Data flow

1. `JournalForm` emits `{ entry, intensity }`.
2. `src/data/storyApi.ts` POSTs to `/api/story`.
3. The route builds a prompt from entry + intensity + the cast
   (`src/shared/cast.ts`), calls the LLM, validates with
   `src/shared/timelineSchema.ts`, retries once on bad output, else returns an
   in-theme error.
4. On success the entry + timeline are saved via `historyRepo` and handed to the
   `useStoryPlayback` hook.
5. Playback steps through ordered beats: diary lines reveal, a surprise line is
   added, thoughts and map effects update per beat; the `SchoolMap` highlights
   affected characters and renders effects in place, and the thoughts show in
   the persona panel (`src/playback/PersonaDrawer.tsx`).

Shared contract (owned by task R1-3): `src/shared/cast.ts`,
`src/shared/timeline.ts`, `src/shared/timelineSchema.ts`.

### Story Bank (second, no-LLM mode)

A second mode replays the *saved* story closest in meaning to the entry through
the same player, with **no story-writing model at runtime**. Spec:
`.kiro/specs/story-bank/`. Rules: `.kiro/steering/tech.md` → "Story Bank".

- `src/lib/produceStory.ts` picks the path by mode: Live AI → `/api/story` (save
  fire-and-forget on success); a live miss falls back to Story Bank; bank mode
  embeds via `/api/embed` and `findClosest` over the committed
  `data/seed-stories.json`, keyword-overlap if embedding fails. There is always a
  seed story — never an empty state. Bank mode never calls `/api/story`.
- **Embedding is pinned** in `src/shared/embedding.ts` (`EMBEDDING_MODEL`,
  `EMBEDDING_DIM`); every row is model-stamped and `findClosest` refuses to
  compare across models. See `docs/DECISIONS.md` (finding 2).
- **The store (v2) is droppable** behind `src/lib/storyStore.ts` + the frozen
  contract (`docs/story-store-contract.md`); v1 always falls through to the seed
  JSON. If v2 ships it persists visitor entries server-side — a privacy change
  noted in `docs/DECISIONS.md`.
- **Owner-run build:** `scripts/build-seed-stories.ts` (entries → generator →
  embeddings → bank; resumable; cost + count summary; keys from env only; REAL
  mode needs `--write`; writes a gitignored preview by default, `--commit` for the
  shipped bank). Input: `scripts/seed-entries.json`. Review with
  `scripts/review-bank.ts`. The committed v1 stub bank is authored key-free by
  `scripts/build-starter-bank.ts`. **Do not run the real path — it costs money;
  the owner runs it.**

## Commands

```
npm install
npm run dev        # local dev server
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit (see Known risks: checks nothing today)
npm test           # Vitest
npm run build      # typecheck + vite build
```

CI (GitHub Actions) runs lint, typecheck, test, build on Node 22.

## Deploy notes

- Host: Vercel (frontend + the one serverless route). No database to provision.
- Env vars are **server-side only**: `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`,
  `LLM_BASE_URL`. Never `VITE_`-prefixed; the key never reaches the browser. See
  `.env.example`.
- With no key the story route returns a deterministic stub story, so the app
  and tests run key-free. The Owner sets the provider and key on Vercel.
- Every branch push gets a Vercel preview deploy; production is `main`.
- Production deploy and public changes need the owner's go-ahead.

## Known risks

- **Typecheck is a no-op:** `npm run typecheck` runs `tsc --noEmit` on the root
  tsconfig, which checks no files. `npx tsc -p tsconfig.app.json --noEmit`
  shows 17 existing type errors that CI does not see. Backlog item.
- **LLM latency vs Vercel limit:** the story route must finish inside Vercel's
  execution window; shorten or stream output if the chosen model is slow.
- **Intro video on iPhone:** muted inline autoplay is expected to work, and the
  fail-safe enters the app if it does not; not yet checked on a real iPhone.
- **Browser zoom** does not enlarge the landscape stage (by design of the
  fixed stage).
- **Cast/map ids:** the `cast-map-id-sync` hook checks that every character in
  `src/shared/cast.ts` sits in one known map room. It does not read
  `src/assets/mapGeometry.ts`, so a new room id goes into the hook script
  and `mapGeometry.ts` together.

## How to resume work

1. `git fetch`, read this file and `docs/KANBAN.md` for current state.
2. Branch models: features branch off `dev`, PR into `dev`; `dev` → `main` only
   on the owner's yes (see `docs/DECISIONS.md`).
3. The `.kiro` specs and steering are the original build plan (all built). New
   work comes as briefs; the current UI is described above under "What the
   visitor sees".

## For a new Coder session

If the Coder session is lost, a new one starts from this section plus the newest
brief, and the `.kiro/specs/*` and `.kiro/steering/*` files. It does not re-read
the whole codebase.

- **Repo:** this folder. Features branch from the latest `origin/dev` after a
  clean `git status`; never commit to `dev` or `main`; one feature per branch;
  never branch from another feature branch. Commit in clear small steps. Never
  force-push or rebase shared branches; undo with a revert.
- **Read but do not edit unless a brief says so:** `docs/` and the `.kiro/`
  steering/specs (they are the plan; the owner authors them in Kiro).
- **Where things are:**
  - Product / cast / intensity / safety rules: `.kiro/steering/product.md`.
  - Stack, conventions, env vars, `historyRepo` interface:
    `.kiro/steering/tech.md`.
  - Visual language (tokens, map, effects, layout, a11y):
    `.kiro/steering/design.md`.
  - Build specs: `.kiro/specs/{story-generation-function,school-map-and-effects,
    journal-and-reading-ui,playback-thoughts-and-layout}/`.
  - Shared types + cast (owned by R1-3): `src/shared/`.
  - Env template: `.env.example`. LLM vars are server-side only, never `VITE_`.
- **Checks before every report:** `npm run lint`, `npm test`, `npm run build`,
  and `npx tsc -p tsconfig.app.json --noEmit` (17 known errors; the count must
  not grow).
- **Test environment:** local only. Never use the owner's real keys or hosted
  services; the LLM provider is not configured until the owner sets it.
- **Keep the repo clean:** scratch, screenshots and briefs go in the local
  artifacts folder (`.artifacts/`, gitignored), never committed. `Advisor SKILL/`
  is also gitignored.
- **Never build or commit in a dirty checkout:** work in a fresh worktree from
  the branch the brief names (`git worktree add /private/tmp/kw-<topic> ...`).
  Never commit source PNG/MP4 assets; only the encoded `public/` files.
- **Last verified state:** `feature/r17-diary-stage` at `014d7e1` (pushed,
  preview deployed): lint 0 errors, 284/284 tests, build OK, app typecheck 17
  known errors. Not yet merged into `dev`.
