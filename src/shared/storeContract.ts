/**
 * The HTTP contract for the future Lightsail story-store service.
 *
 * This is the FROZEN seam between Story Bank v1 (the committed-seed MVP in this
 * repo) and the v2 live-growing SQLite service a separate worker builds. v2
 * implements a service to exactly these request/response shapes; v1's client
 * (`src/lib/storyStore.ts`) is built to them but ALWAYS falls through to the
 * committed seed JSON (store not configured / unreachable), so v1 ships and
 * tests with no service.
 *
 * Prose spec with status codes and timeout semantics: `docs/story-store-contract.md`.
 * These types exist so `tsc` catches drift between the two sides.
 *
 * Transport (server-side only, documented in `.env.example`):
 *   - base URL from env `STORY_STORE_URL`
 *   - every request carries header `X-Story-Store-Key: <STORY_STORE_KEY>`
 *     (except `GET /health`, which needs no auth)
 *   - bodies are `application/json; charset=utf-8`
 *
 * The browser NEVER calls this service — only a Vercel server route does. The
 * key is server-side only, never in the client bundle (same rule as LLM_API_KEY).
 */

import type { Timeline, Intensity } from './timeline';

/** Header name carrying the shared secret on every authed request. */
export const STORY_STORE_KEY_HEADER = 'X-Story-Store-Key' as const;

/**
 * Client aborts any store call at this many ms. Timeout, connection error,
 * `>=500`, or `found:false` ALL map to the same outcome: store unusable → fall
 * to the committed seed JSON. The store is best-effort, never a hard dependency.
 */
export const STORE_TIMEOUT_MS = 3000 as const;

/** `GET /health` → `200`. Liveness only; leaks nothing (no row counts, no samples). */
export interface HealthResponse {
  status: 'ok';
}

/** `POST /stories` — save a story (fire-and-forget, best-effort). */
export interface SaveStoryRequest {
  journal_entry: string;
  intensity: Intensity;
  embedding: number[];
  embedding_model: string;
  timeline_json: Timeline;
  source: 'seed' | 'live';
}

/**
 * `POST /stories` responses:
 *   201 { saved:true,  id, skipped_duplicate:false }
 *   200 { saved:false, id:null, skipped_duplicate:true }  (sim>0.95 dedup)
 */
export interface SaveStoryResponse {
  saved: boolean;
  id: string | null;
  skipped_duplicate: boolean;
}

/** `POST /stories/closest` — retrieve the single closest story. */
export interface ClosestStoryRequest {
  embedding: number[];
  embedding_model: string;
  intensity: Intensity;
}

/**
 * `POST /stories/closest` responses (both 200):
 *   { found:true, timeline_json, similarity, matched_intensity, source }
 *   { found:false }  → client falls to seed JSON
 */
export type ClosestStoryResponse =
  | {
      found: true;
      timeline_json: Timeline;
      similarity: number;
      matched_intensity: Intensity;
      source: 'seed' | 'live';
    }
  | { found: false };

/** 400 / 401 error bodies. Config bugs: logged server-side, still fall to seed JSON. */
export interface StoreErrorResponse {
  error: 'invalid_body' | 'unauthorized';
  detail?: string;
}
