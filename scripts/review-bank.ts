/**
 * review-bank.ts — eyeball the Story Bank before committing it. READ-ONLY.
 *
 * Prints each saved story's title, intensity (with its label), the entry it was
 * built from, and the first diary line of every beat, so the owner can read the
 * bank top to bottom and prune weak stories before committing. Makes NO API call
 * and NO network request; it only reads a JSON bank file.
 *
 * Run (the shipped bank):
 *   npx tsx scripts/review-bank.ts
 * Run (a pipeline preview before committing it):
 *   npx tsx scripts/review-bank.ts data/seed-stories.preview.json
 */

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, isAbsolute, resolve } from 'node:path';
import { INTENSITY_LABELS } from '../src/shared/timeline';
import type { BankEntry } from '../src/lib/storyBank';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PATH = join(HERE, '..', 'data', 'seed-stories.json');

/** Resolve the bank path from argv[0], relative to CWD, else the shipped bank. */
function bankPath(): string {
  const arg = process.argv.slice(2).find((a) => !a.startsWith('-'));
  if (!arg) return DEFAULT_PATH;
  return isAbsolute(arg) ? arg : resolve(process.cwd(), arg);
}

/** First non-empty diary line of a beat, trimmed for a one-line preview. */
function firstLine(lines: readonly string[]): string {
  const line = lines.map((l) => l.trim()).find((l) => l.length > 0) ?? '(no diary line)';
  return line.length > 100 ? `${line.slice(0, 97)}…` : line;
}

function main(): void {
  const path = bankPath();
  if (!existsSync(path)) {
    console.error(`review-bank: no bank file at ${path}`);
    process.exitCode = 1;
    return;
  }

  const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(raw)) {
    console.error(`review-bank: ${path} is not a JSON array`);
    process.exitCode = 1;
    return;
  }
  const bank = raw as BankEntry[];

  console.log(`Story Bank review — ${path}`);
  console.log(`${bank.length} stories\n`);

  // Count per intensity so a thin level is obvious at a glance.
  const perIntensity: Record<number, number> = {};
  for (const row of bank) perIntensity[row.intensity] = (perIntensity[row.intensity] ?? 0) + 1;

  // Group the printout by intensity, lowest first.
  const sorted = [...bank].sort((a, b) => a.intensity - b.intensity);
  for (const row of sorted) {
    const label = INTENSITY_LABELS[row.intensity];
    console.log(`── [${row.intensity} ${label}]  "${row.timeline.title}"  (${row.source}, id ${row.id})`);
    console.log(`   from entry: ${firstLine([row.journal_entry])}`);
    row.timeline.beats.forEach((beat, i) => {
      console.log(`   beat ${i + 1}: ${firstLine(beat.diaryLines)}`);
      if (beat.surpriseLine) console.log(`     surprise: ${firstLine([beat.surpriseLine])}`);
    });
    console.log('');
  }

  console.log('per intensity:');
  for (let lvl = 1; lvl <= 5; lvl++) {
    console.log(`  ${lvl} ${INTENSITY_LABELS[lvl as 1 | 2 | 3 | 4 | 5]}: ${perIntensity[lvl] ?? 0}`);
  }
}

main();
