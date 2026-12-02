/**
 * The swap module — client of the future Lightsail story-store service, built to
 * the frozen contract (`docs/story-store-contract.md`, `src/shared/storeContract.ts`).
 *
 * In v1 the store is NEVER configured, so every call returns "unavailable" with
 * no network hop and the caller falls through to the committed seed JSON. This is
 * the seam v2 plugs into with ZERO app change: when a server route wires a real
 * base URL + key through `StoreConfig`, these same functions reach the service
 * with a 3s AbortController timeout and the contract's failure semantics.
 *
 * Timeout / connection error / >=500 / found:false ALL map to the same outcome:
 * store unusable → fall to committed seed JSON (contract). 400/401 are config
 * bugs: logged, still fall through so the user never sees a break.
 *
 * SECURITY: the browser must NEVER call the store directly, and the key must
 * never reach the bundle. In v1 nothing here reads an env var or a key, so the
 * client bundle contains no store URL/key (asserted by a dist grep test). When
 * v2 lands, a Vercel SERVER route supplies `StoreConfig`; the key stays there.
 */

import type {
  ClosestStoryRequest,
  ClosestStoryResponse,
  SaveStoryRequest,
  SaveStoryResponse,
} from '../shared/storeContract';
import { STORE_TIMEOUT_MS, STORY_STORE_KEY_HEADER } from '../shared/storeContract';

/** Supplied by a server route in v2; absent in v1 (store not configured). */
export interface StoreConfig {
  baseUrl: string;
  key: string;
}

/** A retrieve outcome the caller can act on without seeing HTTP details. */
export type StoreClosestResult =
  | { kind: 'found'; response: Extract<ClosestStoryResponse, { found: true }> }
  | { kind: 'unavailable' };

async function postJson(url: string, body: unknown, key: string, signal: AbortSignal): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      [STORY_STORE_KEY_HEADER]: key,
    },
    body: JSON.stringify(body),
    signal,
  });
}

/** An AbortSignal that fires after STORE_TIMEOUT_MS, with its timer cleared on settle. */
function timeoutSignal(): { signal: AbortSignal; clear: () => void } {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), STORE_TIMEOUT_MS);
  return { signal: ctrl.signal, clear: () => clearTimeout(id) };
}

/**
 * Retrieve the closest saved story from the store. Returns `{ kind:'unavailable' }`
 * for an unconfigured store (v1), any timeout/connection error/>=500/400/401, or
 * `found:false` — the caller then uses the committed seed JSON.
 */
export async function getClosest(
  req: ClosestStoryRequest,
  config: StoreConfig | undefined,
): Promise<StoreClosestResult> {
  if (!config) return { kind: 'unavailable' };
  const { signal, clear } = timeoutSignal();
  try {
    const res = await postJson(`${config.baseUrl}/stories/closest`, req, config.key, signal);
    if (!res.ok) return { kind: 'unavailable' }; // >=500, 400, 401 all fall through
    const data = (await res.json()) as ClosestStoryResponse;
    if (!data.found) return { kind: 'unavailable' };
    return { kind: 'found', response: data };
  } catch {
    // Timeout/abort or network error: store unusable.
    return { kind: 'unavailable' };
  } finally {
    clear();
  }
}

/**
 * Save a story to the store, FIRE-AND-FORGET. Never throws to the caller and
 * never blocks the user: a failure/timeout/down-box/bad-key resolves quietly.
 * Returns the parsed response on success, or undefined on any failure.
 */
export async function saveStory(
  req: SaveStoryRequest,
  config: StoreConfig | undefined,
): Promise<SaveStoryResponse | undefined> {
  if (!config) return undefined;
  const { signal, clear } = timeoutSignal();
  try {
    const res = await postJson(`${config.baseUrl}/stories`, req, config.key, signal);
    if (!res.ok) return undefined;
    return (await res.json()) as SaveStoryResponse;
  } catch {
    return undefined;
  } finally {
    clear();
  }
}
