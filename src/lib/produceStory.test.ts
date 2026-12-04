import { describe, expect, it, vi } from 'vitest';
import { produceStory, type ProduceDeps } from './produceStory';
import type { StoryResult, StoryProvider } from '../data/storyApi';
import type { BankEntry } from './storyBank';
import { stubEmbed } from './stubEmbed';
import { EMBEDDING_MODEL } from '../shared/embedding';
import type { Timeline, Intensity } from '../shared/timeline';
import { CHARACTER_IDS } from '../shared/cast';

const cid = CHARACTER_IDS[0];

function timeline(title: string): Timeline {
  return {
    title,
    beats: [{ id: 'b1', diaryLines: ['Dear diary.'], thoughts: [], mapEffects: [] }],
    affectedCharacterIds: [cid],
  };
}

function bankRow(id: string, entry: string, intensity: Intensity): BankEntry {
  return {
    id,
    journal_entry: entry,
    intensity,
    embedding: stubEmbed(entry),
    embedding_model: EMBEDDING_MODEL,
    timeline: timeline(id),
    source: 'seed',
  };
}

const BANK: BankEntry[] = [
  bankRow('saved-2', 'the teacher smiled at me the whole lesson', 2),
  bankRow('saved-5', 'the locked basement room opened', 5),
];

/** Base deps: embed with the deterministic stub, store always unavailable (v1). */
function deps(over: Partial<ProduceDeps> = {}): Partial<ProduceDeps> {
  return {
    embed: async (t: string) => stubEmbed(t),
    bank: BANK,
    storeConfig: undefined,
    storeGetClosest: vi.fn(async () => ({ kind: 'unavailable' as const })),
    storeSave: vi.fn(async () => undefined),
    ...over,
  };
}

const okLive: StoryProvider = { generate: async () => ({ ok: true, timeline: timeline('live-story') }) };

describe('produceStory — Story Bank mode', () => {
  it('returns a bank story badged "bank" and never calls the Live provider', async () => {
    const live = vi.fn<(e: string, i: Intensity, p: StoryProvider) => Promise<StoryResult>>();
    const r = await produceStory('bank', 'the teacher kept smiling', 2, deps({ live }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.source).toBe('bank');
    expect(live).not.toHaveBeenCalled();
  });

  it('falls back to keyword overlap (never empty) when embedding fails', async () => {
    const embed = vi.fn(async () => {
      throw new Error('embed down');
    });
    const r = await produceStory('bank', 'the teacher smiled at me the whole lesson', 2, deps({ embed }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.source).toBe('bank');
      expect(r.note).toMatch(/approximate match/i);
    }
  });
});

describe('produceStory — Live AI mode', () => {
  it('returns a Live-AI story badged "live" on success', async () => {
    const r = await produceStory('live', 'I went to class.', 2, deps({ live: async () => ({ ok: true, timeline: timeline('live-story') }), liveProvider: okLive }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.source).toBe('live');
      expect(r.timeline.title).toBe('live-story');
    }
  });

  it('FALLBACK: a Live-AI error falls through to a Story-Bank story with the slow note', async () => {
    const live = async (): Promise<StoryResult> => ({ ok: false, kind: 'error', message: 'ink ran dry' });
    const r = await produceStory('live', 'the teacher smiled at me', 2, deps({ live }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.source).toBe('bank');
      expect(r.note).toMatch(/the live diary was slow/i);
    }
  });

  it('offline is surfaced as-is (no fallback, history still readable)', async () => {
    const live = async (): Promise<StoryResult> => ({ ok: false, kind: 'offline', message: 'offline' });
    const r = await produceStory('live', 'anything', 2, deps({ live }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.kind).toBe('offline');
  });

  it('SAVE IS FIRE-AND-FORGET: a rejecting store save does NOT change the user-facing Timeline', async () => {
    const storeSave = vi.fn(async () => {
      throw new Error('store down');
    });
    let savePromise: Promise<void> | undefined;
    const r = await produceStory(
      'live',
      'I went to class.',
      2,
      deps({
        live: async () => ({ ok: true, timeline: timeline('live-story') }),
        storeSave,
        storeConfig: { baseUrl: 'https://store.example.test', key: 'test-only' },
      }),
      (p) => (savePromise = p),
    );
    // The story is returned unchanged even though the save will reject.
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.source).toBe('live');
      expect(r.timeline.title).toBe('live-story');
    }
    // The save settles without throwing to the caller.
    await expect(savePromise).resolves.toBeUndefined();
  });

  it('a shortened story that is "unsaved" is returned for the page but never saved to the store (brief 02e D1)', async () => {
    const storeSave = vi.fn(async () => undefined);
    const onSaved = vi.fn();
    const r = await produceStory(
      'live',
      'x',
      2,
      deps({
        live: async () => ({ ok: true, timeline: timeline('short'), truncated: true, unsaved: true }),
        storeSave,
        storeConfig: { baseUrl: 'https://store.example.test', key: 'test-only' },
      }),
      onSaved,
    );
    expect(r).toMatchObject({ ok: true, unsaved: true, source: 'live' });
    expect(onSaved).not.toHaveBeenCalled();
    expect(storeSave).not.toHaveBeenCalled();
  });

  it('with no store configured (v1), a live story spends no embed call and no save (brief 02e item 4f)', async () => {
    const embed = vi.fn(async (t: string) => stubEmbed(t));
    const storeSave = vi.fn(async () => undefined);
    const onLiveSaved = vi.fn();
    const r = await produceStory(
      'live',
      'I went to class.',
      2,
      deps({ live: async () => ({ ok: true, timeline: timeline('live-story') }), embed, storeSave }),
      onLiveSaved,
    );
    expect(r.ok).toBe(true);
    await new Promise((res) => setTimeout(res, 0));
    expect(embed).not.toHaveBeenCalled();
    expect(storeSave).not.toHaveBeenCalled();
    expect(onLiveSaved).not.toHaveBeenCalled();
  });

  it('a live story that broke off after beats stays broken: no Story Bank swap', async () => {
    const embed = vi.fn(async (t: string) => stubEmbed(t));
    const r = await produceStory(
      'live',
      'I went to class.',
      2,
      deps({ live: async () => ({ ok: false, kind: 'broken', message: 'The ink ran dry.' }), embed }),
    );
    expect(r).toEqual({ ok: false, kind: 'broken', message: 'The ink ran dry.' });
    expect(embed).not.toHaveBeenCalled();
  });

  it('hands each streamed beat to the app through live.onPartial', async () => {
    const onPartial = vi.fn();
    const live = vi.fn(async (_e: string, _i: Intensity, _p: StoryProvider, opts?: { onPartial?(p: unknown): void }) => {
      opts?.onPartial?.({ title: 't', beats: [] });
      return { ok: true as const, timeline: timeline('live-story') };
    });
    await produceStory('live', 'I went to class.', 2, deps({ live }), undefined, { onPartial });
    expect(onPartial).toHaveBeenCalledWith({ title: 't', beats: [] });
  });
});

describe('produceStory lead (brief 02f item 7)', () => {
  it('Story Bank ignores the lead: no Live call is made with it', async () => {
    const live = vi.fn<(e: string, i: Intensity, p: StoryProvider) => Promise<StoryResult>>();
    const r = await produceStory('bank', 'the teacher kept smiling', 2, deps({ live }), undefined, { leadCharacterId: 'classmate' });
    expect(r).toMatchObject({ ok: true, source: 'bank' });
    expect(live).not.toHaveBeenCalled();
  });

  it('Live AI hands the lead to the live call', async () => {
    const live = vi.fn(async () => ({ ok: true as const, timeline: timeline('live-story') }));
    await produceStory('live', 'I went to class.', 2, deps({ live }), undefined, { leadCharacterId: 'classmate' });
    expect(live).toHaveBeenCalledWith('I went to class.', 2, expect.anything(), expect.objectContaining({ leadCharacterId: 'classmate' }));
  });
});
