import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isFlagged } from './moderation';

// The real isFlagged with a fake key and a stubbed fetch: no network, no real key.
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.stubEnv('LLM_PROVIDER', 'openai');
  vi.stubEnv('LLM_API_KEY', 'test-key-not-real');
  vi.stubEnv('LLM_STUB', '');
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  warn.mockRestore();
});

const logs = () => warn.mock.calls.map((c) => c.map(String).join(' '));

describe('isFlagged fails open, and says so in the log (brief 12 A1)', () => {
  it('a non-2xx answer: not flagged, one "[story-gate] moderation-unavailable" line with no text or key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 503 })));
    expect(await isFlagged('Sarah Tan laughed at me.')).toBe(false);
    expect(logs()).toEqual(['[story-gate] moderation-unavailable']);
    expect(logs().join()).not.toMatch(/Sarah|test-key/);
  });

  it('a network error: not flagged, the same log line', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    expect(await isFlagged('I went to class.')).toBe(false);
    expect(logs()).toEqual(['[story-gate] moderation-unavailable']);
  });

  it('a visitor who left (aborted signal) is not an outage: no log line', async () => {
    const gone = new AbortController();
    gone.abort();
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new DOMException('aborted', 'AbortError'))));
    expect(await isFlagged('I went to class.', { signal: gone.signal })).toBe(false);
    expect(logs()).toEqual([]);
  });

  it('a real answer is used and logs nothing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ results: [{ flagged: true }] })));
    expect(await isFlagged('x')).toBe(true);
    expect(logs()).toEqual([]);
  });

  it('inactive (no key): no call, no log', async () => {
    vi.stubEnv('LLM_API_KEY', '');
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect(await isFlagged('x')).toBe(false);
    expect(f).not.toHaveBeenCalled();
    expect(logs()).toEqual([]);
  });

  it('with ignore, story violence alone does not count; any other category still does', async () => {
    const answer = (categories: Record<string, boolean>) =>
      vi.stubGlobal('fetch', vi.fn(async () => Response.json({ results: [{ flagged: true, categories }] })));
    const ignore = ['violence', 'violence/graphic'];
    answer({ violence: true, 'violence/graphic': true, harassment: false });
    expect(await isFlagged('x', { ignore })).toBe(false);
    expect(await isFlagged('x')).toBe(true); // the entry check ignores nothing
    answer({ violence: true, harassment: true });
    expect(await isFlagged('x', { ignore })).toBe(true);
    answer({ hate: true });
    expect(await isFlagged('x', { ignore })).toBe(true);
  });
});

