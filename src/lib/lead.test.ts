import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS } from '../shared/cast';
import { resolveLead, SURPRISE } from './lead';

describe('resolveLead (brief 02f item 7)', () => {
  it('a chosen character is sent as is', () => {
    for (const id of CHARACTER_IDS) expect(resolveLead(id, () => 0.5)).toBe(id);
  });

  it('"Surprise me" always sends one of the six ids, and can land on each of them', () => {
    const got = new Set<string>();
    for (const r of [0, 0.17, 0.34, 0.5, 0.67, 0.84, 0.9999999, 1]) {
      const id = resolveLead(SURPRISE, () => r);
      expect(CHARACTER_IDS).toContain(id);
      got.add(id);
    }
    expect(got.size).toBe(CHARACTER_IDS.length);
  });
});
