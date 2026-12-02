import { afterEach, describe, expect, it, vi } from 'vitest';
import { httpStoryProvider, generateStory } from './storyApi';
import { CHARACTER_IDS } from '../shared/cast';

const id = CHARACTER_IDS[0];

/** A schema-valid timeline the real route would return on success. */
function validTimeline() {
  return {
    title: 'A quiet, wrong morning',
    beats: [
      {
        id: 'beat-1',
        diaryLines: ['Dear diary, I went to class.'],
        thoughts: [{ characterId: id, thought: 'Soon.' }],
        mapEffects: [{ characterId: id, effect: 'flicker' }],
      },
    ],
    affectedCharacterIds: [id],
  };
}

function mockFetch(status: number, body: unknown) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('httpStoryProvider', () => {
  it('returns a validated timeline on a 200 success payload', async () => {
    vi.stubGlobal('fetch', mockFetch(200, validTimeline()));
    const r = await httpStoryProvider.generate({ entry: 'I went to class.', intensity: 1 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.timeline.title).toBe('A quiet, wrong morning');
  });

  it('surfaces the server message on a 200 { error: true } payload (the bug)', async () => {
    // The server returns HTTP 200 with a themed error. It must become an error
    // result carrying that message — NOT be fed to parseTimeline.
    const message = 'The diary tried to write back, but the ink ran dry.';
    vi.stubGlobal('fetch', mockFetch(200, { error: true, message }));
    const r = await httpStoryProvider.generate({ entry: 'hi', intensity: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.kind).toBe('error');
      expect(r.message).toBe(message);
    }
  });

  it('does not throw a schema error on the 200 error payload', async () => {
    vi.stubGlobal('fetch', mockFetch(200, { error: true }));
    await expect(httpStoryProvider.generate({ entry: 'hi', intensity: 1 })).resolves.toMatchObject({
      ok: false,
      kind: 'error',
    });
  });
});

describe('generateStory fallback', () => {
  it('falls back to the stub when the server is unreachable (fetch throws)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }) as unknown as typeof fetch,
    );
    const r = await generateStory('I went to class.', 1, httpStoryProvider);
    // Stub returns a valid timeline, so the UI stays playable in dev-no-server.
    expect(r.ok).toBe(true);
  });
});
