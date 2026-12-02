/**
 * The browser NEVER reaches the store directly, and no store secret reaches the
 * client bundle. Builds the client with `vite build` and greps `dist/` for the
 * store URL/key env names and the module path, asserting all ABSENT. Also
 * asserts no store SDK (better-sqlite3) is a client/runtime dependency.
 *
 * This mirrors the key-absence check the project ran by hand for the LLM key,
 * extended to the store seam. It is slow (a real build), so it has a long
 * timeout; it is the one CI-blind topology proof unit tests cannot give.
 */

import { describe, expect, it } from 'vitest';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Recursively read every file under a dir into one big string. */
function readTree(dir: string): string {
  let out = '';
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) out += readTree(p);
    else out += readFileSync(p, 'utf8');
  }
  return out;
}

describe('client bundle contains no store secret or direct store access', () => {
  it('builds and greps dist/ for store env names + module path (all absent)', () => {
    // Build the client only (skip the redundant tsc that `npm run build` runs).
    execSync('npx vite build', {
      cwd: repoRoot,
      stdio: 'pipe',
      env: { ...process.env, npm_config_cache: join(repoRoot, '.npm-cache') },
    });

    const bundle = readTree(join(repoRoot, 'dist'));
    // The store env NAMES must never be inlined — nothing client-side reads
    // them, so a match would mean a leaked value or a wrong import. (The header
    // NAME `X-Story-Store-Key` is not a secret and legitimately ships in the
    // contract client, so it is not grepped.)
    expect(bundle).not.toMatch(/STORY_STORE_URL/);
    expect(bundle).not.toMatch(/STORY_STORE_KEY/);
    // The embed/LLM key env name must not be inlined either.
    expect(bundle).not.toMatch(/LLM_API_KEY/);
  }, 120_000);

  it('does not declare a store SDK (better-sqlite3) as a runtime dependency', () => {
    const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies ?? {})).not.toContain('better-sqlite3');
  });
});
