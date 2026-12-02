/**
 * Effect rules — the ONE place that decides how a map effect looks at a given
 * intensity. The map, the effect primitives and any legend read `effectState`;
 * the rules are never copied into a component. Floors gate an effect so it is
 * invisible below the intensity the product/design steering assigns it.
 *
 * `strength` is 0..1 and scales opacity / size / flicker rate. `label` is the
 * text alternative every effect renders (never convey state by colour alone).
 */

import type { Intensity, MapEffectKind } from './timeline';

export interface EffectState {
  /** False below the effect's intensity floor — the component renders nothing. */
  visible: boolean;
  /** 0..1 — opacity / size / flicker-rate multiplier. 0 when not visible. */
  strength: number;
  /** Text alternative for screen readers / reduced-colour (always present). */
  label: string;
}

/** Lowest intensity at which each effect becomes visible (design steering). */
const FLOOR: Record<MapEffectKind, Intensity> = {
  flicker: 1,
  storm: 1, // weather over a room; neutral, so it can appear from level 1
  bloodstain: 2,
  lockedDoorCracks: 3,
  kaputEyes: 4,
};

const LABEL: Record<MapEffectKind, (strength: number) => string> = {
  flicker: (s) => (s >= 0.7 ? 'a light flickering violently' : 'a light stuttering'),
  bloodstain: (s) =>
    s >= 0.7 ? 'blood pooling and spreading' : s >= 0.4 ? 'a dark stain spreading' : 'a creeping grime stain',
  lockedDoorCracks: (s) =>
    s >= 0.7 ? 'the locked door cracked open, something leaking out' : 'a hairline crack in the locked door',
  kaputEyes: (s) => (s >= 0.7 ? 'eyes X-ed out, drained' : 'eyes gone wrong'),
  storm: (s) =>
    s >= 0.7 ? 'a storm breaking over the room, rain and lightning' : 'rain streaking down over the room',
};

/**
 * Describe how `effect` should render at `intensity`. Below the effect's floor
 * it is not visible; at and above it, strength ramps from the floor (0.35) to
 * full (1.0) at intensity 5.
 */
export function effectState(effect: MapEffectKind, intensity: Intensity): EffectState {
  const floor = FLOOR[effect];
  if (intensity < floor) {
    return { visible: false, strength: 0, label: '' };
  }
  // Ramp across the levels from the floor to 5: floor -> 0.35, 5 -> 1.
  const span = 5 - floor;
  const t = span === 0 ? 1 : (intensity - floor) / span;
  const strength = Math.round((0.35 + 0.65 * t) * 100) / 100;
  return { visible: true, strength, label: LABEL[effect](strength) };
}
