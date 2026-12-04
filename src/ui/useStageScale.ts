/**
 * The desktop is ONE fixed stage (briefs 01i, 01j), like a game scene: a
 * designed 1440 x 810 (16:9) canvas laid out in fixed design px, scaled AS A
 * WHOLE to fit the window, so every card keeps the same place and size relative
 * to the book on every landscape window, large or small. This module is the ONE
 * place that knows the design size, the stage's design text sizes and computes
 * the scale.
 *
 * Every landscape window gets the stage (01j: a window of ANY landscape size
 * shows the same scene, only smaller or larger). Only portrait screens (phones,
 * tablets held upright) use the one-column flow.
 */

import { createContext, useEffect, useState } from 'react';

/** The design canvas, in design px. */
export const STAGE = { width: 1440, height: 810 } as const;

/**
 * The stage's design text sizes, in design px (AppShell hands them to the
 * stage's CSS). Chosen so a 1000 x 540 window (scale 0.667) still reads: the
 * diary at >= 16 screen px and every card label/button at >= 12 screen px.
 */
export const DIARY_DESIGN_PX = 24.5;
export const UI_TEXT_MIN_DESIGN_PX = 18;

export interface StageFit {
  /** Use the fixed stage (false -> the one-column flow layout). */
  on: boolean;
  /** min(window w / 1440, window h / 810): the stage's CSS scale. */
  scale: number;
}

export function stageFit(width: number, height: number): StageFit {
  const scale = Math.min(width / STAGE.width, height / STAGE.height);
  // Landscape -> the stage, at any size. Portrait keeps the flow layout: a
  // 16:9 stage would leave most of an upright screen empty.
  return { on: width > height, scale };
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

/**
 * Whether the app is laid out on the stage (true) or the one-column flow
 * (false). AppShell provides it from its ONE useStageScale() call, so a region
 * that renders differently on the stage (the Story Bank card) reads the same
 * decision without a second resize listener.
 */
export const StageLayoutContext = createContext(false);

/**
 * WRITE ON THE PAGE (brief 02d): on the stage in write mode the entry text box
 * sits on the diary's LEFT page. AppShell owns the slot: ReadingView renders
 * the slot element on the left leaf (setEl), and JournalForm portals its ONE
 * textarea into it, so there is still one entry state and one #entry.
 * `active` is false in the flow and in play mode (the text box stays in the
 * write card).
 */
export interface EntrySlot {
  active: boolean;
  el: HTMLElement | null;
  setEl(el: HTMLElement | null): void;
}
export const EntrySlotContext = createContext<EntrySlot>({ active: false, el: null, setEl: () => {} });
