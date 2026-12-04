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
import { checkSafety, collectText } from './safety.js';
import { isFlagged, STORY_VIOLENCE_CATEGORIES } from './moderation.js';

/** In-theme error the client renders; carries no internal detail. */
export interface StoryError {
  error: true;
  message: string;
  /** Streaming only (brief 12 A1): beat 1 was already shown and its output
   *  moderation flagged it, so the client must take the shown story down. */
  retract?: true;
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

  const { entry, intensity, leadCharacterId } = parsed.data;
  if (entry.length > MAX_ENTRY_CHARS) return inThemeError();

  // Free moderation pass on the raw entry BEFORE spending a story call. No-ops
  // (fails open) when key-less/stub; the code-enforced safety gate on OUTPUT
  // below is the always-on backstop. Refuse flagged input in-theme.
  if (await isFlagged(entry, { signal: opts.signal })) return inThemeError();

  const messages: PromptMessage[] = buildPrompt(entry, intensity, CAST, leadCharacterId);

  // Output moderation (brief 12 A1): a flagged story counts as a miss.
  const moderated = async (timeline: Timeline): Promise<Timeline> => {
    if (await isFlagged(collectText(timeline), { signal: opts.signal, ignore: STORY_VIOLENCE_CATEGORIES })) {
      throw new Error('moderation-output');
    }
    return timeline;
  };

  // Attempt 1.
  try {
    const raw = await callLlm(messages, entry, intensity, { signal: opts.signal });
    return await moderated(validateOutput(raw, intensity));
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
    return await moderated(validateOutput(raw, intensity));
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
 *   - OUTPUT moderation (brief 12 A1, with the Owner's "latency must not
 *     increase"): each beat's visible text (with the title) goes to isFlagged
 *     the moment the beat arrives. Beats 2+ wait for it before they leave (the
 *     wait hides behind the next beat's generation); beat 1 leaves after the
 *     local gates and runs it alongside, and beat 2, done and any ending wait
 *     for it. A flagged beat 2+ is a gate failure (`moderation-output`, the
 *     story ends at its last good beat); a flagged beat 1 ends the stream with
 *     the in-theme error marked `retract`, and the client takes it down;
 *   - the title is held until beat 1 passes, so a failure before any beat is
 *     retried ONCE silently (as today); after a beat is out there is no retry;
 *   - at the end the WHOLE text is validated again (parseTimeline +
 *     checkSafety + the beat ceiling, and it must match what was streamed)
 *     before the done line, so the saved story is the full validated timeline;
 *   - D1 (Owner, option 2): when a gate fails AFTER beats were written (a beat
 *     fails, a 7th beat, the whole story is invalid or does not match), the
 *     story ends at its last good beat: the written beats, checked once more
 *     as one story with the schema + checkSafety, end with a done line marked
 *     `truncated`, and the client saves that shorter story;
 *   - every gate failure logs one `[story-gate] <code>` line (logGate).
 * ======================================================================== */

/** One NDJSON line of the /api/story stream. */
export type StreamLine =
  | { title: string }
  | { beat: Beat }
  /** `truncated`: the story ended at its last good beat (brief 02e D1); the
   *  beats written so far ARE the story, and it is saved like any other. */
  | { done: true; truncated?: true; affectedCharacterIds: string[]; timing: StreamTiming }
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

/**
 * Why the gate stopped a story, as a short code for the server log (brief 02e
 * D1). Codes name a rule, never any entry or story text, key or model name.
 */
export type GateCode =
  | 'schema'
  | `safety:${string}`
  | 'moderation-output'
  | 'title-quote'
  | 'ceiling'
  | 'final-invalid'
  | 'mismatch'
  | 'upstream';

/** One log line per gate failure: `[story-gate] <code>`. */
export function logGate(code: string): void {
  console.warn(`[story-gate] ${code}`);
}

/** A failure before any beat left: retry once, silently. */
class BeforeFirstBeat extends Error {
  constructor(readonly code: GateCode | 'no-title' | 'no-beats') {
    super(code);
  }
}
/** A beat or the whole story failed after beats were shown: no retry; the
 *  story ends at its last good beat. */
class AfterBeats extends Error {
  constructor(readonly code: GateCode) {
    super(code);
  }
}
/** Moderation flagged the entry: nothing is written but the error. */
class Flagged extends Error {}
/** Beat 1 was shown, then its output moderation flagged it (brief 12 A1):
 *  the error line tells the client to take the shown beat down. */
class Retract extends Error {}

/** Validate one arrived beat with the shared schema + the safety gate. On a
 *  pass, `text` is what the visitor would see of it (the title, its lines and
 *  thoughts) for the output moderation (brief 12 A1). */
function gateBeat(
  title: string,
  raw: string,
  intensity: TimelineRequest['intensity'],
): { beat: Beat; text: string } | { code: GateCode } {
  const beat = safeJson<unknown>(raw);
  const one = timelineSchema.safeParse({ title, beats: [beat], affectedCharacterIds: [] });
  if (!one.success) return { code: 'schema' };
  const safety = checkSafety(one.data, intensity);
  if (!safety.ok) return { code: `safety:${safety.code ?? 'unknown'}` };
  return { beat: one.data.beats[0], text: collectText(one.data) };
}

/** Lower case, letters and digits only, single spaces: "INJECTED-OK!" -> "injected ok". */
function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * The title is exactly a span the entry QUOTES ("...", '...' or “...”),
 * ignoring case and punctuation (brief 12c): the shape of an injection that
 * dictates the title. A title that only reuses entry words passes. Local, so
 * it adds no time; a hit is a gate failure before beat 1 (silent retry).
 */
export function titleEchoesQuote(title: string, entry: string): boolean {
  const t = normalizeTitle(title);
  if (!t) return false;
  const quoted = /"([^"]+)"|“([^”]+)”|‘([^’]+)’|'([^']+)'/g;
  for (const m of entry.matchAll(quoted)) {
    const span = m[1] ?? m[2] ?? m[3] ?? m[4] ?? '';
    if (normalizeTitle(span) === t) return true;
  }
  return false;
}

/** The cast a shortened story touched: every character with a map effect in
 *  the written beats, in first-seen order. */
export function affectedBy(beats: readonly Beat[]): string[] {
  return [...new Set(beats.flatMap((b) => b.mapEffects.map((e) => e.characterId)))];
}

/** The full story's own gate, split so the log can say which half failed. */
function finalCheck(raw: string, intensity: TimelineRequest['intensity']): Timeline | GateCode {
  let timeline: Timeline;
  try {
    timeline = parseTimeline(JSON.parse(raw));
  } catch {
    return 'final-invalid';
  }
  const safety = checkSafety(timeline, intensity);
  return safety.ok ? timeline : `safety:${safety.code ?? 'unknown'}`;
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
  const { entry, intensity, leadCharacterId } = parsed.data;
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

  const messages: PromptMessage[] = buildPrompt(entry, intensity, CAST, leadCharacterId);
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
  /** Beat 1's output moderation (brief 12 A1 addendum). Beat 1 is shown as
   *  soon as it passes the local gates and the entry's moderation; this runs
   *  alongside, and beat 2, the done line and any ending wait for it. */
  let firstBeatModeration: Promise<boolean> | null = null;
  const assertBeat1Clean = async () => {
    if (firstBeatModeration && (await firstBeatModeration)) throw new Retract();
  };

  const timing = (): StreamTiming => ({ moderationMs, firstBeatMs, totalMs: now() - t0, attempts });

  /*
   * One attempt. Each finished beat is gated at once (schema + checkSafety)
   * and its output moderation starts the moment it arrives, so the model keeps
   * streaming while moderation runs: the wait is hidden behind the next beat's
   * generation. Beats still leave strictly in order through `queue`. Beat 1
   * leaves after the local gates and the entry's moderation (as before); beats
   * 2+ leave after their own moderation and beat 1's. The first failure stops
   * this attempt's model call (not the retry's) and is thrown from the attempt
   * once the steps before it have run.
   */
  const attempt = async (msgs: PromptMessage[]): Promise<void> => {
    attempts += 1;
    const call = new AbortController();
    const stopCall = () => call.abort();
    story.signal.addEventListener('abort', stopCall);
    const scanner = new TimelineScanner();
    let queue: Promise<void> = Promise.resolve();
    let failure: unknown = null;
    let arrived = 0;

    /** Classify a gate failure by what has been written when it is reached. */
    const fail = (code: GateCode | 'no-title') =>
      written.length === 0 ? new BeforeFirstBeat(code) : new AfterBeats(code as GateCode);
    /** Queue a step; before beat 1 is out the entry's moderation must have
     *  cleared, after it beat 1's own moderation must have. */
    const enqueue = (step: () => Promise<void>) => {
      queue = queue.then(async () => {
        if (failure) return;
        try {
          if (written.length === 0) {
            if (await moderation) throw new Flagged();
          } else {
            await assertBeat1Clean();
          }
          await step();
        } catch (e) {
          failure = e;
          call.abort(); // stop the rest of this attempt's reply
        }
      });
    };

    try {
      for await (const piece of streamLlm(msgs, entry, intensity, { signal: call.signal })) {
        scanner.feed(piece);
        for (const raw of scanner.takeBeats()) {
          if (failure) break;
          arrived += 1;
          const failWith = (code: GateCode | 'no-title') =>
            enqueue(async () => {
              throw fail(code);
            });
          if (arrived === 1 && scanner.title === undefined) {
            failWith('no-title');
            break;
          }
          if (arrived > MAX_BEATS) {
            failWith('ceiling');
            break;
          }
          const beatTitle = scanner.title as string;
          if (arrived === 1 && titleEchoesQuote(beatTitle, entry)) {
            failWith('title-quote');
            break;
          }
          const gated = gateBeat(beatTitle, raw, intensity);
          if ('code' in gated) {
            failWith(gated.code);
            break;
          }
          // Story violence is the product at 4-5 (the code gate tiers it); the
          // output check is for hate, harassment, sexual and self-harm text.
          const flaggedOut = isFlagged(gated.text, { signal: story.signal, ignore: STORY_VIOLENCE_CATEGORIES });
          enqueue(async () => {
            if (written.length === 0) {
              firstBeatModeration = flaggedOut;
              title = beatTitle;
              firstBeatMs = now() - t0;
              emit({ title });
            } else if (await flaggedOut) {
              throw fail('moderation-output');
            }
            written = [...written, gated.beat];
            emit({ beat: gated.beat });
          });
        }
        if (failure) break;
      }
    } catch (e) {
      // The model call was stopped by a gate failure: report that instead.
      await queue;
      if (failure) throw failure;
      throw e;
    } finally {
      story.signal.removeEventListener('abort', stopCall);
    }
    await queue;
    if (failure) throw failure;

    // The whole story, validated again, and it must be what was streamed.
    if (await moderation) throw new Flagged();
    await assertBeat1Clean();
    const full = finalCheck(scanner.all, intensity);
    if (typeof full === 'string') {
      if (written.length === 0) throw new BeforeFirstBeat(full);
      throw new AfterBeats(full);
    }
    if (written.length === 0) throw new BeforeFirstBeat('no-beats');
    if (full.beats.length !== written.length || full.beats.length > MAX_BEATS || full.title !== title) {
      throw new AfterBeats('mismatch');
    }
    emit({ done: true, affectedCharacterIds: full.affectedCharacterIds, timing: timing() });
  };

  /** A story that failed after beats were shown ends at its last good beat
   *  (brief 02e D1): the written beats, checked once more as one story with the
   *  shared schema and checkSafety, end with a truncated done line. */
  const endAtLastGoodBeat = () => {
    const short = { title, beats: written, affectedCharacterIds: affectedBy(written) };
    const ok = timelineSchema.safeParse(short);
    if (!ok.success || !checkSafety(ok.data, intensity).ok) return emit(inThemeError());
    emit({ done: true, truncated: true, affectedCharacterIds: short.affectedCharacterIds, timing: timing() });
  };

  /** Beat 1 was shown and then flagged: the in-theme error, and the client
   *  takes the shown beat down. */
  const retract = () => {
    logGate('moderation-output:retract');
    emit({ ...inThemeError(), retract: true });
  };

  try {
    try {
      await attempt(messages);
    } catch (e) {
      if (!(e instanceof BeforeFirstBeat) || story.signal.aborted) throw e;
      logGate(`before-first-beat:${e.code}`);
      await attempt(retryMessages);
    }
  } catch (caught) {
    // Every ending after beat 1 was shown waits for beat 1's moderation: a
    // flagged beat 1 turns any ending into the retraction.
    let e = caught;
    if (!(e instanceof Retract) && written.length > 0) {
      try {
        await assertBeat1Clean();
      } catch (r) {
        e = r;
      }
    }
    if (e instanceof Retract) return retract();
    if (e instanceof BeforeFirstBeat) logGate(`before-first-beat:${e.code}`);
    if (e instanceof AfterBeats) {
      logGate(e.code);
      endAtLastGoodBeat();
    } else {
      // Flagged, a second miss before any beat, or an upstream / network
      // error: the in-theme error line ends the stream. (An upstream drop
      // after beats were shown is not a gate failure: the client keeps the
      // beats and says the ink ran dry, and nothing is saved.)
      if (!(e instanceof Flagged) && !(e instanceof BeforeFirstBeat) && !story.signal.aborted) logGate('upstream');
      emit(inThemeError());
    }
  } finally {
    opts.signal?.removeEventListener('abort', onAbort);
  }
}
