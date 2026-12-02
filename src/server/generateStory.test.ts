import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHARACTER_IDS } from '../shared/cast';
import type { Timeline } from '../shared/timeline';

// We mock the llmClient so no network and no key are involved; every test
// drives the raw model text and asserts what the seam does with it.
vi.mock('./llmClient', () => ({
  callLlm: vi.fn(),
  usingStub: vi.fn(() => true),
}));

import { callLlm } from './llmClient';
import { generateStory, isStoryError } from './generateStory';
import { stubStory } from './stubStory';

const mockedCallLlm = vi.mocked(callLlm);

const knownId = CHARACTER_IDS[0];

/** A schema-valid, safety-passing timeline for intensity 1 (flicker only). */
function validTimeline(): Timeline {
  return {
    title: 'A quiet, wrong morning',
    beats: [
      {
        id: 'beat-1',
        diaryLines: ['Dear diary, I went to class.', 'The lights would not hold steady.'],
        surpriseLine: 'Then a line appeared I do not remember writing.',
        thoughts: [{ characterId: knownId, thought: 'Stay a while longer, little one.' }],
        mapEffects: [{ characterId: knownId, effect: 'flicker' }],
      },
    ],
    affectedCharacterIds: [knownId],
  };
}

beforeEach(() => {
  mockedCallLlm.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('generateStory', () => {
  it('rejects a malformed request with the in-theme error (no LLM call)', async () => {
    const r = await generateStory({ entry: '', intensity: 9 });
    expect(isStoryError(r)).toBe(true);
    expect(mockedCallLlm).not.toHaveBeenCalled();
  });

  it('rejects an oversized entry before any LLM call', async () => {
    const r = await generateStory({ entry: 'x'.repeat(5000), intensity: 1 });
    expect(isStoryError(r)).toBe(true);
    expect(mockedCallLlm).not.toHaveBeenCalled();
  });

  it('returns valid model output as a parsed Timeline', async () => {
    mockedCallLlm.mockResolvedValueOnce(JSON.stringify(validTimeline()));
    const r = await generateStory({ entry: 'I went to class.', intensity: 1 });
    expect(isStoryError(r)).toBe(false);
    if (!isStoryError(r)) expect(r.title).toBe('A quiet, wrong morning');
    expect(mockedCallLlm).toHaveBeenCalledTimes(1);
  });

  it('retries exactly once on malformed JSON, then returns valid output', async () => {
    mockedCallLlm
      .mockResolvedValueOnce('this is not json')
      .mockResolvedValueOnce(JSON.stringify(validTimeline()));
    const r = await generateStory({ entry: 'I went to class.', intensity: 1 });
    expect(isStoryError(r)).toBe(false);
    expect(mockedCallLlm).toHaveBeenCalledTimes(2);
  });

  it('retries once then returns the in-theme error when both outputs are broken', async () => {
    mockedCallLlm.mockResolvedValue('{ not valid');
    const r = await generateStory({ entry: 'I went to class.', intensity: 1 });
    expect(isStoryError(r)).toBe(true);
    expect(mockedCallLlm).toHaveBeenCalledTimes(2);
  });

  it('treats an unknown cast id as invalid output (schema cross-check)', async () => {
    const bad = validTimeline();
    (bad.beats[0].thoughts as { characterId: string; thought: string }[]) = [
      { characterId: 'ghost-not-in-cast', thought: 'boo' },
    ];
    mockedCallLlm.mockResolvedValue(JSON.stringify(bad));
    const r = await generateStory({ entry: 'I went to class.', intensity: 1 });
    expect(isStoryError(r)).toBe(true);
    expect(mockedCallLlm).toHaveBeenCalledTimes(2); // tried, retried, then gave up
  });

  it('refuses gore below intensity 4 (safety enforced in code, not prompt)', async () => {
    const gory = validTimeline();
    gory.beats[0].diaryLines = ['Blood pooled across the clean plastic floor.'];
    mockedCallLlm.mockResolvedValue(JSON.stringify(gory));
    const r = await generateStory({ entry: 'I went to class.', intensity: 2 });
    expect(isStoryError(r)).toBe(true);
  });

  it('refuses banned self-harm content at any intensity', async () => {
    const unsafe = validTimeline();
    unsafe.beats[0].thoughts = [{ characterId: knownId, thought: 'a thought about self-harm' }];
    mockedCallLlm.mockResolvedValue(JSON.stringify(unsafe));
    const r = await generateStory({ entry: 'I went to class.', intensity: 5 });
    expect(isStoryError(r)).toBe(true);
  });

  it('never leaks the raw error reason to the client payload', async () => {
    mockedCallLlm.mockResolvedValue('nope');
    const r = await generateStory({ entry: 'I went to class.', intensity: 1 });
    expect(isStoryError(r)).toBe(true);
    if (isStoryError(r)) {
      expect(r.message).not.toMatch(/safety|schema|json|stack|reason/i);
    }
  });

  it('stub output is itself schema-valid and safe (stub-first path)', async () => {
    // The real seam uses the stub when no key; here assert the stub directly so
    // the key-less path is proven to pass the same gate the handler applies.
    mockedCallLlm.mockImplementationOnce(async (_m, entry, intensity) =>
      JSON.stringify(stubStory(entry, intensity)),
    );
    const r = await generateStory({ entry: 'Dear diary, I go to class.', intensity: 3 });
    expect(isStoryError(r)).toBe(false);
  });
});
