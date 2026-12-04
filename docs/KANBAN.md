# Kanban — My Horror Diary

Small, actionable tasks. Move cards between sections as work progresses. The
`.kiro/specs/*/tasks.md` files hold the original per-area checklists; this board
is the high-level view.

## Backlog

- **Write panel after New entry (stage):** the submit bar covers the ends of the
  intensity row and the "Levels 4-5" note until the panel is scrolled.
- **Not yet verified live:** a flagged beat 1 being dropped; the
  `moderation-unavailable` log in Vercel.
- **Owner: sound** (brief 06 idea): 6 audio files (background loop, book creak,
  page turn, scare sting, drip, soft click) and on/off by default.
- **iPhone check** of the landing blood (SVG filter), the opening video and the
  streamed story.
- **Phone landscape (844x390):** the write drawer scrolls under the pinned
  button. **Compact portraits:** keyboard focus ring not yet checked.
- **Demo video** per `docs/DEMO_SCRIPT.md`: under 3 min, real device, public
  YouTube. Upload early (processing takes hours). Deadline Sat 5 Dec 06:00 SGT.
- **Kiroween form "How you used Kiro"** from `docs/KIRO_LOG.md`.
- **Owner: read the `[story-gate]` codes:** Vercel keeps only recent runtime
  logs (no older lines were found on 4 Dec), so run a few level 4-5 stories,
  then read the `[story-gate]` lines straight away.
- **Abort the model call** when the visitor leaves mid-story (the client never
  aborts its fetch today).
- **Owner: blood drop size:** bigger and splashier, or keep subtle (undecided).
- **Fix `npm run typecheck`** (checks no files today) and the 17 errors from
  `npx tsc -p tsconfig.app.json --noEmit`, so CI catches type errors.
- **Zod advisory** (GHSA-mrhx-c7xc-m3w5, zod < 4.6.6): review and bump; check
  whether `/api/story` or `/api/embed` pass user arrays through Zod.
- **Owner: run the Story Bank build** (`scripts/build-seed-stories.ts`) with a
  real key; costs money; owner-run only.
- **Story Bank v2 (droppable):** the SQLite Lightsail service behind
  `src/lib/storyStore.ts`; v1 ships without it.
- **Housekeeping:** `.kiro/steering` `product.md` /
  `design.md` still describe the toy-block map and film-rating labels (owner
  authors `.kiro`).

## Doing

- Nothing in progress.

## Done

- **R21-1 Skip animation removed** from the playback dock (Play/Pause/Ended and
  "Scene N of M" stay; the landing video's own Skip is untouched).
- **R21-4 End-of-story actions** (draft, wording pending Owner approval): when the story
  ends the dock offers "New entry" (primary) and "Read again" (side tab and panel say "New entry" too).
- Repo baseline, scaffold, CI, `.kiro` steering and specs, shared contract,
  `/api/story` with stub-first client and hardening, map and effects, journal
  and reading UI, playback, PWA, Story Bank v1.
- **Map faces and names** (R21-2): at rest the School map shows the six faces
  only (names as `<title>`); names show when zoomed.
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
- **PR #51** (`2f5ef88`): 02f and 02g merged into `dev`.
- **03** (`fix/scene-count`): the dock shows "Scene N" while a story streams,
  "Scene N of M" once it is complete.
- **R18 release** (PR #53 to `main`, `f140d93`), live at
  https://my-horror-diary.vercel.app.
- **04** (`fix/demo-polish`): opening video at 1.5x; panels sized like the
  journal; character-select write drawer; compact portrait row on short windows.
- **05** (`fix/story-fixes`): a bold scariest line in every scene; all six
  characters think in every story; a reopened log loads like a save (drawers
  close, its own date).
- **08** (`fix/one-page-story`): the story fits one diary page: 3 scenes, one
  sentence each plus a bold line, under 60 words.
- **07** (`feature/portraits`): the Owner's portraits replace the drawn figures;
  normal by default, sinister when hit or thinking.
- **R19 release** (PR #60 to `main`, `5bc89f8`): 04, 05, 07 and 08.
- **09** (`fix/landing`): the opening video is never cut off by an update; a
  frozen video goes into the book; drawn blood runs down from the top;
  two-line tagline.
- **R20 release** (PR #62 to `main`, `39ba844`): 09 live at
  https://my-horror-diary.vercel.app.
- **R21-3 AI story quality** (PR #65): the prompt bans named feelings and stock
  images and twists one entry detail per beat; the stale "4-6 beat" comment in
  `llmClient.ts` is fixed.
- **R21 release** (PR #69 to `main`, `0e806d8`): R21-1 to R21-4. README wording
  (PR #70, `aa587cb`).
- **Housekeeping (2026-12-05):** PRs #4, #5, #13 closed; 35 old branches deleted.
- **12 LLM guardrails** (PR #71, from review 11): output moderation without
  visible latency, `<entry>` tag hardening, no links or verbatim copying, names
  in the entry become roles, "Levels 4-5: graphic horror and gore" under the
  intensity row (Advisor's wording).
- **12c Title from the entry** (PR #75): the title is the model's own words;
  a title equal to a span the entry quotes fails before beat 1 (silent retry).
- **12 UI consistency** (PR #72): one "Back to the story" pill in every panel;
  "New entry" opens a blank page.

## Blocked

- Nothing blocked.
