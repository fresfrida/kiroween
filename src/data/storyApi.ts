/**
 * Story provider boundary — the ONE seam between the UI and story generation.
 *
 * The UI calls `generateStory({ entry, intensity })` and gets back a validated
 * `Timeline` (or an error result). TODAY the default provider is a LOCAL STUB
 * (`stubStoryProvider`) so this PR builds and tests green on its own. A PARALLEL
 * task builds the real serverless `/api/story` function; swapping to it is one
 * line — set `activeProvider = httpStoryProvider` (below) — with no call-site
 * changes. The response is validated with the shared schema either way.
 */

import type { Intensity, Timeline, TimelineRequest } from '../shared/timeline';
import { parseTimeline } from '../shared/timeline';
import { makeStubTimeline } from './stubStory';

export type StoryResult =
  | { ok: true; timeline: Timeline }
  | { ok: false; kind: 'offline' | 'error'; message: string };

/** A provider turns a request into a validated Timeline or throws. */
export interface StoryProvider {
  generate(req: TimelineRequest): Promise<Timeline>;
}

/** Local stub: deterministic, schema-valid Timeline. No network, no key. */
export const stubStoryProvider: StoryProvider = {
  async generate({ entry, intensity }) {
    // Simulate the "diary is writing back" delay so loading states show.
    await new Promise((r) => setTimeout(r, 600));
    return parseTimeline(makeStubTimeline(entry, intensity));
  },
};

/**
 * Real provider: POST /api/story, validate the response with the shared schema.
 * Wired but NOT active — the serverless function is a later task. Flip
 * `activeProvider` to this when the endpoint exists.
 */
export const httpStoryProvider: StoryProvider = {
  async generate(req) {
    const res = await fetch('/api/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) throw new Error(`Story request failed: ${res.status}`);
    return parseTimeline(await res.json());
  },
};

/** The active provider. Swap this one line to go live. */
export const activeProvider: StoryProvider = stubStoryProvider;

/**
 * The single entry point the UI calls. Catches offline and failures and returns
 * a typed result instead of throwing, so the form handler stays simple.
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
    const timeline = await provider.generate({ entry, intensity });
    return { ok: true, timeline };
  } catch (err) {
    return {
      ok: false,
      kind: 'error',
      message: err instanceof Error ? err.message : 'The diary could not write back.',
    };
  }
}
