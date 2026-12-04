import { describe, it, expect } from 'vitest';
import { parseTimeline, type Timeline } from './timelineSchema';
import { CHARACTER_IDS } from './cast';

const knownId = CHARACTER_IDS[0];
const otherKnownId = CHARACTER_IDS[1];

/** A valid timeline that uses only frozen cast ids and allowed effect kinds. */
function validTimeline(): Timeline {
  return {
    title: 'The Day I Went to Class',
    beats: [
      {
        id: 'beat-1',
        diaryLines: ['Dear diary, I went to class.', 'The lights buzzed wrong.'],
        surpriseLine: 'Then the door I never saw before opened.',
        thoughts: [{ characterId: knownId, thought: 'Soon.' }],
        mapEffects: [{ characterId: knownId, effect: 'flicker' }],
      },
    ],
    affectedCharacterIds: [knownId],
  };
}

describe('parseTimeline', () => {
  it('parses a valid timeline', () => {
    const t = validTimeline();
    expect(parseTimeline(t)).toEqual(t);
  });

  it('accepts the storm map-effect kind (story-driven weather)', () => {
    const t = validTimeline();
    t.beats[0].mapEffects = [{ characterId: knownId, effect: 'storm' }];
    const parsed = parseTimeline(t);
    expect(parsed.beats[0].mapEffects[0].effect).toBe('storm');
  });

  it('accepts a beat with no surpriseLine', () => {
    const t = validTimeline();
    delete t.beats[0].surpriseLine;
    const parsed = parseTimeline(t);
    expect(parsed.beats[0].surpriseLine).toBeUndefined();
  });

  it('rejects an unknown characterId in thoughts', () => {
    const t = validTimeline();
    (t.beats[0].thoughts as { characterId: string; thought: string }[]) = [
      { characterId: 'ghost-not-in-cast', thought: 'boo' },
    ];
    expect(() => parseTimeline(t)).toThrow();
  });

  it('rejects an unknown characterId in mapEffects', () => {
    const t = validTimeline();
    (t.beats[0].mapEffects as { characterId: string; effect: string }[]) = [
      { characterId: 'ghost-not-in-cast', effect: 'bloodstain' },
    ];
    expect(() => parseTimeline(t)).toThrow();
  });

  it('rejects a mapEffect with a disallowed effect kind', () => {
    const t = validTimeline();
    (t.beats[0].mapEffects as { characterId: string; effect: string }[]) = [
      { characterId: otherKnownId, effect: 'explosion' },
    ];
    expect(() => parseTimeline(t)).toThrow();
  });

  it('rejects an unknown characterId in affectedCharacterIds', () => {
    const t = validTimeline();
    (t.affectedCharacterIds as string[]) = ['ghost-not-in-cast'];
    expect(() => parseTimeline(t)).toThrow();
  });
});

describe('timelineRequestSchema leadCharacterId (brief 02f item 7)', () => {
  it('accepts a cast id, and no lead at all', async () => {
    const { timelineRequestSchema } = await import('./timelineSchema');
    expect(timelineRequestSchema.safeParse({ entry: 'x', intensity: 2, leadCharacterId: 'classmate' }).success).toBe(true);
    const absent = timelineRequestSchema.safeParse({ entry: 'x', intensity: 2 });
    expect(absent.success).toBe(true);
    if (absent.success) expect('leadCharacterId' in absent.data).toBe(false);
  });

  it('rejects an id that is not in the cast, or not a string', async () => {
    const { timelineRequestSchema } = await import('./timelineSchema');
    for (const bad of ['ghost', '', 'Pim', 3, null]) {
      expect(timelineRequestSchema.safeParse({ entry: 'x', intensity: 2, leadCharacterId: bad }).success).toBe(false);
    }
  });
});

describe('beat ids (02f)', () => {
  it('repeated beat ids parse: the schema does not require unique ids', () => {
    const t = validTimeline();
    const twice = { ...t, beats: [t.beats[0], { ...t.beats[0] }] };
    expect(parseTimeline(twice).beats).toHaveLength(2);
  });
});
