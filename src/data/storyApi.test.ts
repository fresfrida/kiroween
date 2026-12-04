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

  it('surfaces a generic error on a reachable JSON fault (500 with JSON)', async () => {
    // Reachable server, JSON body, no themed shape -> error, NOT a stub fallback.
    vi.stubGlobal('fetch', mockFetch(500, { oops: true }));
    const r = await httpStoryProvider.generate({ entry: 'hi', intensity: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.kind).toBe('error');
  });
});

describe('generateStory fallback', () => {
  it('falls back to the stub when fetch throws (network down)', async () => {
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

  it('falls back to the stub when /api/story 404s (no serverless fn in dev)', async () => {
    vi.stubGlobal('fetch', mockFetch(404, { notFound: true }));
    const r = await generateStory('I went to class.', 1, httpStoryProvider);
    expect(r.ok).toBe(true);
  });

  it('falls back to the stub on a non-JSON page from /api/story', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON');
        },
      })) as unknown as typeof fetch,
    );
    const r = await generateStory('I went to class.', 1, httpStoryProvider);
    expect(r.ok).toBe(true);
  });

  it('does NOT fall back to the stub on a themed 200 error (surfaces it)', async () => {
    const message = 'The ink ran dry.';
    vi.stubGlobal('fetch', mockFetch(200, { error: true, message }));
    const r = await generateStory('hi', 1, httpStoryProvider);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toBe(message);
  });
});

describe('generateStory lead (brief 02f item 7)', () => {
  it('sends leadCharacterId with the request only when one is given', async () => {
    const f = mockFetch(200, validTimeline());
    vi.stubGlobal('fetch', f);
    await generateStory('I went to class.', 2, httpStoryProvider, { leadCharacterId: 'classmate' });
    await generateStory('I went to class.', 2, httpStoryProvider);
    const bodies = vi.mocked(f).mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)));
    expect(bodies[0]).toEqual({ entry: 'I went to class.', intensity: 2, leadCharacterId: 'classmate' });
    expect(bodies[1]).toEqual({ entry: 'I went to class.', intensity: 2 });
  });
});
