# Design — Story generation function

## Where it runs

ONE serverless route on Vercel, e.g. `api/story.ts` (Vercel functions directory).
Called only from the client's data layer; it is the only place the LLM key is
read.

## Shape

```
POST /api/story
Request:  { entry: string, intensity: 1|2|3|4|5 }   // timelineRequestSchema
Response (200): Timeline  // { title, beats, affectedCharacterIds } from src/shared/timeline.ts
Response (200, in-theme error): { error: true, message: string }
```

Validate the request with `timelineRequestSchema` and the LLM response with
`timelineSchema` / `parseTimeline` from `src/shared/timelineSchema.ts`.

The cast is NOT sent by the client. The route imports it from
`src/shared/cast.ts` so the browser never ships cast internals and the server is
the single source of truth for the prompt.

## Modules (separation of concerns)

- `api/story.ts` — the handler: parse + validate input, orchestrate, return.
- `src/server/prompt.ts` — pure function `buildPrompt(entry, intensity, cast)`
  returning the system+user messages. No I/O. Encodes voice, intensity and
  safety rules as instructions. Testable in isolation.
- `src/server/llmClient.ts` — thin adapter that reads env vars
  (`LLM_PROVIDER/LLM_API_KEY/LLM_MODEL/LLM_BASE_URL`) and calls the provider.
  Returns raw text/JSON. The only module that touches the key.
- Validation: `src/shared/timelineSchema.ts` (Zod). The handler parses the
  model's JSON, then `timelineSchema.safeParse`s it (or calls `parseTimeline`
  inside a try/catch). The schema already cross-checks every `characterId`
  against `CHARACTER_IDS` and every `effect` against `MAP_EFFECT_KINDS`, and is
  `.strict()`, so unknown ids and extra keys fail here.

Input validation: use `timelineRequestSchema` — `intensity` an integer 1–5,
`entry` non-empty; also length-cap `entry` (reject oversized input). Reject with
the in-theme error, not a crash.

## Flow

1. Parse body; validate `entry` and `intensity`. Invalid → 400-style in-theme
   error.
2. `buildPrompt(entry, intensity, cast)`.
3. `llmClient` calls the provider with the prompt, requesting JSON only.
4. Parse JSON; `timelineSchema.safeParse`.
   - Fails → retry **once** from step 3 (optionally with a "return valid JSON
     only" nudge).
   - Fails again → return in-theme error payload.
5. Extra semantic checks the schema can enforce: every `characterId` is in the
   cast; every `effect` is a known id; no `mapEffects`/gore tone below the
   intensity floor. Failures are treated as invalid output.
6. Return the validated timeline.

## Prompt design (in `buildPrompt`)

- System: the cast (names, public face, hidden story, speech style,
  `mapPositionId`), the intensity label and its rules, the hard safety limits,
  the exact output JSON shape, "thoughts under 20 words", "begin from the
  visitor's entry", "stay in character".
- User: the visitor's entry and the chosen intensity.
- Ask for `{ title, beats, affectedCharacterIds }`: ordered beats (diary lines +
  optional surprise line + per-character thoughts + map effects) and a top-level
  `affectedCharacterIds`. Effects must be one of `bloodstain`, `kaputEyes`,
  `flicker`, `lockedDoorCracks`.

## Secret and timing

- Key only in `llmClient` via `process.env`. Never returned, logged or cached.
- Keep output bounded (cap the number of beats and the length of each diary
  line) so the call finishes within the Vercel limit; stream if the chosen
  provider/model is slow.

## Errors

- One retry on invalid/malformed/safety-failing output.
- Upstream/timeout/parse error after the retry → `{ error: true, message }` with
  an in-theme message; the client renders its error state. No internal details
  or stack leak to the client.
