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
  MAX_BEATS,
  parseTimeline,
  timelineRequestSchema,
  timelineSchema,
  type Beat,
  type Timeline,
  type TimelineRequest,
} from '../shared/timeline.js';
import { buildPrompt, type PromptMessage } from './prompt.js';
import { callLlm, streamLlm } from './llmClient.js';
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

/* ==========================================================================
 * STREAMING (brief 02e item 4): the story arrives beat by beat.
 *
 * The same gates as generateStory, applied per beat BEFORE it leaves:
 *   - moderation runs IN PARALLEL with the story call, and nothing (not even
 *     the title) is written until it has answered "not flagged"; flagged ->
 *     the story call is aborted and only the in-theme error is written;
 *   - each finished beat is parsed with the shared timeline schema (shape,
 *     strict keys, cast-id + effect cross-checks) and checkSafety (as a
 *     one-beat timeline with the title) before its line is written;
 *   - the title is held until beat 1 passes, so a failure before any beat is
 *     retried ONCE silently (as today); after a beat is out there is no retry:
 *     the error line ends the stream;
 *   - at the end the WHOLE text is validated again (parseTimeline +
 *     checkSafety + the beat ceiling, and it must match what was streamed)
 *     before the done line, so the saved story is the full validated timeline.
 * ======================================================================== */

/** One NDJSON line of the /api/story stream. */
export type StreamLine =
  | { title: string }
  | { beat: Beat }
  | { done: true; affectedCharacterIds: string[]; timing: StreamTiming }
  | StoryError;

/** Durations only (ms) — no model name, entry text or key, ever. */
export interface StreamTiming {
  moderationMs: number | null;
  firstBeatMs: number | null;
  totalMs: number;
  attempts: number;
}

/**
 * A small incremental JSON scanner for the model's arriving text: it tracks
 * strings, escapes and brace/bracket depth, and reports the root "title"
 * string and each object inside the root "beats" array as soon as its closing
 * brace arrives (as raw JSON slices, parsed by the caller).
 */
export class TimelineScanner {
  private text = '';
  private pos = 0;
  private stack: string[] = [];
  private inString = false;
  private escape = false;
  private stringStart = -1;
  /** In the root object: the last key read, and whether the next string is a key. */
  private rootKey: string | null = null;
  private expectKey = false;
  private beatsDepth = -1;
  private beatStart = -1;
  title: string | undefined;
  private ready: string[] = [];

  feed(chunk: string): void {
    this.text += chunk;
    const t = this.text;
    for (; this.pos < t.length; this.pos++) {
      const c = t[this.pos];
      if (this.inString) {
        if (this.escape) this.escape = false;
        else if (c === '\\') this.escape = true;
        else if (c === '"') {
          this.inString = false;
          this.onString(t.slice(this.stringStart, this.pos + 1));
        }
        continue;
      }
      if (c === '"') {
        this.inString = true;
        this.stringStart = this.pos;
      } else if (c === '{' || c === '[') {
        if (c === '{' && this.stack.length === this.beatsDepth && this.beatsDepth > 0) this.beatStart = this.pos;
        if (c === '[' && this.stack.length === 1 && this.rootKey === 'beats') this.beatsDepth = 2;
        this.stack.push(c);
        if (this.stack.length === 1) this.expectKey = true;
      } else if (c === '}' || c === ']') {
        this.stack.pop();
        if (c === '}' && this.stack.length === this.beatsDepth && this.beatStart >= 0) {
          this.ready.push(t.slice(this.beatStart, this.pos + 1));
          this.beatStart = -1;
        }
        if (c === ']' && this.stack.length === 1 && this.beatsDepth === 2) this.beatsDepth = -1;
      } else if (this.stack.length === 1) {
        if (c === ',') this.expectKey = true;
        else if (c === ':') this.expectKey = false;
      }
    }
  }

  private onString(raw: string): void {
    if (this.stack.length !== 1) return;
    if (this.expectKey) {
      this.rootKey = safeJson<string>(raw) ?? null;
      return;
    }
    if (this.rootKey === 'title' && this.title === undefined) this.title = safeJson<string>(raw);
  }

  /** Beats finished since the last call, in order (raw JSON slices). */
  takeBeats(): string[] {
    const out = this.ready;
    this.ready = [];
    return out;
  }

  /** Everything received so far. */
  get all(): string {
    return this.text;
  }
}

function safeJson<T>(raw: string): T | undefined {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

/** A failure before any beat left: retry once, silently. */
class BeforeFirstBeat extends Error {}
/** A beat or the whole story failed after beats were shown: no retry. */
class AfterBeats extends Error {}
/** Moderation flagged the entry: nothing is written but the error. */
class Flagged extends Error {}

/** Validate one arrived beat with the shared schema + the safety gate. */
function gateBeat(title: string, raw: string, intensity: TimelineRequest['intensity']): Beat | null {
  const beat = safeJson<unknown>(raw);
  const one = timelineSchema.safeParse({ title, beats: [beat], affectedCharacterIds: [] });
  if (!one.success) return null;
  if (!checkSafety(one.data, intensity).ok) return null;
  return one.data.beats[0];
}

/**
 * Generate a story as a stream of lines. `emit` writes one line to the client;
 * it is called in order and never after the error or done line. Never throws.
 */
export async function generateStoryStream(
  input: unknown,
  emit: (line: StreamLine) => void,
  opts: { signal?: AbortSignal; now?: () => number } = {},
): Promise<void> {
  const now = opts.now ?? (() => Date.now());
  const t0 = now();
  const parsed = timelineRequestSchema.safeParse(input);
  if (!parsed.success) return emit(inThemeError());
  const { entry, intensity } = parsed.data;
  if (entry.length > MAX_ENTRY_CHARS) return emit(inThemeError());

  // One controller for the story call(s): aborted when moderation flags the
  // entry or the visitor goes away.
  const story = new AbortController();
  const onAbort = () => story.abort();
  opts.signal?.addEventListener('abort', onAbort);

  let moderationMs: number | null = null;
  const moderation = isFlagged(entry, { signal: opts.signal }).then((flagged) => {
    moderationMs = now() - t0;
    if (flagged) story.abort();
    return flagged;
  });

  const messages: PromptMessage[] = buildPrompt(entry, intensity, CAST);
  const retryMessages: PromptMessage[] = [
    ...messages,
    {
      role: 'user',
      content:
        'Your previous reply was not valid. Return ONLY the JSON object in the exact shape requested, nothing else, and obey every safety and intensity rule.',
    },
  ];

  let written: Beat[] = [];
  let title: string | undefined;
  let firstBeatMs: number | null = null;
  let attempts = 0;

  const attempt = async (msgs: PromptMessage[]): Promise<void> => {
    attempts += 1;
    const scanner = new TimelineScanner();
    for await (const piece of streamLlm(msgs, entry, intensity, { signal: story.signal })) {
      scanner.feed(piece);
      for (const raw of scanner.takeBeats()) {
        if (written.length === 0) {
          // Nothing leaves before moderation has cleared the entry.
          if (await moderation) throw new Flagged();
          if (scanner.title === undefined) throw new BeforeFirstBeat('beat before title');
        }
        const beat = written.length < MAX_BEATS ? gateBeat(scanner.title as string, raw, intensity) : null;
        if (!beat) {
          if (written.length === 0) throw new BeforeFirstBeat('first beat failed the gate');
          throw new AfterBeats('a beat failed the gate');
        }
        if (written.length === 0) {
          title = scanner.title as string;
          firstBeatMs = now() - t0;
          emit({ title });
        }
        written = [...written, beat];
        emit({ beat });
      }
    }
    // The whole story, validated again, and it must be what was streamed.
    if (await moderation) throw new Flagged();
    let full: Timeline;
    try {
      full = validateOutput(scanner.all, intensity);
    } catch {
      if (written.length === 0) throw new BeforeFirstBeat('invalid story');
      throw new AfterBeats('invalid story');
    }
    if (written.length === 0) throw new BeforeFirstBeat('no beats');
    if (full.beats.length !== written.length || full.beats.length > MAX_BEATS || full.title !== title) {
      throw new AfterBeats('story does not match what was streamed');
    }
    emit({
      done: true,
      affectedCharacterIds: full.affectedCharacterIds,
      timing: { moderationMs, firstBeatMs, totalMs: now() - t0, attempts },
    });
  };

  try {
    try {
      await attempt(messages);
    } catch (e) {
      if (!(e instanceof BeforeFirstBeat) || story.signal.aborted) throw e;
      await attempt(retryMessages);
    }
  } catch {
    // Flagged, a beat that failed after others were shown, a second miss, an
    // upstream or network error: the in-theme error line ends the stream.
    emit(inThemeError());
  } finally {
    opts.signal?.removeEventListener('abort', onAbort);
  }
}
