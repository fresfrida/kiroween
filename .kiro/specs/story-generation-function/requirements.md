# Requirements — Story generation function

## Purpose

One server-side serverless route that turns a journal entry + intensity + the
fixed cast into a typed, schema-validated story **timeline**, staying in
character and respecting the intensity and safety rules.

## Context

- Steering: `.kiro/steering/product.md` (cast, intensity, safety),
  `.kiro/steering/tech.md` (stack, env vars, server rules).
- Shared contract: `src/shared/cast.ts`, `src/shared/timeline.ts`,
  `src/shared/timelineSchema.ts` (owned by R1-3). This function imports those
  types and the Zod schema; it does not redefine them.

## User-facing behaviour

1. The client POSTs `{ entry, intensity }` to the route. The cast is read
   server-side from `src/shared/cast.ts` (the client does not send it).
2. The route builds a prompt from entry + intensity + cast and calls the LLM
   (provider/model/key/base URL from env vars only).
3. The LLM returns JSON; the route validates it against the timeline Zod schema.
4. On success, the route returns the validated timeline.
5. On invalid output, the route retries **once**; if it still fails, it returns a
   friendly in-theme error payload (not a raw 500 with internals).

## Requirements

### R1 — Typed, validated output
- The response is the story timeline frozen in `src/shared/timelineSchema.ts`:
  `{ title, beats: Beat[], affectedCharacterIds: string[] }`, where each `Beat`
  is `{ id, diaryLines: string[] (>=1), surpriseLine?: string,
  thoughts: [{ characterId, thought }], mapEffects: [{ characterId, effect }] }`.
  `affectedCharacterIds` is at the **timeline top level**, not per beat; beats
  have **no** `scenes` field. The schema is the single source of truth; this
  spec follows it and does not redefine it.
- Validated with `parseTimeline` / `timelineSchema` from
  `src/shared/timelineSchema.ts` (schemas are `.strict()`, so extra keys are
  rejected). Unvalidated output is never returned.
- `characterId` values must be ids in `src/shared/cast.ts` (the schema
  cross-checks `CHARACTER_IDS`); `effect` values must be one of the frozen
  `MAP_EFFECT_KINDS`: `bloodstain`, `kaputEyes`, `flicker`, `lockedDoorCracks`.
  Unknown ids fail validation.

### R2 — Stay in character and use the real entry
- The prompt instructs the model to begin from the visitor's real entry and keep
  each character's voice per its speech style in the cast data.
- Each thought is under ~20 words and may contradict what the character says out
  loud (nice teacher, sinister thought).
- Thoughts hint at what is coming but do not spoil it.

### R3 — Respect intensity and safety
- Intensity 1–5 drives tone and which `mapEffects` are allowed (see product.md).
- Hard limits enforced in the prompt AND rejected by validation where checkable:
  no gore below intensity 4; nothing sexual; no real people; no self-harm at any
  level. On a safety-violating or malformed response, treat it as invalid output
  (retry once, then in-theme error).

### R4 — Secret handling
- The LLM key is read only in this route from env vars; never returned to the
  client, never logged, never cached. No `VITE_`-prefixed LLM var.

### R5 — Timing and failure
- The route finishes within Vercel's execution limit. If the model is slow,
  shorten the requested output or stream. On timeout/upstream error, return the
  in-theme error payload.
- Visible failure, never a silent wrong success.

## Acceptance

- Valid entry + intensity returns a schema-valid timeline whose ids all resolve
  against the cast and effect ids.
- Deliberately broken LLM output triggers exactly one retry, then the in-theme
  error payload.
- No code path exposes the key to the client; schema test and a route test pass.
