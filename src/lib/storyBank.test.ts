import { describe, expect, it } from 'vitest';
import {
  cosineSimilarity,
  findClosest,
  keywordMatch,
  SIMILARITY_THRESHOLD,
  type BankEntry,
} from './storyBank';
import { EMBEDDING_MODEL, EMBEDDING_DIM } from '../shared/embedding';
import { stubEmbed } from './stubEmbed';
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

function row(opts: {
  id: string;
  entry: string;
  intensity: Intensity;
  model?: string;
}): BankEntry {
  return {
    id: opts.id,
    journal_entry: opts.entry,
    intensity: opts.intensity,
    embedding: stubEmbed(opts.entry),
    embedding_model: opts.model ?? EMBEDDING_MODEL,
    timeline: timeline(opts.id),
    source: 'seed',
  };
}

describe('cosineSimilarity', () => {
  it('is 1 for identical unit vectors and ~0 for orthogonal', () => {
    const a = stubEmbed('the quiet classmate passed me a note');
    expect(cosineSimilarity(a, a)).toBeCloseTo(1, 6);
    const e1 = new Array(EMBEDDING_DIM).fill(0);
    e1[0] = 1;
    const e2 = new Array(EMBEDDING_DIM).fill(0);
    e2[1] = 1;
    expect(cosineSimilarity(e1, e2)).toBe(0);
  });

  it('returns 0 for a length mismatch or a zero vector', () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2])).toBe(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });
});

describe('findClosest', () => {
  const bank: BankEntry[] = [
    row({ id: 'r1', entry: 'the teacher smiled at me the whole lesson', intensity: 2 }),
    row({ id: 'r2', entry: 'auntie gave me an extra scoop in the canteen', intensity: 2 }),
    row({ id: 'r3', entry: 'the locked room in the basement opened', intensity: 5 }),
  ];

  it('filters by intensity first, then picks the highest cosine', () => {
    const q = stubEmbed('the teacher kept smiling at me all lesson');
    const m = findClosest(q, 2, bank);
    expect(m?.matchedIntensity).toBe(2);
    expect(m?.timeline.title).toBe('r1');
    expect(m?.note).toBeUndefined(); // close enough, no note
  });

  it('falls back to the nearest intensity with a note when none at the requested level', () => {
    const q = stubEmbed('the locked basement room opened');
    const m = findClosest(q, 3, bank); // no intensity-3 row
    expect(m?.matchedIntensity).toBe(5);
    expect(m?.note).toMatch(/closest saved story at level 5/i);
  });

  it('marks a below-threshold match with the "not written for your entry" note', () => {
    const q = stubEmbed('zzz qqq unrelated gibberish tokens nothing matches');
    const m = findClosest(q, 2, bank);
    expect(m).toBeDefined();
    expect(m!.similarity).toBeLessThan(SIMILARITY_THRESHOLD);
    expect(m!.note).toMatch(/not written for your entry/i);
  });

  it('refuses to compare across embedding_model values (ineligible, not a bogus score)', () => {
    const otherModel: BankEntry[] = [
      row({ id: 'x1', entry: 'the teacher smiled at me the whole lesson', intensity: 2, model: 'some-other-model' }),
    ];
    const q = stubEmbed('the teacher smiled at me the whole lesson');
    expect(findClosest(q, 2, otherModel)).toBeUndefined();
  });
});

describe('keywordMatch', () => {
  const bank: BankEntry[] = [
    row({ id: 'r1', entry: 'the janitor was mopping near the locked room', intensity: 3 }),
    row({ id: 'r2', entry: 'i ate lunch in the canteen with auntie', intensity: 1 }),
  ];

  it('returns the overlapping story with an approximate-match note', () => {
    const m = keywordMatch('the janitor mopping the locked room again', 3, bank);
    expect(m?.timeline.title).toBe('r1');
    expect(m?.note).toMatch(/approximate match/i);
  });

  it('never returns undefined for a non-empty bank (falls to any intensity)', () => {
    const m = keywordMatch('completely unrelated text', 4, bank);
    expect(m).toBeDefined();
  });
});
