/**
 * Orchestrator for story generation — the seam the serverless route calls.
 *
 * Flow (design.md): validate the request → buildPrompt → callLlm → parse JSON
 * → timelineSchema.safeParse → checkSafety. On any failure retry ONCE with a
 * "valid JSON only" nudge; if it still fails, return the in-theme error payload
 * `{ error: true, message }`. Unvalidated or unsafe output is never returned.
 *
 * This module holds no key: the key lives only in `llmClient.ts`. The stub vs
 * real OpenAI choice is made there by env, so this seam is identical for both.
 * Requirements: R1, R3, R4, R5.
 */

import { CAST } from '../shared/cast.js';
import {
  parseTimeline,
  timelineRequestSchema,
  type Timeline,
  type TimelineRequest,
} from '../shared/timeline.js';
import { buildPrompt, type PromptMessage } from './prompt.js';
import { callLlm } from './llmClient.js';
import { checkSafety } from './safety.js';
import { isFlagged } from './moderation.js';

/** In-theme error the client renders; carries no internal detail. */
export interface StoryError {
  error: true;
  message: string;
}

export type StoryResult = Timeline | StoryError;

export function isStoryError(r: StoryResult): r is StoryError {
  return (r as StoryError).error === true;
}

/**
 * Cap entry length so oversized input is rejected before any LLM call (R5-2,
 * cost guard). A diary entry is short prose; 2000 chars is generous for one
 * and bounds the per-call token cost. (/api/embed caps at 4000 separately.)
 */
const MAX_ENTRY_CHARS = 2000;

const IN_THEME_ERROR =
  'The diary tried to write back, but the ink ran dry. Try again in a moment.';

function inThemeError(): StoryError {
  return { error: true, message: IN_THEME_ERROR };
}

/**
 * Parse the model's raw text into a validated, safe Timeline, or throw. Shared
 * by the first attempt and the retry so both go through the identical gate.
 */
function validateOutput(raw: string, intensity: TimelineRequest['intensity']): Timeline {
  // JSON.parse throws on malformed JSON; the caller treats a throw as a miss.
  const json: unknown = JSON.parse(raw);
  const timeline = parseTimeline(json); // schema: shape, strict keys, cast-id + effect cross-checks
  const safety = checkSafety(timeline, intensity); // code-enforced safety + intensity floor
  if (!safety.ok) {
    throw new Error(`safety check failed: ${safety.reason ?? 'unknown'}`);
  }
  return timeline;
}

/**
 * Generate a story for a request. `input` is untrusted (comes from the client
 * body); it is validated with `timelineRequestSchema` before anything else.
 */
export async function generateStory(
  input: unknown,
  opts: { signal?: AbortSignal } = {},
): Promise<StoryResult> {
  const parsed = timelineRequestSchema.safeParse(input);
  if (!parsed.success) return inThemeError();

  const { entry, intensity } = parsed.data;
  if (entry.length > MAX_ENTRY_CHARS) return inThemeError();

  // Free moderation pass on the raw entry BEFORE spending a story call. No-ops
  // (fails open) when key-less/stub; the code-enforced safety gate on OUTPUT
  // below is the always-on backstop. Refuse flagged input in-theme.
  if (await isFlagged(entry, { signal: opts.signal })) return inThemeError();

  const messages: PromptMessage[] = buildPrompt(entry, intensity, CAST);

  // Attempt 1.
  try {
    const raw = await callLlm(messages, entry, intensity, { signal: opts.signal });
    return validateOutput(raw, intensity);
  } catch {
    // fall through to the single retry
  }

  // Attempt 2 (retry once) with a stronger JSON-only nudge appended.
  const retryMessages: PromptMessage[] = [
    ...messages,
    {
      role: 'user',
      content:
        'Your previous reply was not valid. Return ONLY the JSON object in the exact shape requested, nothing else, and obey every safety and intensity rule.',
    },
  ];
  try {
    const raw = await callLlm(retryMessages, entry, intensity, { signal: opts.signal });
    return validateOutput(raw, intensity);
  } catch {
    return inThemeError();
  }
}
