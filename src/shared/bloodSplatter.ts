/**
 * Blood splatter on the diary pages — the ONE rule for where blood lands.
 *
 * Pure and deterministic: `splatterPlan` turns (intensity, beats revealed, seed)
 * into the drops to draw on each page. It owns NO ladder of its own: whether
 * there is any blood, and how strong it is, comes from the shared map rule
 * `effectState('bloodstain', intensity)` (floor 2, strength 0.35 -> 1 at 5), so
 * the pages and the map never disagree about how bloody a level is.
 *
 *  - Below level 2: nothing.
 *  - Levels 2-3 (strength < STRONG): a few small, faint drops, ONLY in the page
 *    margins (never in the text column).
 *  - Levels 4-5: larger drops, sprays and drips, biased to margins and corners;
 *    anything that touches the text column is kept faint enough that the ink
 *    stays readable (IN_TEXT_MAX_OPACITY).
 *  - Blood ACCUMULATES: each revealed beat adds drops, up to a per-level cap.
 *    The drops for N beats are always the first drops of N+1 beats, so earlier
 *    blood never moves while a story plays.
 *  - Same seed (the story title) => same splatter, so a replayed story bleeds
 *    the same way.
 *
 * SCARS (brief 02e item 3): `scarPlan` is the second rule here. Every SAVED
 * story leaves a few permanent drops in the page margins, seeded by its id, so
 * the book ages with use and the drops never move between visits.
 *
 * Coordinates are % of the PAGE AREA (the picture's gold page frame), x across
 * and y down, 0..100. Radii are % of the page width.
 */

import { effectState } from './effectRules';
import type { Intensity } from './timeline';

export type DropKind = 'drop' | 'spray' | 'drip';
/** 'dried': an old scar, browner and fainter than fresh --blood. */
export type DropTone = 'blood' | 'bright' | 'dried';

export interface Satellite {
  /** Offset from the drop centre, both axes in % of the page WIDTH. */
  dx: number;
  dy: number;
  /** Radius, % of page width. */
  r: number;
}

export interface Drop {
  /** Centre, % of the page area (0..100). */
  x: number;
  y: number;
  /** Main blob radius, % of page width. */
  r: number;
  kind: DropKind;
  /** 0..1. */
  opacity: number;
  /** --blood or --blood-bright. */
  tone: DropTone;
  /** Small flung droplets around the main blob. */
  satellites: Satellite[];
  /** For 'drip': how far it runs down, % of page height (0 otherwise). */
  dripLength: number;
  /** A stable identity (scars: `<story id>:<n>`), so a drop keeps its node. */
  key?: string;
}

export interface SplatterPlan {
  left: Drop[];
  right: Drop[];
}

export interface SplatterInput {
  intensity: Intensity;
  /** How many beats of the story have started to show (0 = none yet). */
  beatsRevealed: number;
  /** Deterministic seed — the timeline title. */
  seed: string;
}

/**
 * The text column inside a page area, in % of that area. It mirrors the CSS
 * text inset (`--page-inset-x` 3% / `--page-inset-y` 8% of the picture) divided
 * by the page frame's size in the picture (35.5% x 92.8%): 3/35.5 ~ 8.5%,
 * 8/92.8 ~ 8.6%. Outside it is the page margin, inside the gold frame.
 */
export const TEXT_BOX = { x0: 8.5, x1: 91.5, y0: 8.6, y1: 91.4 } as const;

/** Strength at which splatter turns heavy (sprays, drips, drops in the text). */
const STRONG = 0.7;
/** The faintest a drop may be where it crosses the text column (ink stays AA). */
export const IN_TEXT_MAX_OPACITY = 0.4;

/** Drops per revealed beat, per page, and the per-page cap — both from strength. */
function dropsPerBeat(strength: number): number {
  return Math.round(1 + 2 * strength);
}
export function dropCap(strength: number): number {
  return Math.round(3 + 9 * strength);
}

export function splatterPlan({ intensity, beatsRevealed, seed }: SplatterInput): SplatterPlan {
  const state = effectState('bloodstain', intensity);
  if (!state.visible || beatsRevealed <= 0) return { left: [], right: [] };
  const count = Math.min(dropCap(state.strength), dropsPerBeat(state.strength) * beatsRevealed);
  return {
    left: pageDrops(`${seed}|left`, state.strength, count),
    right: pageDrops(`${seed}|right`, state.strength, count),
  };
}

/** One saved story, as the scars need it. */
export interface ScarStory {
  id: string;
  intensity: Intensity;
}

/** Extra clearance (% of page width) for a scar's ragged edge. */
const SCAR_EDGE = 0.8;

/** The most scar drops one page carries; past it the oldest drops go first. */
export const SCAR_CAP = 30;

/**
 * The permanent drops the saved stories leave on the book. `stories` is newest
 * first (as historyRepo.list() returns them). Each story leaves as many drops
 * as its intensity (1 at level 1 .. 5 at level 5), alternating between the two
 * pages from a seeded first page; where they land is seeded by the story id
 * alone, so a drop never moves when other stories come or go. Every scar sits
 * wholly in the page margin (never in the text column). The newest story's
 * drops are fresh --blood; older ones are dried, browner and fainter with age.
 * Each page keeps its newest SCAR_CAP drops.
 */
export function scarPlan(stories: readonly ScarStory[]): SplatterPlan {
  const left: Drop[] = [];
  const right: Drop[] = [];
  stories.forEach((story, age) => {
    const rand = mulberry32(hash(`scar|${story.id}`));
    let onLeft = rand() < 0.5;
    for (let n = 0; n < story.intensity; n++) {
      (onLeft ? left : right).push(scarDrop(rand, age, `${story.id}:${n}`));
      onLeft = !onLeft;
    }
  });
  return { left: left.slice(0, SCAR_CAP), right: right.slice(0, SCAR_CAP) };
}

/** Fresh for the newest story; then dries, fading a little with every story after it. */
export function scarLook(age: number): { tone: DropTone; opacity: number } {
  if (age === 0) return { tone: 'blood', opacity: 0.8 };
  return { tone: 'dried', opacity: round(Math.max(0.3, 0.62 - 0.03 * (age - 1))) };
}

function scarDrop(rand: () => number, age: number, key: string): Drop {
  const r = round(0.9 + 0.9 * rand());
  // The light rule: the whole drop inside the margin band, with room for the
  // ragged edge (BloodSplatter's displacement filter) so none of it reaches
  // the text column.
  const { x, y } = marginPoint(rand, r + SCAR_EDGE, false);
  return { x: round(x), y: round(y), r, kind: 'drop', satellites: [], dripLength: 0, key, ...scarLook(age) };
}

/** The first `count` drops of one page's deterministic sequence. */
function pageDrops(seed: string, strength: number, count: number): Drop[] {
  const rand = mulberry32(hash(seed));
  const drops: Drop[] = [];
  for (let i = 0; i < count; i++) drops.push(makeDrop(rand, strength));
  return drops;
}

function makeDrop(rand: () => number, strength: number): Drop {
  const heavy = strength >= STRONG;
  const kind: DropKind = !heavy ? 'drop' : pick(rand, [
    ['drop', 0.5],
    ['spray', 0.3],
    ['drip', 0.2],
  ]);
  // Size grows with strength: ~1.5% of the page width at level 2, ~4.7% at 5.
  const base = 1.2 + 3.5 * strength;
  const r = round(base * (0.7 + 0.6 * rand()) * (kind === 'spray' ? 0.6 : 1));
  const dripLength = kind === 'drip' ? round(6 + 14 * strength * (0.6 + 0.4 * rand())) : 0;

  // Where: light levels stay in the margins; heavy levels mostly hug the
  // margins and corners, sometimes land anywhere.
  const anywhere = heavy && rand() < 0.3;
  const { x, y } = anywhere ? { x: 6 + 88 * rand(), y: 6 + 88 * rand() } : marginPoint(rand, r, heavy);

  const satellites: Satellite[] = [];
  // Light levels: a clean drop with no flung droplets (nothing reaches the text).
  const nSat = !heavy ? 0 : kind === 'spray' ? 6 + Math.floor(rand() * 5) : Math.floor(rand() * 4);
  const spread = kind === 'spray' ? r * 4 : r * 2;
  for (let s = 0; s < nSat; s++) {
    const a = rand() * Math.PI * 2;
    const d = r + spread * rand();
    satellites.push({
      dx: round(Math.cos(a) * d),
      dy: round(Math.sin(a) * d),
      r: round(Math.max(0.25, r * (0.12 + 0.25 * rand()))),
    });
  }

  let opacity = round(0.35 + 0.55 * strength * (0.75 + 0.25 * rand()));
  const reach = r + spread;
  if (touchesText(x, y, reach, dripLength)) opacity = Math.min(opacity, IN_TEXT_MAX_OPACITY);
  const tone: DropTone = heavy && rand() < 0.45 ? 'bright' : 'blood';

  return { x: round(x), y: round(y), r, kind, opacity, tone, satellites, dripLength };
}

/**
 * A point in the page margin band (outside TEXT_BOX, inside the page). At light
 * levels the whole drop (radius `r`) stays inside the band; heavy levels may
 * spill over it and favour the corners.
 */
function marginPoint(rand: () => number, r: number, heavy: boolean): { x: number; y: number } {
  if (heavy && rand() < 0.5) {
    // A corner: within ~16% of a page corner.
    const x = rand() < 0.5 ? between(rand, 2, 18) : between(rand, 82, 98);
    const y = rand() < 0.5 ? between(rand, 2, 18) : between(rand, 82, 98);
    return { x, y };
  }
  const pad = heavy ? 0 : r;
  // Each band as [lo, hi] for the centre, so the drop keeps `pad` clear of both
  // the page edge and the text column.
  const along = between(rand, 2 + pad, 98 - pad);
  switch (Math.floor(rand() * 4)) {
    case 0:
      return { x: between(rand, pad, TEXT_BOX.x0 - pad), y: along };
    case 1:
      return { x: between(rand, TEXT_BOX.x1 + pad, 100 - pad), y: along };
    case 2:
      return { x: along, y: between(rand, pad, TEXT_BOX.y0 - pad) };
    default:
      return { x: along, y: between(rand, TEXT_BOX.y1 + pad, 100 - pad) };
  }
}

/** A value in [lo, hi]; the midpoint if the range is empty (tiny margins). */
function between(rand: () => number, lo: number, hi: number): number {
  const v = rand();
  return hi > lo ? lo + (hi - lo) * v : (lo + hi) / 2;
}

/** Does a drop (its reach, plus a drip running down) overlap the text column? */
export function touchesText(x: number, y: number, reach: number, dripLength = 0): boolean {
  return (
    x + reach > TEXT_BOX.x0 &&
    x - reach < TEXT_BOX.x1 &&
    y + reach + dripLength > TEXT_BOX.y0 &&
    y - reach < TEXT_BOX.y1
  );
}

function pick<T>(rand: () => number, options: [T, number][]): T {
  let roll = rand();
  for (const [value, weight] of options) {
    if (roll < weight) return value;
    roll -= weight;
  }
  return options[options.length - 1][0];
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** FNV-1a string hash -> 32-bit seed. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Small, fast, deterministic PRNG (0 <= n < 1). */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
