import { describe, expect, it } from 'vitest';
import { effectState } from './effectRules';
import { dropCap, splatterPlan, TEXT_BOX, touchesText, IN_TEXT_MAX_OPACITY, type Drop } from './bloodSplatter';
import type { Intensity } from './timeline';

const LEVELS: Intensity[] = [1, 2, 3, 4, 5];
const SEED = 'The office that holds the line';
const MANY = 50; // enough beats to reach every level's cap

function all(intensity: Intensity, beatsRevealed = MANY, seed = SEED): Drop[] {
  const plan = splatterPlan({ intensity, beatsRevealed, seed });
  return [...plan.left, ...plan.right];
}
const meanRadius = (ds: Drop[]) => ds.reduce((s, d) => s + d.r, 0) / ds.length;

describe('splatterPlan — one rule, gated by effectState("bloodstain")', () => {
  it('draws nothing below level 2 (the bloodstain floor) or before any beat shows', () => {
    expect(effectState('bloodstain', 1).visible).toBe(false);
    expect(all(1)).toHaveLength(0);
    for (const level of [2, 3, 4, 5] as Intensity[]) {
      expect(all(level, 0)).toHaveLength(0);
    }
  });

  it('count and size rise from level 2 to level 5', () => {
    const counts = [2, 3, 4, 5].map((l) => all(l as Intensity).length);
    // Size = the mean main-blob radius of plain drops, pooled over several
    // stories so one seed's jitter cannot decide it.
    const seeds = [SEED, 'a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const sizes = [2, 3, 4, 5].map((l) =>
      meanRadius(seeds.flatMap((s) => all(l as Intensity, MANY, s)).filter((d) => d.kind === 'drop')),
    );
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]).toBeGreaterThan(counts[i - 1]);
      expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    }
    // The per-page cap comes from the shared strength, not a second ladder.
    expect(splatterPlan({ intensity: 5, beatsRevealed: MANY, seed: SEED }).right).toHaveLength(
      dropCap(effectState('bloodstain', 5).strength),
    );
  });

  it('accumulates per revealed beat, capped, and never moves earlier blood', () => {
    let prev: Drop[] = [];
    for (let beats = 1; beats <= 10; beats++) {
      const now = splatterPlan({ intensity: 5, beatsRevealed: beats, seed: SEED }).right;
      expect(now.length).toBeGreaterThanOrEqual(prev.length);
      expect(now.slice(0, prev.length)).toEqual(prev);
      prev = now;
    }
    expect(prev.length).toBe(dropCap(effectState('bloodstain', 5).strength));
  });

  it('is deterministic per seed (a replayed story splatters the same way)', () => {
    expect(splatterPlan({ intensity: 4, beatsRevealed: 3, seed: SEED })).toEqual(
      splatterPlan({ intensity: 4, beatsRevealed: 3, seed: SEED }),
    );
    expect(splatterPlan({ intensity: 4, beatsRevealed: 3, seed: 'another story' })).not.toEqual(
      splatterPlan({ intensity: 4, beatsRevealed: 3, seed: SEED }),
    );
  });

  it('keeps every drop inside the page at every level', () => {
    for (const level of LEVELS) {
      for (const seed of [SEED, 'a', 'b', 'c', 'Dear diary']) {
        for (const d of all(level, MANY, seed)) {
          expect(d.x).toBeGreaterThanOrEqual(0);
          expect(d.x).toBeLessThanOrEqual(100);
          expect(d.y).toBeGreaterThanOrEqual(0);
          expect(d.y).toBeLessThanOrEqual(100);
          expect(d.opacity).toBeGreaterThan(0);
          expect(d.opacity).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('at levels 2-3: only small plain drops, entirely outside the text column', () => {
    for (const level of [2, 3] as Intensity[]) {
      for (const seed of [SEED, 'a', 'b', 'c', 'Dear diary', 'x', 'y', 'z']) {
        for (const d of all(level, MANY, seed)) {
          expect(d.kind).toBe('drop');
          expect(d.satellites).toHaveLength(0);
          expect(d.dripLength).toBe(0);
          expect(touchesText(d.x, d.y, d.r)).toBe(false);
        }
      }
    }
  });

  it('at levels 4-5: sprays and drips appear, and anything over the text stays faint', () => {
    const heavy = [...all(4, MANY, 'a'), ...all(5, MANY, 'b'), ...all(5, MANY, SEED), ...all(5, MANY, 'c')];
    const kinds = new Set(heavy.map((d) => d.kind));
    expect(kinds.has('spray') || kinds.has('drip')).toBe(true);
    for (const d of heavy) {
      const reach = d.r + Math.max(0, ...d.satellites.map((s) => Math.hypot(s.dx, s.dy) + s.r));
      if (touchesText(d.x, d.y, reach, d.dripLength)) {
        expect(d.opacity).toBeLessThanOrEqual(IN_TEXT_MAX_OPACITY);
      }
    }
    // The text column constant describes a real inner box.
    expect(TEXT_BOX.x0).toBeLessThan(TEXT_BOX.x1);
    expect(TEXT_BOX.y0).toBeLessThan(TEXT_BOX.y1);
  });
});
