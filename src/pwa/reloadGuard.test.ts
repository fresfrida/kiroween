import { describe, expect, it } from 'vitest';
import { RELOAD_KEY, RELOAD_WINDOW_MS, claimUpdateReload } from './reloadGuard';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('claimUpdateReload (the update-reload loop guard)', () => {
  it('lets the first update reload happen and remembers when', () => {
    const s = memory();
    expect(claimUpdateReload(s, 1_000)).toBe(true);
    expect(s.m.get(RELOAD_KEY)).toBe('1000');
  });

  it('refuses a second reload within the window (no loop)', () => {
    const s = memory();
    claimUpdateReload(s, 1_000);
    expect(claimUpdateReload(s, 1_000 + RELOAD_WINDOW_MS - 1)).toBe(false);
  });

  it('allows a later update (a new deploy after the window)', () => {
    const s = memory();
    claimUpdateReload(s, 1_000);
    expect(claimUpdateReload(s, 1_000 + RELOAD_WINDOW_MS)).toBe(true);
  });
});
