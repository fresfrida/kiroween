# Kanban — My Horror Diary

Small, actionable tasks. Move cards between sections as work progresses. The
`.kiro/specs/*/tasks.md` files hold the original per-area checklists; this board
is the high-level view.

## Backlog

- **PR `feature/r18-cinematic-book` → `dev`** (02f and these docs; dev already
  has R18 up to `d27365a` via PR #50), then `dev` → `main` (production) on the
  owner's yes.
- **Demo video** per `docs/DEMO_SCRIPT.md`: under 3 min, real device, public
  YouTube. Upload early (processing takes hours). Deadline Sat 5 Dec 06:00 SGT.
- **Kiroween form "How you used Kiro"** from `docs/KIRO_LOG.md`.
- **Owner: read the `[story-gate]` codes** in the Vercel logs (filter on
  `[story-gate]`) to see why beats fail the gate; the CLI here is logged out.
- **"Scene 2 of …" while streaming:** the dock shows the scenes received so far
  as the total.
- **Abort the model call** when the visitor leaves mid-story (the client never
  aborts its fetch today).
- **Owner: blood drop size:** bigger and splashier, or keep subtle (undecided).
- **Owner: iPhone check** of the opening video and the streamed story.
- **Fix `npm run typecheck`** (checks no files today) and the 17 errors from
  `npx tsc -p tsconfig.app.json --noEmit`, so CI catches type errors.
- **Zod advisory** (GHSA-mrhx-c7xc-m3w5, zod < 4.6.6): review and bump; check
  whether `/api/story` or `/api/embed` pass user arrays through Zod.
- **Owner: run the Story Bank build** (`scripts/build-seed-stories.ts`) with a
  real key; costs money; owner-run only.
- **Story Bank v2 (droppable):** the SQLite Lightsail service behind
  `src/lib/storyStore.ts`; v1 ships without it.
- **Housekeeping:** stale PRs #4, #5, #13; `.kiro/steering` `product.md` /
  `design.md` still describe the toy-block map and film-rating labels (owner
  authors `.kiro`).

## Doing

- Nothing in progress.

## Done

- Repo baseline, scaffold, CI, `.kiro` steering and specs, shared contract,
  `/api/story` with stub-first client and hardening, map and effects, journal
  and reading UI, playback, PWA, Story Bank v1.
- **R16 diary book** (PR #46).
- **R17 diary stage** (PR #49 to `main`, live at https://kiroween-gilt.vercel.app).
- **R18 cinematic book** (PR #50 into `dev`, `d27365a`):
  - full-bleed book with edge drawers; dock on the spine;
  - the entry written on the left page; "Write an entry";
  - three type roles (Cinzel, book serif, Caveat);
  - streamed stories (first words ~2.4 s), gated per beat; mid-way failures
    end at the last good beat and are saved; `[story-gate]` reason logs;
  - landing title screen; blood scars across stories.
- **02f** (`feature/r18-cinematic-book`, after `d27365a`): "Back to the story" on
  the left drawer; Owner's hint and mode copy; thoughts panel keeps everyone's
  latest thought; scarier prompt tiers; Eerie .. The scariest; "Who leads
  tonight?"; map labels = character names.
- **02g** (`3675fb9`): with a lead picked, the other characters still think
  (Owner's wording).

## Blocked

- Nothing blocked.
