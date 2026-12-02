/**
 * Diary blood-soak rule — the ONE place that decides how strongly the vintage
 * diary page is blood-soaked at a given intensity. The diary chrome (D2) and the
 * a11y text layer (D3) read `diarySoak`; the ladder is never copied into a
 * component, so the diary and the map never drift into two competing ladders.
 *
 * Why this exists next to `effectRules.effectState`: the map `bloodstain` effect
 * is GORE and is gated at intensity floor 2. The diary soak is TONAL atmosphere
 * (like `storm` / `flicker`, floor 1) — a page tint that reads as mood, not as a
 * described wound. So its floor is deliberately 1, DISTINCT from the map
 * bloodstain floor of 2. This divergence is intentional, not a bug: do not
 * "fix" it to 2. Gore semantics stay server-side (schema / prompt / safety own
 * what the words may contain); this value only drives paper decoration.
 *
 * To keep the diary and the map in agreement we reuse the SAME intensity ramp
 * as `effectState`: a linear interpolation from an effect's floor up to full
 * (1.0) at intensity 5. The diary uses its own floor (1) and its own gentle base
 * strength so level 1 is a faint smudge rather than the map's heavier 0.35 base,
 * but the ramp maths is the one shared shape, not a second invented ladder.
 */

import type { Intensity } from './timeline';

export interface DiarySoak {
  /** 0..1 — drives the `--soak` custom property (mask-size / opacity / blotches). */
  strength: number;
  /** Text alternative for the a11y layer (D3); never convey the level by colour alone. */
  label: string;
  /** The intensity this soak was computed for. */
  level: Intensity;
}

/** The diary soak floor — TONAL atmosphere, so level 1 (not the map gore floor 2). */
const DIARY_SOAK_FLOOR: Intensity = 1;
/** Base strength at the floor: a faint fingertip smudge, gentler than the map's 0.35. */
const DIARY_SOAK_BASE = 0.12;

const LABEL: Record<Intensity, string> = {
  1: 'lightly blood-soaked',
  2: 'faintly blood-stained',
  3: 'blood-stained',
  4: 'heavily blood-soaked',
  5: 'drenched in blood',
};

/**
 * How strongly the diary page is blood-soaked at `intensity`.
 *
 * Reuses the shared floor->full ramp shape from `effectRules`: strength
 * interpolates linearly from the diary floor (level 1, base 0.12) to full (1.0)
 * at level 5, so it rises monotonically 1->5 and agrees with the map's ramp
 * direction. Rounded to 2 dp to match `effectState`.
 */
export function diarySoak(intensity: Intensity): DiarySoak {
  const span = 5 - DIARY_SOAK_FLOOR;
  const t = span === 0 ? 1 : (intensity - DIARY_SOAK_FLOOR) / span;
  const strength = Math.round((DIARY_SOAK_BASE + (1 - DIARY_SOAK_BASE) * t) * 100) / 100;
  return { strength, label: LABEL[intensity], level: intensity };
}
