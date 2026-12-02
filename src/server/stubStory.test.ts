import { describe, expect, it } from 'vitest';
import { parseTimeline, type Intensity } from '../shared/timeline';
import { stubStory } from './stubStory';
import { checkSafety } from './safety';

const INTENSITIES: Intensity[] = [1, 2, 3, 4, 5];

describe('stubStory (deterministic, richer mini-chapter)', () => {
  it('is deterministic: same inputs give the same output', () => {
    const a = stubStory('Dear diary, I went to class.', 3);
    const b = stubStory('Dear diary, I went to class.', 3);
    expect(a).toEqual(b);
  });

  it('reads like a mini-chapter: 4+ beats with an arc and a surprise ending', () => {
    const story = stubStory('Dear diary, the bell rang twice today.', 3);
    expect(story.beats.length).toBeGreaterThanOrEqual(4);
    // The final beat carries the gut-punch surprise line.
    expect(story.beats[story.beats.length - 1].surpriseLine).toBeTruthy();
  });

  it('gives each beat a paragraph: several multi-sentence diary lines', () => {
    const story = stubStory('Dear diary, the bell rang twice today.', 3);
    for (const beat of story.beats) {
      // A paragraph, not a single clipped line.
      expect(beat.diaryLines.length).toBeGreaterThanOrEqual(2);
      // At least one line is a full, multi-sentence or substantial sentence.
      const hasSubstance = beat.diaryLines.some((l) => l.trim().length > 40);
      expect(hasSubstance).toBe(true);
    }
  });

  it('visibly begins from the visitor entry', () => {
    const story = stubStory('Dear diary, the frogs were loud in the pond today.', 2);
    expect(story.beats[0].diaryLines.join(' ')).toContain('frogs were loud in the pond today');
  });

  it('stays schema-valid and safe at every intensity', () => {
    for (const intensity of INTENSITIES) {
      const story = stubStory('Dear diary, I go to class.', intensity);
      // Round-trips through the real schema (shape, cast ids, effect kinds).
      expect(() => parseTimeline(story)).not.toThrow();
      // Passes the code-enforced safety + intensity floor (no gore below 4).
      expect(checkSafety(story, intensity).ok).toBe(true);
    }
  });
});
