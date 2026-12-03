import { describe, expect, it } from 'vitest';
import { DIARY_DESIGN_PX, STAGE, UI_TEXT_MIN_DESIGN_PX, stageFit } from './useStageScale';

describe('stageFit (the one place the stage scale is computed)', () => {
  it('is 1 at the design size, and the smaller of the two ratios otherwise', () => {
    expect(stageFit(STAGE.width, STAGE.height)).toEqual({ on: true, scale: 1 });
    expect(stageFit(1920, 1080).scale).toBeCloseTo(4 / 3, 5);
    expect(stageFit(1280, 800).scale).toBeCloseTo(1280 / 1440, 5); // width-bound
    expect(stageFit(1440, 900).scale).toBe(1);
    expect(stageFit(2560, 1080).scale).toBeCloseTo(1080 / 810, 5); // height-bound
  });

  it.each([
    [2560, 1440],
    [1920, 1080],
    [1440, 900],
    [1280, 720],
    [1100, 640],
    [1024, 600],
    [1000, 540],
    [800, 450],
    [640, 360],
    [844, 390], // a phone turned sideways
  ])('uses the stage on every landscape window, at any size (%i x %i)', (w, h) => {
    expect(stageFit(w, h).on).toBe(true);
  });

  it.each([
    [390, 844], // phone
    [768, 1024], // tablet portrait
    [1024, 1366],
    [800, 800], // square: not landscape
  ])('keeps the one-column flow on portrait (and square) screens (%i x %i)', (w, h) => {
    expect(stageFit(w, h).on).toBe(false);
  });

  it('reads at a 1000 x 540 window: diary >= 16 screen px, every card label >= 12', () => {
    const { scale } = stageFit(1000, 540);
    expect(DIARY_DESIGN_PX * scale).toBeGreaterThanOrEqual(16);
    expect(UI_TEXT_MIN_DESIGN_PX * scale).toBeGreaterThanOrEqual(12);
  });
});
