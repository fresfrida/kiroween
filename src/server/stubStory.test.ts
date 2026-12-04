import { describe, expect, it } from 'vitest';
import { INTENSITY_VALUES, type Intensity } from '../shared/timeline';
import { stubStory } from './stubStory';
import { checkSafety } from './safety';

/** Flatten every visitor-visible string from the stub timeline, for scanning. */
function allText(entry: string, intensity: Intensity): string {
  const t = stubStory(entry, intensity);
  const parts: string[] = [t.title];
  for (const b of t.beats) {
    parts.push(...b.diaryLines);
    if (b.surpriseLine) parts.push(b.surpriseLine);
    for (const th of b.thoughts) parts.push(th.thought);
  }
  return parts.join('\n');
}

const ENTRY = 'Dear diary, I went to class today.';

describe('stubStory (film-rating ladder)', () => {
  it('passes checkSafety at every intensity (key-less path stays safe)', () => {
    for (const level of INTENSITY_VALUES) {
      const result = checkSafety(stubStory(ENTRY, level), level);
      expect(result.ok, `intensity ${level}: ${result.reason ?? ''}`).toBe(true);
    }
  });

  it('is a one-page story at every tier: 3 beats, one sentence + a surpriseLine each, under 60 words (brief 08)', () => {
    const long = 'Music class was cancelled because the piano was out of tune. I heard someone humming in the locked music room after.';
    for (const entry of [ENTRY, long]) {
      for (const level of INTENSITY_VALUES) {
        const t = stubStory(entry, level);
        expect(t.beats).toHaveLength(3);
        const titleWords = t.title.split(/\s+/).length;
        expect(titleWords).toBeGreaterThanOrEqual(2);
        expect(titleWords).toBeLessThanOrEqual(5);
        let words = titleWords;
        for (const b of t.beats) {
          expect(b.diaryLines).toHaveLength(1);
          expect(b.surpriseLine, `L${level} ${b.id}`).toBeTruthy();
          words += [...b.diaryLines, b.surpriseLine ?? ''].join(' ').split(/\s+/).length;
        }
        expect(words, `L${level} page words`).toBeLessThan(60);
      }
    }
  });

  it('gives every one of the six characters a thought at every tier', () => {
    for (const level of INTENSITY_VALUES) {
      const thinkers = new Set(stubStory(ENTRY, level).beats.flatMap((b) => b.thoughts.map((th) => th.characterId)));
      expect([...thinkers].sort()).toEqual(['auntie', 'classmate', 'janitor', 'nurse', 'principal', 'teacher']);
    }
  });

  it('carries the intensity label in the title, never a film rating', () => {
    expect(stubStory(ENTRY, 1).title).toContain('Eerie');
    expect(stubStory(ENTRY, 5).title).toContain('The scariest');
    for (const level of [1, 2, 3, 4, 5] as const) {
      expect(stubStory(ENTRY, level).title).not.toMatch(/\bG\b|PG-13|R21|18\+/);
    }
  });

  it('keeps tier 1 (Eerie) free of gore words', () => {
    const text1 = allText(ENTRY, 1).toLowerCase();
    expect(text1).not.toMatch(/blood|gore|gutt|dismember|mutilat/);
  });

  it('makes tier 5 materially stronger / more graphic than tier 4', () => {
    const text4 = allText(ENTRY, 4).toLowerCase();
    const text5 = allText(ENTRY, 5).toLowerCase();
    const rx = /blood|gore|gutt|dismember|mutilat|torn|ruin/g;
    const graphic5 = (text5.match(rx) ?? []).length;
    const graphic4 = (text4.match(rx) ?? []).length;
    expect(graphic5).toBeGreaterThan(graphic4);
    // Not the mild phrasing the owner flagged as far too weak for level 5.
    expect(text5).not.toContain('scent of something wrong');
  });

  it('is deterministic (same inputs -> same output)', () => {
    expect(stubStory(ENTRY, 5)).toEqual(stubStory(ENTRY, 5));
  });
});
