/**
 * The desktop is ONE fixed stage (brief 01i), like a game scene: a designed
 * 1440 x 810 (16:9) canvas laid out in fixed design px, scaled AS A WHOLE to
 * fit the window, so every card keeps the same place and size relative to the
 * book on every desktop. This module is the ONE place that knows the design
 * size and computes the scale.
 *
 * When the scaled stage would be too small to read (the diary text under about
 * 18 screen px), or the window is portrait, the app does not use the stage and
 * falls back to the normal one-column flow (phones, tablets portrait, small
 * windows).
 */

import { useEffect, useState } from 'react';

/** The design canvas, in design px. */
export const STAGE = { width: 1440, height: 810 } as const;

/**
 * Smallest usable scale: the stage's diary text is DIARY_DESIGN_PX design px;
 * below this scale it would drop under MIN_DIARY_SCREEN_PX on screen.
 */
export const DIARY_DESIGN_PX = 21.9; // measured on the stage (Chrome, 01i)
export const MIN_DIARY_SCREEN_PX = 18;
export const MIN_STAGE_SCALE = MIN_DIARY_SCREEN_PX / DIARY_DESIGN_PX;

export interface StageFit {
  /** Use the fixed stage (false -> the one-column flow layout). */
  on: boolean;
  /** min(window w / 1440, window h / 810): the stage's CSS scale. */
  scale: number;
}

export function stageFit(width: number, height: number): StageFit {
  const scale = Math.min(width / STAGE.width, height / STAGE.height);
  // Portrait windows (tablets held upright) keep the flow layout: a 16:9 stage
  // would leave most of the screen empty.
  return { on: scale >= MIN_STAGE_SCALE && width > height, scale };
}

const read = (): StageFit =>
  typeof window === 'undefined' ? { on: false, scale: 1 } : stageFit(window.innerWidth, window.innerHeight);

/** The current fit, updated on resize. Computed synchronously on first render. */
export function useStageScale(): StageFit {
  const [fit, setFit] = useState<StageFit>(read);
  useEffect(() => {
    const onResize = () => {
      const next = read();
      setFit((prev) => (prev.on === next.on && prev.scale === next.scale ? prev : next));
    };
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return fit;
}
