/**
 * Negative invariants the review named (CI cannot prove them by passing alone):
 *  - NO story-writing model in Bank mode: /api/story is never fetched; only
 *    /api/embed may be. Spies on global fetch and asserts the URLs hit.
 *  - produceStory's bank path imports nothing from src/server/* (checked by a
 *    source scan so the key/LLM client can never ride into the client bundle).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { produceStory } from './produceStory';

afterEach(() => vi.unstubAllGlobals());

describe('Story Bank mode uses no story-writing model', () => {
  it('never fetches /api/story; only /api/embed may be called', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        urls.push(url);
        // Answer /api/embed with a valid vector; fail anything else loudly.
        if (url.includes('/api/embed')) {
          const { stubEmbed } = await import('./stubEmbed');
          return { ok: true, status: 200, json: async () => ({ embedding: stubEmbed('x'), model: 'stub-hash-v1' }) } as Response;
        }
        throw new Error(`unexpected fetch in bank mode: ${url}`);
      }) as unknown as typeof fetch,
    );

    const r = await produceStory('bank', 'the teacher smiled at me the whole lesson', 2);
    expect(r.ok).toBe(true);
    expect(urls.some((u) => u.includes('/api/story'))).toBe(false);
    // Any model call that happened was /api/embed only.
    expect(urls.every((u) => u.includes('/api/embed'))).toBe(true);
  });
});

describe('produceStory source does not import server code', () => {
  it('has no import from src/server/ (no LLM client / generateStory server path)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'produceStory.ts'), 'utf8');
    expect(src).not.toMatch(/from ['"][^'"]*server\//);
    expect(src).not.toMatch(/llmClient|\/generateStory['"]/);
  });
});
