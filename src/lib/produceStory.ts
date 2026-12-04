/**
 * The story-production orchestrator — implements the fallback decision tree.
 *
 * One entry point, `produceStory(mode, entry, intensity, deps)`, chosen by the
 * mode toggle. It returns a `StoryResult` carrying a `source` badge ('live' |
 * 'bank') and an optional in-theme `note`, both OUTSIDE the strict Timeline.
 *
 * Decision tree (plan-review finding 3):
 *   offline            → offline state (handled by the Live provider's guard).
 *   mode 'live'        → POST /api/story (with a client timeout).
 *       200 + valid    → badge "Live AI";  THEN fire-and-forget save to store
 *                        (only when a store is configured; v1 has none).
 *       broke off after → 'broken' as-is: the shown beats stay, no bank swap.
 *       beats shown
 *       error/timeout/ → fall through to Story-Bank retrieval with the note
 *       network/>=500     "the live diary was slow — here is the closest saved story."
 *   mode 'bank'        → embed → findClosest over the seed JSON; embed fail →
 *                        keyword overlap. Badge "Story Bank" + note per rules.
 *   last resort        → there is ALWAYS a seed story; never an empty state.
 *
 * NO story-writing model runs in bank mode: this module calls embedText
 * (/api/embed) and the seed matcher only — never the Live provider — on the
 * bank path. Enforced by a test that spies on fetch.
 */

import type { Intensity } from '../shared/timeline';
import type { GenerateOptions, StoryProvider, StoryResult } from '../data/storyApi';
import { generateStory, httpStoryProvider } from '../data/storyApi';
import {
  embedText,
  findClosest,
  keywordMatch,
  type BankEntry,
  type BankMatch,
} from './storyBank';
import { SEED_BANK } from './seedBank';
import { getClosest, saveStory, type StoreConfig } from './storyStore';
import type { SaveStoryRequest } from '../shared/storeContract';
import { EMBEDDING_MODEL } from '../shared/embedding';

export type Mode = 'live' | 'bank';

/** Injectable collaborators so the chain is unit-testable without a network. */
export interface ProduceDeps {
  /** Embed the entry (default: the real /api/embed route). */
  embed: (text: string, opts?: { signal?: AbortSignal }) => Promise<number[]>;
  /** The seed bank to match over (default: the committed seed JSON). */
  bank: readonly BankEntry[];
  /** The Live-AI entry point (default: generateStory over the HTTP provider). */
  live: (entry: string, intensity: Intensity, provider: StoryProvider, opts?: GenerateOptions) => Promise<StoryResult>;
  /** The Live-AI HTTP provider (default: httpStoryProvider). */
  liveProvider: StoryProvider;
  /** Store config for the future service; undefined in v1 (unconfigured). */
  storeConfig: StoreConfig | undefined;
  /** Retrieve from the store (default: the contract client). */
  storeGetClosest: typeof getClosest;
  /** Save to the store, fire-and-forget (default: the contract client). */
  storeSave: typeof saveStory;
}

const DEFAULT_DEPS: ProduceDeps = {
  embed: embedText,
  bank: SEED_BANK,
  live: generateStory,
  liveProvider: httpStoryProvider,
  storeConfig: undefined,
  storeGetClosest: getClosest,
  storeSave: saveStory,
};

const LIVE_SLOW_NOTE = 'the live diary was slow — here is the closest saved story.';

/** Turn a BankMatch into a success StoryResult carrying the bank badge + note. */
function bankResult(match: BankMatch, overrideNote?: string): StoryResult {
  return { ok: true, timeline: match.timeline, source: 'bank', note: overrideNote ?? match.note };
}

/**
 * Story-Bank retrieval, shared by bank mode and the Live-AI fallback.
 * Tries the store first (v1: always unavailable → seed JSON), then embeds and
 * cosine-matches the seed JSON, then keyword-overlaps if embedding fails. Always
 * returns a story (never an empty state) unless the bank is truly empty.
 */
async function retrieveFromBank(
  entry: string,
  intensity: Intensity,
  deps: ProduceDeps,
  overrideNote?: string,
): Promise<StoryResult> {
  // 1. Embed the entry. On failure, keyword-overlap over the seed JSON.
  let embedding: number[] | undefined;
  try {
    embedding = await deps.embed(entry);
  } catch {
    embedding = undefined;
  }

  // 2. If we have an embedding, try the live store first (unavailable in v1),
  //    then cosine-match the committed seed JSON.
  if (embedding) {
    const fromStore = await deps.storeGetClosest(
      { embedding, embedding_model: EMBEDDING_MODEL, intensity },
      deps.storeConfig,
    );
    if (fromStore.kind === 'found') {
      const r = fromStore.response;
      const note =
        overrideNote ??
        (r.similarity < 0.5 ? 'the closest saved story — not written for your entry.' : undefined);
      return { ok: true, timeline: r.timeline_json, source: 'bank', note };
    }

    const match = findClosest(embedding, intensity, deps.bank);
    if (match) return bankResult(match, overrideNote);
  }

  // 3. Keyword overlap (embed failed, or no eligible cosine row).
  const kw = keywordMatch(entry, intensity, deps.bank);
  if (kw) return bankResult(kw, overrideNote);

  // 4. Truly empty bank — should not happen with the committed seed.
  return { ok: false, kind: 'error', message: 'The diary has no saved pages to read from.' };
}

/**
 * Fire-and-forget save of a successful Live-AI story. Rendered to the user
 * FIRST (the caller does not await this); a failure/timeout/down-box/bad-key
 * produces zero user-visible change. Returns a promise only so tests can await
 * that it settled; callers ignore it.
 */
export function saveLiveStory(
  entry: string,
  intensity: Intensity,
  result: Extract<StoryResult, { ok: true }>,
  deps: ProduceDeps = DEFAULT_DEPS,
): Promise<void> {
  return (async () => {
    try {
      // Embed for the stored row so a future retrieve can match it.
      const embedding = await deps.embed(entry);
      const body: SaveStoryRequest = {
        journal_entry: entry,
        intensity,
        embedding,
        embedding_model: EMBEDDING_MODEL,
        timeline_json: result.timeline,
        source: 'live',
      };
      await deps.storeSave(body, deps.storeConfig);
    } catch {
      // Swallowed on purpose: the save is best-effort and off the critical path.
    }
  })();
}

/**
 * Produce a story for the chosen mode. See the decision tree in the file header.
 * `onLiveSaved` is invoked with the fire-and-forget save promise AFTER the story
 * is returned, so the UI can render first (the App ignores the promise).
 * `live.onPartial` (brief 02e) hands the app each beat of a live story as it
 * streams in, so playback starts on beat 1.
 */
export async function produceStory(
  mode: Mode,
  entry: string,
  intensity: Intensity,
  deps: Partial<ProduceDeps> = {},
  onLiveSaved?: (p: Promise<void>) => void,
  live: GenerateOptions = {},
): Promise<StoryResult> {
  const d: ProduceDeps = { ...DEFAULT_DEPS, ...deps };

  if (mode === 'bank') {
    // Bank mode NEVER calls the Live provider.
    return retrieveFromBank(entry, intensity, d);
  }

  // Live AI mode.
  const result = await d.live(entry, intensity, d.liveProvider, live);

  // Offline is surfaced as-is (no generation, history still readable). A story
  // that broke off AFTER beats were shown stays as it is: its beats are on the
  // page, so no Story Bank swap (brief 02e).
  if (!result.ok && (result.kind === 'offline' || result.kind === 'broken')) return result;

  if (result.ok) {
    // Render first, THEN save — fire-and-forget, never awaited here. With no
    // store configured (v1) there is nothing to save to, so no embed call is
    // spent on it (brief 02e item 4f).
    if (d.storeConfig !== undefined && !result.unsaved) {
      const savePromise = saveLiveStory(entry, intensity, { ok: true, timeline: result.timeline }, d);
      if (onLiveSaved) onLiveSaved(savePromise);
    }
    return { ...result, source: 'live' };
  }

  // Live miss (error / timeout / network / >=500): fall to Story Bank.
  return retrieveFromBank(entry, intensity, d, LIVE_SLOW_NOTE);
}
