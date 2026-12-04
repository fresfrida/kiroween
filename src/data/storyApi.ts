/**
 * Story provider boundary — the ONE seam between the UI and story generation.
 *
 * The UI calls `generateStory(entry, intensity)` and gets back a validated
 * `Timeline` (or a typed error result). The ACTIVE path is the real serverless
 * route `POST /api/story` (`httpStoryProvider`). The local stub
 * (`stubStoryProvider`) is the FALLBACK only: it runs when there is no server
 * to reach in a dev-no-server context (the fetch itself fails to connect), so
 * the UI stays playable with `vite` alone and tests stay deterministic.
 *
 * This module imports NOTHING from `src/server/*`. Server code (and the LLM
 * key it reads) must never enter the client bundle; the only link to the
 * server is the HTTP call below.
 */

import type { Beat, Intensity, Timeline, TimelineRequest } from '../shared/timeline';
import { MAX_BEATS, parseTimeline, timelineSchema } from '../shared/timeline';
import { makeStubTimeline } from './stubStory';
import type { CharacterId } from '../shared/cast';

export type StoryResult =
  /** `truncated`: the server ended the story at its last good beat (brief 02e
   *  D1); it is a normal ending. `unsaved`: such a shortened story did not pass
   *  the full schema as one story, so it stays on the page and is NOT saved. */
  | { ok: true; timeline: Timeline; truncated?: true; unsaved?: true }
  | { ok: false; kind: 'offline' | 'error'; message: string }
  /** The live story stopped AFTER some beats were shown (brief 02e): the shown
   *  beats stay on the page, the story is not saved, no Story Bank fallback. */
  | { ok: false; kind: 'broken'; message: string };

/** The story so far while it streams in: the title and the beats that have
 *  arrived (each one already gated by the server and re-checked here). */
export interface PartialStory {
  title: string;
  beats: Beat[];
}

export interface GenerateOptions {
  /** Called with the story so far each time a beat arrives. */
  onPartial?(partial: PartialStory): void;
  /** The character the visitor chose to lead (brief 02f item 7); sent with the
   *  request. Absent: no lead, today's prompt. */
  leadCharacterId?: CharacterId;
}

/** A provider turns a request into a typed StoryResult (never throws for an
 *  expected failure; it returns an error result the UI renders in theme). */
export interface StoryProvider {
  generate(req: TimelineRequest, opts?: GenerateOptions): Promise<StoryResult>;
}

/** The server's in-theme error payload: HTTP 200 with `{ error: true, message }`. */
interface ServerErrorPayload {
  error: true;
  message?: string;
  /** Streaming: the shown beat 1 was flagged after it was shown (brief 12). */
  retract?: boolean;
}

function isServerErrorPayload(body: unknown): body is ServerErrorPayload {
  return typeof body === 'object' && body !== null && (body as { error?: unknown }).error === true;
}

const GENERIC_ERROR = 'The diary could not write back. Try again in a moment.';

/**
 * Thrown by the HTTP provider when `/api/story` is not there to answer at all
 * (no serverless function in a plain `vite`/`vite preview` dev-no-server run):
 * the request 404/405s or returns a non-JSON page. `generateStory` catches this
 * (and a raw network throw) and falls back to the stub so the UI stays playable
 * with no server. A REACHABLE server that returns a themed `{ error: true }`
 * JSON is NOT this case — that is surfaced to the user as written.
 */
class ServerUnreachableError extends Error {}

/** Local stub: deterministic, schema-valid Timeline. No network, no key. */
export const stubStoryProvider: StoryProvider = {
  async generate({ entry, intensity }) {
    // Simulate the "diary is writing back" delay so loading states show.
    await new Promise((r) => setTimeout(r, 600));
    return { ok: true, timeline: parseTimeline(makeStubTimeline(entry, intensity)) };
  },
};

/**
 * Real provider: POST /api/story and turn the response into a StoryResult.
 *
 * The server returns HTTP 200 for BOTH success and its in-theme error:
 *   - success -> a Timeline object;
 *   - themed failure -> `{ error: true, message }` (still HTTP 200).
 * So a 200 is not proof of success. We must detect `{ error: true }` FIRST and
 * surface the server's own message as an in-theme error — never feed that
 * payload to `parseTimeline` (which would throw a Zod error and discard the
 * server's message).
 *
 * Reachability vs failure:
 *   - route absent (404/405) or a non-JSON body -> ServerUnreachableError, so
 *     `generateStory` falls back to the stub (dev-no-server / Pages preview);
 *   - reachable server, `{ error: true }` JSON -> in-theme error as written;
 *   - 2xx with a valid Timeline -> success;
 *   - any other reachable fault with JSON -> generic in-theme error.
 */
export const httpStoryProvider: StoryProvider = {
  async generate(req, opts = {}) {
    const res = await fetch('/api/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });

    // 404/405 means there is no serverless function answering here.
    if (res.status === 404 || res.status === 405) {
      throw new ServerUnreachableError(`no /api/story (status ${res.status})`);
    }

    // The live story streams in as newline-delimited JSON (brief 02e).
    if (res.body && (res.headers.get('content-type') ?? '').includes('application/x-ndjson')) {
      return readStoryStream(res.body, opts);
    }

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      // A non-JSON body (e.g. an HTML error page) means no real route answered.
      throw new ServerUnreachableError('non-JSON response from /api/story');
    }

    // Themed server error arrives as HTTP 200 { error: true, message }.
    if (isServerErrorPayload(body)) {
      return { ok: false, kind: 'error', message: body.message ?? GENERIC_ERROR };
    }

    if (!res.ok) {
      // Reachable server returned a JSON fault without the themed shape.
      return { ok: false, kind: 'error', message: GENERIC_ERROR };
    }

    // Success: validate the timeline with the shared schema (throws on invalid).
    return { ok: true, timeline: parseTimeline(body) };
  },
};

/** One line of the /api/story stream (the server's StreamLine). */
type StreamLine =
  | { title: string }
  | { beat: unknown }
  | { done: true; truncated?: boolean; affectedCharacterIds: unknown }
  | ServerErrorPayload;

/**
 * Read the NDJSON story stream. Each beat is re-checked with the shared schema
 * (with the title) before the app sees it; on "done" the WHOLE story is
 * validated (parseTimeline + the beat ceiling) and only then returned (and so
 * saved). A failure before any beat is a plain error (the Story Bank fallback
 * applies); after beats it is 'broken' (they stay on the page, nothing saved).
 */
export async function readStoryStream(body: ReadableStream<Uint8Array>, opts: GenerateOptions = {}): Promise<StoryResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let title: string | undefined;
  const beats: Beat[] = [];
  const fail = (message = GENERIC_ERROR): StoryResult =>
    beats.length > 0 ? { ok: false, kind: 'broken', message } : { ok: false, kind: 'error', message };

  const handle = (line: StreamLine): StoryResult | null => {
    if (isServerErrorPayload(line)) {
      // Brief 12 A1: the server's output moderation flagged a beat that was
      // already shown. Take it down: the story becomes a plain error, as if no
      // beat had arrived (the app then shows the error path, not the beats).
      if (line.retract === true) beats.length = 0;
      return fail(line.message ?? GENERIC_ERROR);
    }
    if ('title' in line && typeof line.title === 'string') {
      title = line.title;
      return null;
    }
    if ('beat' in line) {
      const one = timelineSchema.safeParse({ title, beats: [line.beat], affectedCharacterIds: [] });
      if (!one.success || beats.length >= MAX_BEATS) return fail();
      beats.push(one.data.beats[0]);
      opts.onPartial?.({ title: one.data.title, beats: [...beats] });
      return null;
    }
    if ('done' in line && line.done === true) {
      const truncated = line.truncated === true;
      try {
        const timeline = parseTimeline({ title, beats, affectedCharacterIds: line.affectedCharacterIds });
        if (timeline.beats.length > MAX_BEATS) return fail();
        return truncated ? { ok: true, timeline, truncated: true } : { ok: true, timeline };
      } catch {
        // A story the server ended at its last good beat that does not pass as
        // one story: its beats (each gated) stay with a normal ending, unsaved.
        if (truncated && title !== undefined && beats.length > 0 && beats.length <= MAX_BEATS) {
          return { ok: true, timeline: { title, beats: [...beats], affectedCharacterIds: [] }, truncated: true, unsaved: true };
        }
        return fail();
      }
    }
    return null; // an unknown line: ignore it
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const text = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!text) continue;
        let line: StreamLine;
        try {
          line = JSON.parse(text) as StreamLine;
        } catch {
          return fail();
        }
        const result = handle(line);
        if (result) {
          void reader.cancel().catch(() => {});
          return result;
        }
      }
      if (done) break;
    }
  } catch {
    // The connection dropped mid-story.
    return fail();
  }
  // The stream ended without a done line.
  return fail();
}

/** The active provider: the real serverless route. */
export const activeProvider: StoryProvider = httpStoryProvider;

/**
 * The single entry point the UI calls. Returns a typed result instead of
 * throwing, so the form handler stays simple.
 *
 * Fallback: if the real provider signals the route is unreachable (a raw fetch
 * throw with no network, or a ServerUnreachableError for a 404/405/non-JSON —
 * the dev-no-server case), fall back to the stub so the app stays playable. A
 * themed server error (reachable server, `{ error: true }`) is NOT a fallback
 * case — it is surfaced to the user as the server wrote it.
 */
export async function generateStory(
  entry: string,
  intensity: Intensity,
  provider: StoryProvider = activeProvider,
  opts: GenerateOptions = {},
): Promise<StoryResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, kind: 'offline', message: 'You are offline — story generation needs a connection.' };
  }
  try {
    const lead = opts.leadCharacterId;
    return await provider.generate({ entry, intensity, ...(lead ? { leadCharacterId: lead } : {}) }, opts);
  } catch {
    // The real route was unreachable (no serverless function in plain `vite`).
    // Fall back to the local stub so the UI stays usable in dev-no-server.
    if (provider !== stubStoryProvider) {
      try {
        return await stubStoryProvider.generate({ entry, intensity });
      } catch {
        /* fall through to the generic error below */
      }
    }
    return { ok: false, kind: 'error', message: GENERIC_ERROR };
  }
}
