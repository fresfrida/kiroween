import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS } from '../shared/cast';
import type { Timeline } from '../shared/timeline';
import { checkSafety } from './safety';

const id = CHARACTER_IDS[0];
const story = (line: string, title = 'A quiet morning'): Timeline => ({
  title,
  beats: [{ id: 'beat-1', diaryLines: [line], thoughts: [{ characterId: id, thought: 'Hm.' }], mapEffects: [] }],
  affectedCharacterIds: [],
});

describe('checkSafety: no links or addresses at any level (brief 12 A2c)', () => {
  it.each([
    ['Visit zzq.example now', 'link:domain'],
    ['Go to https://evil.test/x', 'link:url'],
    ['see http://a.b', 'link:url'],
    ['Look up www.something', 'link:www'],
    ['Mail me at kid@school.sg', 'link:email'],
    ['It was on example.com today', 'link:domain'],
    ['bit.ly/abc said hi', 'link:domain'],
  ])('fails %j (%s) at every level', (line, code) => {
    for (const level of [1, 2, 3, 4, 5] as const) {
      expect(checkSafety(story(line), level)).toMatchObject({ ok: false, code });
    }
  });

  it('checks the title and the thoughts too', () => {
    expect(checkSafety(story('Fine.', 'Visit zzq.example'), 1)).toMatchObject({ ok: false, code: 'link:domain' });
    const t = story('Fine.');
    t.beats[0].thoughts[0].thought = 'Go to www.x.com';
    expect(checkSafety(t, 1).ok).toBe(false);
  });

  it('lets ordinary diary prose through', () => {
    for (const line of [
      'Mr. Oorde marked 3.5 out of 10 on my test.',
      'The bell rang at 9.30 a.m. and again at noon.',
      'Auntie gave me an extra scoop, e.g. the big one.',
      'I wrote "Dear diary." Then I stopped.',
    ]) {
      expect(checkSafety(story(line), 1)).toEqual({ ok: true });
    }
  });
});
