import { describe, expect, it } from 'vitest';
import { modeForPhase } from './layoutMode';

describe('modeForPhase (the one phase -> mode mapping)', () => {
  it.each([
    ['empty', 'write'],
    ['error', 'write'],
    ['offline', 'write'],
    ['loading', 'play'],
    ['playing', 'play'],
  ] as const)('%s -> %s', (kind, mode) => {
    expect(modeForPhase(kind)).toBe(mode);
  });
});
