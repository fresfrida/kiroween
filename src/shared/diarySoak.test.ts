import { describe, expect, it } from 'vitest';
import { diarySoak } from './diarySoak';
import type { Intensity } from './timeline';

const LEVELS: Intensity[] = [1, 2, 3, 4, 5];

describe('diarySoak', () => {
  it('ramps strength strictly upward from level 1 to 5', () => {
    const strengths = LEVELS.map((lvl) => diarySoak(lvl).strength);
    for (let i = 1; i < strengths.length; i += 1) {
      expect(strengths[i]).toBeGreaterThan(strengths[i - 1]);
    }
  });

  it('has its tonal floor at level 1 (faint smudge, distinct from the map gore floor 2)', () => {
    // Unlike the map bloodstain (floor 2, base 0.35), the diary soak is visible
    // and gentle from level 1 — this is the deliberate tonal divergence.
    expect(diarySoak(1).strength).toBeGreaterThan(0);
    expect(diarySoak(1).strength).toBeCloseTo(0.12, 2);
    expect(diarySoak(5).strength).toBeCloseTo(1, 2);
  });

  it('returns a non-empty label and echoes the level for every intensity', () => {
    for (const lvl of LEVELS) {
      const soak = diarySoak(lvl);
      expect(soak.label.length).toBeGreaterThan(0);
      expect(soak.level).toBe(lvl);
    }
  });
});
