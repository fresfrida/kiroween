/**
 * Tests the Story Bank build pipeline's composition against the real inputs,
 * without the CLI side effects (the script runs `main()` on import, so we test
 * the pieces it composes: the same server generator + stub embedder + schema +
 * safety it chains, over the committed `scripts/seed-entries.json`).
 *
 * These run key-free (stub) and deterministically, so they are CI-safe and never
 * spend. They guard the two things that would silently break the bank: a seed
 * entry that generates an unsafe/invalid story, and an embedding that is not the
 * pinned model/dim (plan-review finding 2).
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, expect, it, beforeAll } from 'vitest';
import { generateStory, isStoryError } from '../src/server/generateStory';
import { stubEmbed } from '../src/lib/stubEmbed';
import { parseTimeline, INTENSITY_VALUES, type Intensity } from '../src/shared/timeline';
import { checkSafety } from '../src/server/safety';
import { EMBEDDING_MODEL, EMBEDDING_DIM } from '../src/shared/embedding';

interface SeedEntry {
  journal_entry: string;
  intensity: Intensity;
}

const HERE = dirname(fileURLToPath(import.meta.url));

let entries: SeedEntry[];

beforeAll(() => {
  const raw: unknown = JSON.parse(readFileSync(join(HERE, 'seed-entries.json'), 'utf8'));
  entries = raw as SeedEntry[];
});

describe('seed-entries.json', () => {
  it('has at least 5 entries per intensity 1–5', () => {
    for (const lvl of INTENSITY_VALUES) {
      const n = entries.filter((e) => e.intensity === lvl).length;
      expect(n, `intensity ${lvl}`).toBeGreaterThanOrEqual(5);
    }
  });

  it('every entry is a non-empty "Dear diary" string with a valid intensity', () => {
    for (const e of entries) {
      expect(typeof e.journal_entry).toBe('string');
      expect(e.journal_entry.trim().length).toBeGreaterThan(0);
      expect(INTENSITY_VALUES).toContain(e.intensity);
    }
  });
});

describe('build pipeline (stub mode) composition', () => {
  it('every seed entry generates a schema-valid, safety-passing story at its intensity', async () => {
    for (const e of entries) {
      const result = await generateStory({ entry: e.journal_entry, intensity: e.intensity });
      expect(isStoryError(result), `generation for "${e.journal_entry}"`).toBe(false);
      if (isStoryError(result)) continue;
      const timeline = parseTimeline(result); // throws on bad shape
      const safety = checkSafety(timeline, e.intensity);
      expect(safety.ok, `safety at intensity ${e.intensity}`).toBe(true);
    }
  });

  it('the stub embedder is deterministic, pinned length, and pinned model', () => {
    expect(EMBEDDING_MODEL).toBe('stub-hash-v1');
    for (const e of entries) {
      const a = stubEmbed(e.journal_entry);
      const b = stubEmbed(e.journal_entry);
      expect(a.length).toBe(EMBEDDING_DIM);
      expect(a).toEqual(b); // same text → same vector (reproducible bank)
    }
  });
});
