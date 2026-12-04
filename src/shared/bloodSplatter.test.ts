import { describe, expect, it } from 'vitest';
import { effectState } from './effectRules';
import { dropCap, scarPlan, SCAR_CAP, splatterPlan, TEXT_BOX, touchesText, IN_TEXT_MAX_OPACITY, type Drop, type ScarStory } from './bloodSplatter';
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

describe('scarPlan — saved stories leave permanent drops (brief 02e item 3)', () => {
  const story = (n: number, intensity: Intensity = 3): ScarStory => ({ id: `story-${n}`, intensity });
  /** Newest first, like historyRepo.list(). */
  const shelf = (count: number, intensity: Intensity = 3) => Array.from({ length: count }, (_, i) => story(count - i, intensity));
  const drops = (stories: ScarStory[]) => {
    const p = scarPlan(stories);
    return [...p.left, ...p.right];
  };
  const of = (stories: ScarStory[], id: string) => drops(stories).filter((d) => d.key?.startsWith(`${id}:`));

  it('no saved stories: clean pages', () => {
    expect(scarPlan([])).toEqual({ left: [], right: [] });
  });

  it('one drop per intensity level, split across both pages', () => {
    for (const lvl of LEVELS) {
      const p = scarPlan([story(1, lvl)]);
      expect(p.left.length + p.right.length).toBe(lvl);
      expect(Math.abs(p.left.length - p.right.length)).toBeLessThanOrEqual(1);
    }
  });

  it('deterministic per id: the same drops in the same places, whatever else is saved', () => {
    const place = (d: Drop) => [d.key, d.x, d.y, d.r];
    expect(of([story(7)], 'story-7').map(place)).toEqual(of([story(7)], 'story-7').map(place));
    // Newer and older stories around it do not move it.
    expect(of([story(9), story(8), story(7), story(6)], 'story-7').map(place)).toEqual(of([story(7)], 'story-7').map(place));
    // Different ids land differently.
    expect(of([story(1)], 'story-1').map((d) => [d.x, d.y])).not.toEqual(of([story(2)], 'story-2').map((d) => [d.x, d.y]));
  });

  it('the newest story is fresh blood; older ones dry, browner and fainter with age', () => {
    const stories = shelf(6);
    const newest = of(stories, stories[0].id);
    const older = of(stories, stories[1].id);
    const oldest = of(stories, stories[5].id);
    expect(newest.every((d) => d.tone === 'blood')).toBe(true);
    expect(older.every((d) => d.tone === 'dried')).toBe(true);
    expect(Math.max(...older.map((d) => d.opacity))).toBeLessThan(Math.min(...newest.map((d) => d.opacity)));
    expect(Math.max(...oldest.map((d) => d.opacity))).toBeLessThan(Math.min(...older.map((d) => d.opacity)));
  });

  it(`each page keeps at most ${SCAR_CAP}: past the cap the OLDEST drops go first`, () => {
    const stories = shelf(40, 5); // 200 drops
    const p = scarPlan(stories);
    expect(p.left.length).toBe(SCAR_CAP);
    expect(p.right.length).toBe(SCAR_CAP);
    const kept = new Set(drops(stories).map((d) => d.key?.split(':')[0]));
    expect(kept.has(stories[0].id)).toBe(true); // the newest stays
    expect(kept.has(stories[39].id)).toBe(false); // the oldest went
  });

  it('more saved stories, more blood: 0 < 1 < 5 < 15', () => {
    const n = (k: number) => drops(shelf(k)).length;
    expect(n(0)).toBe(0);
    expect(n(1)).toBeLessThan(n(5));
    expect(n(5)).toBeLessThan(n(15));
  });

  it('never inside the text column: every scar sits wholly in the page margin', () => {
    for (const lvl of LEVELS) {
      for (const d of drops(shelf(40, lvl))) {
        expect(touchesText(d.x, d.y, d.r + 0.8)).toBe(false); // with room for the ragged edge
        expect(d.x - d.r).toBeGreaterThanOrEqual(0);
        expect(d.x + d.r).toBeLessThanOrEqual(100);
        expect(d.satellites).toEqual([]);
        expect(d.kind).toBe('drop');
      }
    }
    expect(TEXT_BOX.x0).toBeGreaterThan(0);
  });
});
