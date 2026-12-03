# Kanban — My Horror Diary

Small, actionable tasks. Move cards between sections as work progresses. The
`.kiro/specs/*/tasks.md` files hold the original per-area checklists; this board
is the high-level view.

## Backlog

- **PR `feature/r17-diary-stage` → `dev`**, then `dev` → `main` (production) on
  the owner's yes.
- **Demo video** per `docs/DEMO_SCRIPT.md`: under 3 min, real device, public
  YouTube. Upload early (processing takes hours). Deadline Sat 5 Dec 06:00 SGT.
- **Kiroween form "How you used Kiro"** from `docs/KIRO_LOG.md`.
- **Owner: iPhone check** of the opening video on the preview.
- **Map room labels at small windows:** ~6.6 px at 1000×540 in the whole-map
  view. Owner to decide: enlarge or leave.
- **Fix `npm run typecheck`** (checks no files today) and the 17 errors from
  `npx tsc -p tsconfig.app.json --noEmit`, so CI catches type errors.
- **Zod advisory:** review and bump (deferred).
- **Owner: run the Story Bank build** (`scripts/build-seed-stories.ts`) with a
  real key to regenerate `data/seed-stories.json` with real embeddings (bump
  `EMBEDDING_MODEL` first); review with `scripts/review-bank.ts` before
  committing. Costs money; owner-run only.
- **Story Bank v2 (droppable):** the live-growing SQLite Lightsail service behind
  `src/lib/storyStore.ts`; if it does not land, v1 still ships.
- **Housekeeping:** close or keep stale PRs #4, #5, #13; `.kiro/steering`
  `product.md` / `design.md` still describe the old toy-block map (owner
  authors `.kiro`).

## Doing

- Nothing in progress.

## Done

- Repo baseline: README, MIT LICENSE, `.gitignore`.
- Scaffold: Vite + React + TS, ESLint flat config, Vitest, GitHub Actions CI.
- `.kiro` steering ×3, five spec triplets, two hooks; docs.
- Shared contract (`src/shared/`), `/api/story` route with stub-first LLM
  client, endpoint hardening, school map and effects, journal and reading UI,
  playback and thoughts, PWA (via Kiro Crew, PRs into `dev`).
- **Story Bank v1 (R4-1)** and its spec, scripts and docs (R4-3).
- Deployed to Vercel: https://kiroween-gilt.vercel.app (`main`).
- **R16 diary book** (PR #46).
- **R17 diary stage** (`feature/r17-diary-stage`, pushed, preview deployed,
  reviewed with no Blockers; not yet merged):
  - 01 / 01b the open diary as the hero in every phase, cards around it.
  - 01c the Owner's journal picture as the book; cards overlap its edge.
  - 01d a map camera that follows the story; blood splatter by intensity.
  - 01e school map switch (`VITE_SHOW_SCHOOL_MAP`) and the opening video.
  - 01f the Owner's painted school as the map, graded dark grey; one geometry
    file.
  - 01g blood and door under the figures; a creepier landing.
  - 01h write mode / play mode; readable figures and spotlight.
  - 01i fixed 1440×810 stage.
  - 01j stage on every landscape window; PWA reloads to a new version only when
    nothing is lost.

## Blocked

- Nothing blocked.
