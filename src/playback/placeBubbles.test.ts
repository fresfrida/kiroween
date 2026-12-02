import { describe, expect, it } from 'vitest';
import { placeBubbles, type SlotPositions } from './placeBubbles';

// Two cast members far apart on the map so floats would not collide on a wide
// screen. teacher -> map.classroom, canteen -> map.canteen (from cast.ts).
const positions: SlotPositions = {
  'map.classroom': { fx: 0.1, fy: 0.3 },
  'map.canteen': { fx: 0.9, fy: 0.3 },
  'map.sickbay': { fx: 0.12, fy: 0.32 }, // near classroom -> would overlap
};

const thoughts = [
  { characterId: 'teacher', thought: 'a' },
  { characterId: 'auntie', thought: 'b' },
];

describe('placeBubbles', () => {
  it('stacks on a narrow viewport', () => {
    const r = placeBubbles(thoughts, positions, { width: 500, height: 900, orientation: 'portrait' });
    expect(r.mode).toBe('stack');
  });

  it('stacks on a short landscape viewport', () => {
    const r = placeBubbles(thoughts, positions, { width: 1000, height: 400, orientation: 'landscape' });
    expect(r.mode).toBe('stack');
  });

  it('floats non-colliding bubbles on a wide viewport', () => {
    const r = placeBubbles(thoughts, positions, { width: 1200, height: 800, orientation: 'landscape' });
    expect(r.mode).toBe('float');
    if (r.mode === 'float') expect(r.items).toHaveLength(2);
  });

  it('falls back to stack when two floats would overlap', () => {
    const overlapping = [
      { characterId: 'teacher', thought: 'a' },
      { characterId: 'nurse', thought: 'b' }, // map.sickbay, placed next to classroom
    ];
    const r = placeBubbles(overlapping, positions, { width: 1200, height: 800, orientation: 'landscape' });
    expect(r.mode).toBe('stack');
  });
});
