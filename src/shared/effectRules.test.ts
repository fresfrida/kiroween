import { describe, expect, it } from 'vitest';
import { effectState } from './effectRules';

describe('effectRules', () => {
  it('gates each effect below its intensity floor', () => {
    expect(effectState('flicker', 1).visible).toBe(true); // floor 1
    expect(effectState('bloodstain', 1).visible).toBe(false); // floor 2
    expect(effectState('bloodstain', 2).visible).toBe(true);
    expect(effectState('lockedDoorCracks', 2).visible).toBe(false); // floor 3
    expect(effectState('lockedDoorCracks', 3).visible).toBe(true);
    expect(effectState('kaputEyes', 3).visible).toBe(false); // floor 4
    expect(effectState('kaputEyes', 4).visible).toBe(true);
  });

  it('scales strength from the floor up to full at intensity 5', () => {
    expect(effectState('kaputEyes', 4).strength).toBeCloseTo(0.35, 2);
    expect(effectState('kaputEyes', 5).strength).toBeCloseTo(1, 2);
    // bloodstain spans floor 2..5, so 5 is full and 2 is the base.
    expect(effectState('bloodstain', 2).strength).toBeCloseTo(0.35, 2);
    expect(effectState('bloodstain', 5).strength).toBeCloseTo(1, 2);
    expect(effectState('bloodstain', 3).strength).toBeGreaterThan(effectState('bloodstain', 2).strength);
  });

  it('gives a non-empty text alternative when visible and empty when not', () => {
    expect(effectState('flicker', 1).label.length).toBeGreaterThan(0);
    expect(effectState('kaputEyes', 1).label).toBe('');
  });
});
