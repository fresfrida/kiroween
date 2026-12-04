import { describe, expect, it } from 'vitest';
import { drawerKey, drawersFor, modeForPhase } from './layoutMode';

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
    expect(drawersFor('play', 'loading')).toEqual({ left: 'school', right: null });
    expect(drawersFor('play', 'playing')).toEqual({ left: 'school', right: null });
  });

  it.each(['error', 'offline'] as const)('%s: both drawers start closed (the message on the book is the focus)', (phase) => {
    expect(drawersFor('write', phase)).toEqual({ left: null, right: null });
  });

  it('write with an empty phase keeps the write drawer open', () => {
    expect(drawersFor('write', 'empty')).toEqual({ left: null, right: 'write' });
  });

  it('drawerKey: error/offline -> empty changes the key; loading -> playing keeps it', () => {
    expect(drawerKey('write', 'error')).not.toBe(drawerKey('write', 'empty'));
    expect(drawerKey('write', 'offline')).toBe(drawerKey('write', 'error'));
    expect(drawerKey('play', 'loading')).toBe(drawerKey('play', 'playing'));
  });
});
