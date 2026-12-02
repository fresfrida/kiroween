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

import type { Intensity, Timeline, TimelineRequest } from '../shared/timeline';
import { parseTimeline } from '../shared/timeline';
import { makeStubTimeline } from './stubStory';

export type StoryResult =
  | { ok: true; timeline: Timeline }
  | { ok: false; kind: 'offline' | 'error'; message: string };

/** A provider turns a request into a typed StoryResult (never throws for an
 *  expected failure; it returns an error result the UI renders in theme). */
export interface StoryProvider {
  generate(req: TimelineRequest): Promise<StoryResult>;
}

/** The server's in-theme error payload: HTTP 200 with `{ error: true, message }`. */
interface ServerErrorPayload {
  error: true;
  message?: string;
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
  async generate(req) {
    const res = await fetch('/api/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });

    // 404/405 means there is no serverless function answering here.
    if (res.status === 404 || res.status === 405) {
      throw new ServerUnreachableError(`no /api/story (status ${res.status})`);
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
): Promise<StoryResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, kind: 'offline', message: 'You are offline — story generation needs a connection.' };
  }
  try {
    return await provider.generate({ entry, intensity });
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
