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

- **Live (production):** https://my-horror-diary.vercel.app (`main` `aa587cb`:
  R21, release PR #69, plus the README wording, PR #70); the old
  https://kiroween-gilt.vercel.app still works.
- Full product definition: `.kiro/steering/product.md`.

## What the visitor sees (current UI)

- **Landing** (`src/intro/`): a title screen over the Owner's photo of the closed
  diary: gilt "My Horror Diary", a two-line promise ("Write your school day." /
  "Six characters turn it into a horror story."), a gold "Enter here" plate and
  a three-step strip. Drawn blood runs down from the top edge (an inline SVG in
  `Intro.tsx`; edge runs only on a phone). Over ~25 s the scene turns colder and
  darker (CSS only). A click plays a short opening video at 1.5x
  (`public/intro-open.mp4`, not precached) that ends on the open book. Skip
  button; a 4 s start stall, a 2.5 s mid-video stall or a blocked video goes
  straight in; reduced motion skips the video. A new site version reloads the
  page only while the title screen is idle (`src/pwa/reloadGuard.ts`).
- **Fixed stage** (`src/ui/useStageScale.ts`): on every landscape window the app
  is laid out once on a 1440×810 design stage and scaled to fit. Portrait
  windows (phones) use a one-column flow instead. Browser zoom does not enlarge
  the landscape stage.
- **Full-bleed book with edge drawers** (`src/ui/AppShell.tsx`,
  `src/ui/layoutMode.ts` `drawersFor`): the open journal fills the stage. The
  left drawer holds School (map and "Their thoughts") or Story Bank; the right
  drawer holds the write controls. Each drawer opens from a handle on its inner
  edge; the open handle shows "×", Esc closes, and the left drawer has "Back to
  the story". Write mode opens the right drawer; play mode opens School; error
  and offline open neither. A dock on the spine holds the source badge and the
  playback controls.
- **Write on the page:** in write mode the entry textarea is portaled onto the
  left page (one state, one `<textarea id="entry">`, in Caveat); the right
  drawer holds the hint "Write it plain directly on the journal.", Mode, "Who
  leads tonight?", Intensity and submit.
- **Mode:** Live AI ("The diary writes a new story.") or Story Bank ("Replays
  the closest saved story. This is not AI generated.").
- **Who leads:** six character chips plus "Surprise me" (default, picks one at
  random on submit). Live AI only; dimmed with "Live AI only" in Story Bank.
- **Intensity labels** (`INTENSITY_LABELS`, `src/shared/timeline.ts`): Eerie,
  Creepy, Scary, Terrifying, The scariest.
- **Type:** three roles only: Cinzel (`--font-title`) for labels, buttons and
  names; the book serif (`--font-body`, Georgia) for sentences; Caveat
  (`--font-diary`) only for diary writing. `--font-ui` points at the book serif.
- **The story** is 3 short scenes (one sentence each plus a bold scariest
  line, under 60 words, title 2-5 words) that fit one right page on every
  landscape size; a phone takes 2 leaves. It streams scene by scene (paginated
  by `src/playback/useBookPages.ts`); an ink-blot "the diary is writing back…"
  fills any wait. Opening a saved log closes the drawers and shows its own
  entry and date.
  Writing rules (PR #65): plain diary voice, one wrong concrete detail per
  scene, narrator-only diary text (the six characters live in their thoughts),
  no named feelings, no stock images, under 60 words, a sharp last beat.
- **Blood:** per-story splatter grows with the beats (`splatterPlan`), and every
  saved story leaves permanent drops in the page margins (`scarPlan`, both in
  `src/shared/bloodSplatter.ts`): as many as its intensity, newest red, older
  dried brown, at most 30 per page. Derived from history; nothing extra stored.
- **Their thoughts** (`src/playback/PersonaDrawer.tsx`, `personaRows.ts`): each
  character shows their latest thought so far ("Earlier" when not from this
  scene). Every character thinks at least once per story. Cards speaking now
  show the character's sinister portrait. Order: this scene's speakers, then the lead, then by first spoken,
  then those who never spoke.
- **The school map** is the Owner's painting, graded dark grey
  (`public/school-map.webp`). Six rooms; geometry in ONE file,
  `src/assets/mapGeometry.ts`. Effects draw in place; the camera follows the
  rooms in play. Each figure is the character's portrait in a round token
  (`public/portraits/<id>-normal|sinister.webp`, through the asset seam
  `src/assets/assetSource.tsx`; sinister when hit; the SVG figure is the
  load-failure fallback). At rest the map shows faces only (the name is the
  figure's `<title>`); when the map zooms, each shows its name in Cinzel
  capitals (`src/map/mapLabels.ts`) and the framed room's name under it. Switch: `VITE_SHOW_SCHOOL_MAP`
  (default on), read only in `src/lib/featureFlags.ts`.

## Architecture

See `docs/ARCHITECTURE.md` (source of truth for "where each piece runs") and
`.kiro/steering/tech.md` (conventions, env vars).

- **Frontend:** Vite + React + TypeScript SPA (all UI, map, playback, history).
- **Server:** two Vercel serverless routes: `/api/story` streams a gated,
  schema-validated story (the only place a story-writing model is called) and
  `/api/embed` embeds text for the Story Bank.
- **No database.** Diary history is `localStorage` only, behind a `historyRepo`
  interface (`list/save/get`) so a backend can be swapped in later.
- **PWA:** `vite-plugin-pwa` — installable, app-shell cached, orientation not
  locked. Story generation stays online-only (`/api` is never cached). A new
  version installs itself and reloads the page only when nothing is lost: on
  the landing, or with no draft and no story playing
  (`src/pwa/reloadGuard.ts`).
- **Validation:** Zod schemas for the LLM response and stored entries.

## Data flow

1. `JournalForm` emits `{ entry, intensity, leadCharacterId }` (the lead is one
   of the six cast ids; "Surprise me" picks one client-side, `src/lib/lead.ts`).
2. `src/lib/produceStory.ts` picks the path by mode. Live AI: `src/data/storyApi.ts`
   POSTs to `/api/story` and reads the answer as a stream (plain JSON still
   parses, as a fallback).
3. The route (`api/story.ts`) runs the origin guard, the per-IP rate limit, the
   entry cap and the strict request schema first, then streams
   newline-delimited JSON (`src/server/generateStory.ts`):
   - moderation runs in parallel with the model call (OpenAI, `stream: true`,
     `LLM_MODEL` = gpt-4o-mini); nothing is written until it clears;
   - each finished beat is found by a JSON scanner, checked with the shared
     schema and `checkSafety` (which also fails links and addresses), and its
     output moderation starts at once; beat 1 is written after the local gates
     and dropped by the client if its moderation flags it; beats 2+ are written
     only after their own moderation; the title waits for beat 1;
   - a failure before beat 1 retries once, silently; a failure after beats
     ends the story at its last good beat (`done` with `truncated: true`);
   - each gate failure logs one `[story-gate] <code>` line (no story text).
   The prompt (`src/server/prompt.ts`) states the cast, the chosen lead (named
   from `CAST`, never from request text) and that the other characters still
   think, the tier wording
   (`INTENSITY_RULES`), and below level 4 the words the safety check rejects.
4. The client plays from beat 1 while later beats arrive, validates the whole
   story on `done`, and only then saves it via `historyRepo`. With no story
   store configured (v1) there is no embed or save call after a live story.
5. Playback (`useStoryPlayback`) steps through beats: diary lines, the surprise
   line, thoughts and map effects per beat.

Shared contract: `src/shared/cast.ts`, `src/shared/timeline.ts`,
`src/shared/timelineSchema.ts` (`MAX_BEATS` = 6; request has optional
`leadCharacterId`).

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
- **Story failures:** some beats fail the gate (`[story-gate] <code>` in the
  Vercel runtime logs). Before beat 1 the route retries once, then the client
  falls back to the Story Bank; after beats the story ends at its last good
  beat. On 4 Dec, levels 4-5 failed before beat 1 in 3 of 6 preview runs; the
  cause was not yet read from the logs.
- **Lead character:** with a lead picked, the lead had the first thought in 8 of
  10 preview runs (4 Dec, `3675fb9`), and at least three characters thought in
  every story. Stories take longer: first words 2.3-7.1 s, finished 10.3-18.3 s
  (before: 2.3-3.3 s and 7.9-11.3 s).
- **Abandoned streams:** the client never aborts its fetch, so a story keeps
  generating after the visitor leaves (small cost).
- **Moderation fails open** on a moderation error (logged as
  `[story-gate] moderation-unavailable`); the local output gate still runs.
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
- **Last verified state:** `fix/landing` (`ca1c2c5`) on `dev` `27797d8`:
  lint 0 errors / 3 warnings, 428/428 tests, build OK, app typecheck 17 known
  errors. Live is R21 (`main` `aa587cb`).
- **R21 (built in Kiro, 2026-12-05):** "Skip animation" removed, faces-only
  map at rest, the new story prompt (PR #65), "New entry" / "Read again" at the
  end of a story (PR #68). Released to `main` in PR #69 (`0e806d8`).
- **Git (2026-12-05):** only `main` and `dev` remain on GitHub; 35 merged or
  superseded branches were deleted and PRs #4, #5 and #13 closed.
- **Briefs and reports** for R18-R20 are in `.artifacts/` (gitignored):
  `brief-02*-*.md`, `brief-02-card-grid-report.md`, reviews `brief-0*-review.md`.
