# Kiro log — My Horror Diary

How I used Kiro to build this project. Times are SGT. Evidence: my Kiro session
history for this workspace (52 sessions), Kiro's spec sessions, and the git and
pull-request history of this repo.

## Summary

My Horror Diary was built with Kiro, mainly through Kiro Crew. I wrote the
product brief and directed the build; a Kiro Crew conductor broke it into work
items and ran one Kiro worker session per item, each on its own branch with a
pull request into `dev`. It went from an empty repo to a deployed site in about
20 hours (2 Dec 17:07 to 3 Dec 13:49).

## Spec-driven development

- Five specs in `.kiro/specs/`, each with requirements, design and tasks: story
  generation, school map and effects, journal and reading UI, playback and
  layout, and Story Bank.
- Kiro created them in spec sessions linked to the specs (one session for the
  first four, a second session for Story Bank), and later workers built against
  them.

## Steering

- `product.md` (the 6-character cast, intensity 1–5 and the safety rules),
  `tech.md` (stack, env vars, storage seam) and `design.md` (tokens, map,
  effects, layout). Every worker read them, which kept cast ids, the map and the
  safety rules consistent across about 40 separate sessions.

## Hooks

- Two hooks in `.kiro/hooks/`, both running on every file save in Kiro: lint
  and typecheck, and a cast/map id sync check that stops a character or room
  rename from silently breaking the map or the story timeline.

## MCP

- Kiro Crew's MCP tools: the conductor and workers coordinated through work
  briefs, work reports, a work ledger, acceptance checks (CI green or my
  approval) and the dashboard.
- 1 initial Kiro session with my build prompt, then 8 conductor sessions and 43
  worker sessions, about 47 pull requests: scaffold and CI, shared contract,
  story function, school map and effects, journal UI, playback and thoughts,
  PWA, Story Bank, endpoint hardening, and a series of UI redesign rounds.

## Custom agents

- None beyond Kiro Crew's built-in conductor and worker agents.

## Story Bank (second, no-LLM mode)

- Spec: `.kiro/specs/story-bank/{requirements,design,tasks}.md`, created in its
  own Kiro spec session; `.kiro/steering/tech.md` gained a "Story Bank" section.
- The shipped bank is the 12-story starter bank with a stub embedder
  (`stub-hash-v1`), built key-free. The paid build with real embeddings
  (`scripts/build-seed-stories.ts`) has not been run.

## After Kiro

- When my Kiro credits ran out on 3 Dec, the final design polish was finished in
  Claude Code, on the same specs and steering: my own journal picture as the
  book, blood splatter, my painted school as the map, the opening video, and a
  fixed stage layout.
