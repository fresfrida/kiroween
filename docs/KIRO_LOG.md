# Kiro log — My Horror Diary

> **Template only.** This file is a structure for the **owner** to fill in, as
> you go, with what you actually did in Kiro. Do **not** claim Kiro built
> something it did not. Leave a section blank until it is genuinely true. The
> headings mirror the Kiroween write-up questions.
>
> The `.kiro/steering`, `.kiro/specs` and `.kiro/hooks` files were drafted as
> text; **authoring and running them inside the Kiro IDE is the owner's to do**,
> and that is what makes the entries below real. See each spec's
> "Owner-run-in-Kiro note" and the handoff report for exactly which parts to run
> in Kiro.

---

## Spec-driven development

_How did you use Kiro specs (requirements / design / tasks) to build features?
Which specs did you open in Kiro, what did Kiro generate from them, and how did
you iterate?_

- Specs present in `.kiro/specs/`: story-generation-function, school-map-and-effects,
  journal-and-reading-ui, playback-thoughts-and-layout, story-bank.
- (owner to fill in: which you ran in Kiro, what it produced, what you changed)

## Steering

_How did the steering files (`product.md`, `tech.md`, `design.md`) shape what
Kiro generated? Did they keep the output consistent?_

- (owner to fill in)

## Hooks

_Which agent hooks did you use, and what did they catch or automate?_

- Hooks present in `.kiro/hooks/`: "Lint and typecheck on save" and
  "Cast and map id sync".
- (owner to fill in: did they run in your Kiro sessions, what did they catch)

## MCP

_Did you use any MCP servers/tools with Kiro? Which, and for what?_

- (owner to fill in — leave blank if none were used)

## Custom agents

_Did you set up any custom agents or agent configurations in Kiro? What for?_

- (owner to fill in — leave blank if none)

## Story Bank (second, no-LLM mode)

_The Story Bank spec (`.kiro/specs/story-bank/`) adds a second mode that replays a
saved story closest in meaning to the entry, with no story-writing model at
runtime. What did you open in Kiro for it, and what did Kiro generate?_

- Spec present: `.kiro/specs/story-bank/{requirements,design,tasks}.md`.
- Steering updated: `.kiro/steering/tech.md` gained a "Story Bank" section
  (the mode, embedding-model pinning, the store env vars, "no story-writing
  model in bank mode").
- Owner-run build: `scripts/build-seed-stories.ts` (the real pipeline:
  entries → generator → embeddings → bank) is **owner-run** — it can cost money
  in REAL mode and reads keys from env only. The committed v1 stub bank is
  authored key-free by `scripts/build-starter-bank.ts`.
- (owner to fill in: did you open the story-bank spec in Kiro, what it produced,
  what you changed, and — if you ran the real build — the provider/model you
  chose and the actual call count + cost)

## What I'd do differently

_With more time or hindsight, what would you change about how you used Kiro?_

- (owner to fill in)
