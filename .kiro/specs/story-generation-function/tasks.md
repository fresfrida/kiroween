# Tasks — Story generation function

> Depends on the shared contract from R1-3: `src/shared/cast.ts`,
> `src/shared/timeline.ts`, `src/shared/timelineSchema.ts`. If any is missing,
> stop and flag it; do not redefine those types here.

- [ ] **1. Confirm the shared contract.** Read `src/shared/timeline.ts` and
  `timelineSchema.ts`; confirm the beat shape and effect ids match this spec.
  If they differ, follow the shared files and note it.

- [ ] **2. LLM client adapter** (`src/server/llmClient.ts`).
  - Read `LLM_PROVIDER/LLM_API_KEY/LLM_MODEL/LLM_BASE_URL` from `process.env`.
  - One function that sends messages and returns raw model text.
  - Request JSON-only output. No key logged or returned. _Requirement: R4._

- [ ] **3. Prompt builder** (`src/server/prompt.ts`).
  - Pure `buildPrompt(entry, intensity, cast)` → messages.
  - Encode cast voices, intensity label+rules, safety limits, output JSON shape,
    "thoughts < 20 words", "begin from the entry". _Requirements: R2, R3._

- [ ] **4. The route** (`api/story.ts`).
  - Validate `entry` (non-empty, length-capped) and `intensity` (int 1–5).
  - Call prompt builder + llmClient; parse JSON; `timelineSchema.safeParse`.
  - Retry once on failure; then return in-theme error payload.
  - Add semantic checks: `characterId` in cast, `effect` known, intensity floor.
    _Requirements: R1, R3, R5._

- [ ] **5. In-theme error payload** shape `{ error: true, message }`; no internal
  details leak. _Requirement: R5._

- [ ] **6. Tests.**
  - Schema test: a good timeline passes; bad shapes, unknown ids and gore below
    intensity 4 fail.
  - Prompt test: `buildPrompt` includes the safety and intensity instructions.
  - Route test (llmClient mocked): valid output returns it; broken output retries
    once then returns the in-theme error; key never in the response.
    _Requirements: R1, R3, R4._

- [ ] **7. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.**

### Owner-run-in-Kiro note
Authoring and running this spec inside the Kiro IDE (opening the spec, having
Kiro generate tasks/code from it, iterating) is the owner's to do so the
KIRO_LOG reflects real Kiro use.
