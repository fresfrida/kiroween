import { describe, expect, it } from 'vitest';
import { MIN_STAGE_SCALE, STAGE, stageFit } from './useStageScale';

describe('stageFit (the one place the stage scale is computed)', () => {
  it('is 1 at the design size, and the smaller of the two ratios otherwise', () => {
    expect(stageFit(STAGE.width, STAGE.height)).toEqual({ on: true, scale: 1 });
    expect(stageFit(1920, 1080).scale).toBeCloseTo(4 / 3, 5);
    expect(stageFit(1280, 800).scale).toBeCloseTo(1280 / 1440, 5); // width-bound
    expect(stageFit(1440, 900).scale).toBe(1);
    expect(stageFit(2560, 1080).scale).toBeCloseTo(1080 / 810, 5); // height-bound
  });

  it('keeps the diary text >= 18 screen px: below the minimum scale it falls back to the flow layout', () => {
    expect(MIN_STAGE_SCALE).toBeCloseTo(18 / 21.9, 5);
    expect(stageFit(1280, 720).on).toBe(true);
    expect(stageFit(1366, 768).on).toBe(true);
    expect(stageFit(1100, 640).on).toBe(false); // the stage would put the diary at ~16.7px
    expect(stageFit(1180, 800).on).toBe(false); // too narrow
    expect(stageFit(1440, 660).on).toBe(false); // too short
    expect(stageFit(390, 844).on).toBe(false); // phone
    expect(stageFit(1024, 1366).on).toBe(false); // tablet portrait
  });
});
