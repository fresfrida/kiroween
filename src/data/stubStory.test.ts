import { describe, expect, it } from 'vitest';
import { INTENSITY_VALUES, parseTimeline } from '../shared/timelineSchema';
import { makeStubTimeline } from './stubStory';

const LONG = 'Music class was cancelled because the piano was out of tune. I heard someone humming in the locked music room after.';

describe('client fallback stub (brief 08c: one page, like the server stub)', () => {
  it('is 3 beats, one sentence + a surpriseLine each, title 2-5 words, under 60 page words, at every tier', () => {
    for (const entry of ['I went to class.', LONG, '']) {
      for (const level of INTENSITY_VALUES) {
        const t = makeStubTimeline(entry, level);
        expect(t.beats).toHaveLength(3);
        const titleWords = t.title.split(/\s+/).length;
        expect(titleWords).toBeGreaterThanOrEqual(2);
        expect(titleWords).toBeLessThanOrEqual(5);
        let words = titleWords;
        for (const b of t.beats) {
          expect(b.diaryLines).toHaveLength(1);
          expect(b.surpriseLine, `L${level} ${b.id}`).toBeTruthy();
          words += `${b.diaryLines[0]} ${b.surpriseLine}`.split(/\s+/).length;
        }
        expect(words, `L${level} page words`).toBeLessThan(60);
      }
    }
  });

  it('gives every one of the six characters a thought, and stays schema-valid', () => {
    for (const level of INTENSITY_VALUES) {
      const t = makeStubTimeline('I went to class.', level);
      const thinkers = new Set(t.beats.flatMap((b) => b.thoughts.map((th) => th.characterId)));
      expect([...thinkers].sort()).toEqual(['auntie', 'classmate', 'janitor', 'nurse', 'principal', 'teacher']);
      expect(() => parseTimeline(t), `L${level}`).not.toThrow();
    }
  });
});
