#!/usr/bin/env node
// Cast <-> map id sync check for My Horror Diary.
//
// Fails (exit 1) if the cast in src/shared/cast.ts and the map/effect ids drift
// out of sync, so a renamed id can never silently break the map or the story
// timeline. Run by the .kiro hook "Cast and map id sync" and runnable by hand:
//
//   node .kiro/hooks/scripts/check-cast-map-sync.mjs
//
// It reads the cast ids and mapPositionIds declared in src/shared/cast.ts and
// checks that:
//   1. every character's mapPositionId is one of the known map positions, and
//   2. every known map position is used by exactly one character (no orphan
//      rooms, no two characters sharing a slot).
// It also reports the effect ids it knows about for cross-reference.
//
// Source of truth for the id lists below is .kiro/steering/design.md and the
// specs; if those change, update the sets here in the same commit. The cast
// file itself is owned by task R1-3.
//
// shortcut: parses cast.ts with regexes rather than importing it, so the check
// needs no build step and runs before the TS is compiled. Upgrade to importing
// the compiled module (or ts-node) if the cast file grows a shape these regexes
// cannot read.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..', '..');
const castPath = resolve(repoRoot, 'src/shared/cast.ts');

// Known map position ids (one per room) — these are the mapPositionId values
// frozen in src/shared/cast.ts. Keep this set equal to them.
const KNOWN_MAP_POSITIONS = new Set([
  'map.classroom',
  'map.office',
  'map.boilerRoom',
  'map.backRow',
  'map.canteen',
  'map.sickbay',
]);

// Known effect kinds — mirror MAP_EFFECT_KINDS in src/shared/timelineSchema.ts
// (reported for reference / future cross-check).
const KNOWN_EFFECTS = new Set([
  'bloodstain',
  'kaputEyes',
  'flicker',
  'lockedDoorCracks',
]);

function fail(msg) {
  console.error(`cast/map sync: FAIL\n  ${msg}`);
  process.exit(1);
}

function ok(msg) {
  console.log(`cast/map sync: OK — ${msg}`);
  process.exit(0);
}

let source;
try {
  source = await readFile(castPath, 'utf8');
} catch {
  // R1-3 may not have landed the cast file yet. Do not block the save; report.
  console.log(
    `cast/map sync: SKIPPED — ${castPath} not found yet ` +
      `(owned by task R1-3). Re-runs automatically once it exists.`,
  );
  process.exit(0);
}

// Pull every `id: 'x'` and `mapPositionId: 'y'` pair from the cast entries.
// mapPositionId uses a dotted form (e.g. map.classroom), so allow '.' there.
const ids = [...source.matchAll(/\bid\s*:\s*['"]([A-Za-z0-9_-]+)['"]/g)].map(
  (m) => m[1],
);
const mapPositionIds = [
  ...source.matchAll(/\bmapPositionId\s*:\s*['"]([A-Za-z0-9_.-]+)['"]/g),
].map((m) => m[1]);

if (ids.length === 0 || mapPositionIds.length === 0) {
  fail(
    `could not read character ids / mapPositionIds from ${castPath}. ` +
      `Expected object entries with id: '...' and mapPositionId: '...'.`,
  );
}

const problems = [];

// 1. Every mapPositionId must be a known room.
for (const pos of mapPositionIds) {
  if (!KNOWN_MAP_POSITIONS.has(pos)) {
    problems.push(
      `mapPositionId "${pos}" in cast.ts is not a known map position ` +
        `(${[...KNOWN_MAP_POSITIONS].join(', ')}).`,
    );
  }
}

// 2. No two characters share a room.
const seen = new Set();
for (const pos of mapPositionIds) {
  if (seen.has(pos)) {
    problems.push(`two characters share mapPositionId "${pos}".`);
  }
  seen.add(pos);
}

// 3. Every known room is occupied (no orphan slot the map would draw empty).
for (const room of KNOWN_MAP_POSITIONS) {
  if (!seen.has(room)) {
    problems.push(
      `map position "${room}" has no character in cast.ts ` +
        `(the map would render an empty room).`,
    );
  }
}

// 4. The brief fixes the cast at six characters.
if (ids.length !== 6) {
  problems.push(
    `cast.ts declares ${ids.length} character id(s); the cast is fixed at 6.`,
  );
}

if (problems.length > 0) {
  fail(problems.map((p) => `- ${p}`).join('\n  '));
}

ok(
  `${ids.length} characters, map positions in sync ` +
    `[${[...seen].join(', ')}]; known effects [${[...KNOWN_EFFECTS].join(', ')}].`,
);
