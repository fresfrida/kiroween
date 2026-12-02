/**
 * The committed seed bank is valid: every row is a schema-valid, safety-passing
 * Timeline, the embeddings are the pinned length/model, and there are ≥2 stories
 * per intensity 1–5 (the brief's floor).
 */

import { describe, expect, it } from 'vitest';
import { SEED_BANK } from './seedBank';
import { parseTimeline } from '../shared/timeline';
import { checkSafety } from '../server/safety';
import { EMBEDDING_MODEL, EMBEDDING_DIM } from '../shared/embedding';
import type { Intensity } from '../shared/timeline';

describe('seed-stories.json', () => {
  it('has at least 2 stories per intensity 1–5', () => {
    for (let lvl = 1; lvl <= 5; lvl++) {
      const n = SEED_BANK.filter((e) => e.intensity === lvl).length;
      expect(n, `intensity ${lvl}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('every row is a schema-valid, safety-passing Timeline at its intensity', () => {
    for (const row of SEED_BANK) {
      const t = parseTimeline(row.timeline); // throws if the shape is invalid
      const safety = checkSafety(t, row.intensity as Intensity);
      expect(safety.ok, `${row.id}: ${safety.reason ?? ''}`).toBe(true);
    }
  });

  it('every embedding is the pinned length and stamped with the pinned model', () => {
    for (const row of SEED_BANK) {
      expect(row.embedding.length, row.id).toBe(EMBEDDING_DIM);
      expect(row.embedding_model, row.id).toBe(EMBEDDING_MODEL);
      expect(row.source).toBe('seed');
    }
  });
});
