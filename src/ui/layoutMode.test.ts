import { describe, expect, it } from 'vitest';
import { drawersFor, modeForPhase } from './layoutMode';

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

describe('drawersFor (the one mode -> default drawers rule, brief 02c)', () => {
  it('write: the write drawer covers the blank right page; the left drawer is closed', () => {
    expect(drawersFor('write')).toEqual({ left: null, right: 'write' });
  });

  it('play: the write drawer closes; the school drawer (map + thoughts) opens over the left page', () => {
    expect(drawersFor('play')).toEqual({ left: 'school', right: null });
  });
});
