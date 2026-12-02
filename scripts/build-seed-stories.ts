/**
 * build-seed-stories.ts — the Story Bank seed-bank build pipeline (OWNER-RUN).
 *
 * Reads a list of PLAIN "Dear diary" entries (`scripts/seed-entries.json`), turns
 * each into a horror story with the SAME server generator the app uses, embeds
 * the journal entry with the SAME embedder `/api/embed` uses, and writes bank rows:
 *   { id, journal_entry, intensity, embedding, embedding_model, timeline, source:"seed" }
 *
 * WHERE IT WRITES — read this before running:
 *   - DEFAULT output is a PREVIEW file, `data/seed-stories.preview.json`. Running
 *     the pipeline (even key-free) never touches the shipped bank, so you can prove
 *     it works and eyeball the result (`review-bank.ts`) before committing anything.
 *   - `--commit` targets the shipped bank `data/seed-stories.json` directly. That
 *     is the OWNER's deliberate action once a real run's output has been reviewed.
 *   - The committed v1 stub bank is authored by `scripts/build-starter-bank.ts`
 *     (12 curated stories, deterministic). THIS pipeline is the R4-3 owner-run path
 *     that regenerates the bank from entries with the REAL generator + embedder.
 *
 * WHY it reuses app code (no duplicated prompt/logic):
 *   - stories  → `generateStory()` from `src/server/generateStory.ts` (same seam
 *     `/api/story` calls: buildPrompt → callLlm → parseTimeline → checkSafety,
 *     retry-once, in-theme error). Nothing about the prompt or safety is copied.
 *   - embeddings → the SAME selection `/api/embed` makes: the deterministic local
 *     `stubEmbed` while `EMBEDDING_MODEL === 'stub-hash-v1'`, else OpenAI under the
 *     existing LLM_* env (finding 2). Cosine is only meaningful because the bank
 *     and the runtime query are embedded by the same model at the same dim.
 *
 * TWO MODES, selected by env (printed in the summary so there is no ambiguity):
 *   - STUB (default, KEY-FREE): LLM_API_KEY unset OR LLM_STUB=1, and the pinned
 *     EMBEDDING_MODEL is the stub. Deterministic, no network, CI-safe. This is the
 *     mode used to regenerate the committed stub bank reproducibly.
 *   - REAL (owner only): LLM_API_KEY set and EMBEDDING_MODEL bumped to a real id.
 *     Calls the provider. COSTS MONEY. This script NEVER runs itself and must NOT
 *     be run by an agent; the OWNER runs it. See --help for the exact call count.
 *
 * SAFETY / COST:
 *   - Keys come from ENV ONLY; never committed, never printed.
 *   - RESUMABLE: an entry already present in the output (matched by a content hash
 *     of journal_entry+intensity) is skipped, so a half-finished real run resumes
 *     without paying twice.
 *   - Prints a COST + COUNT summary: provider, exact number of API calls a full run
 *     makes, how many written/skipped, and an estimate.
 *   - DRY RUN by default in REAL mode: it refuses to spend unless `--write` is given.
 *     STUB mode writes freely (no spend).
 *
 * Run (stub, key-free, writes the PREVIEW file):
 *   npx tsx scripts/build-seed-stories.ts --write
 * Help / plan (no work, no spend):
 *   npx tsx scripts/build-seed-stories.ts --help
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { Intensity, Timeline } from '../src/shared/timeline';
import { INTENSITY_VALUES } from '../src/shared/timeline';
import { generateStory, isStoryError } from '../src/server/generateStory';
import { stubEmbed } from '../src/lib/stubEmbed';
import { EMBEDDING_MODEL, EMBEDDING_DIM } from '../src/shared/embedding';
import type { BankEntry } from '../src/lib/storyBank';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRIES_PATH = join(HERE, 'seed-entries.json');
const SHIPPED_BANK_PATH = join(HERE, '..', 'data', 'seed-stories.json');
const PREVIEW_PATH = join(HERE, '..', 'data', 'seed-stories.preview.json');

/** One plain input entry. The horror comes from the generator, not the text. */
interface SeedEntry {
  journal_entry: string;
  intensity: Intensity;
}

/** A stable id/dedup key for an entry, so a real run is resumable. */
function entryHash(journal_entry: string, intensity: Intensity): string {
  return createHash('sha256').update(`${intensity}\u0000${journal_entry}`).digest('hex').slice(0, 16);
}

/** True when this build will use the deterministic stub (no key, no spend). */
function usingStubLlm(): boolean {
  const env = process.env;
  const forceStub = env.LLM_STUB === '1' || env.LLM_STUB === 'true';
  const hasKey = typeof env.LLM_API_KEY === 'string' && env.LLM_API_KEY.length > 0;
  return forceStub || !hasKey;
}

/** The embedder, mirroring `api/embed.ts` exactly: stub id → stubEmbed, else OpenAI. */
const EMBEDDER_IS_STUB = EMBEDDING_MODEL === 'stub-hash-v1';

/**
 * Real OpenAI embedding — IDENTICAL request shape to `api/embed.ts` (the canonical
 * runtime embedder; that file is the source of truth). Only reached in REAL mode.
 * Key + base URL + model from the existing LLM_* env, never printed.
 */
async function openaiEmbed(text: string): Promise<number[]> {
  const env = process.env;
  const apiKey = env.LLM_API_KEY;
  if (!apiKey) throw new Error('no embedding key configured');
  const baseUrl = env.LLM_BASE_URL && env.LLM_BASE_URL.length > 0 ? env.LLM_BASE_URL : 'https://api.openai.com/v1';
  const model = EMBEDDING_MODEL.includes(':') ? EMBEDDING_MODEL.split(':')[1] : EMBEDDING_MODEL;
  const res = await fetch(`${baseUrl}/embeddings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, input: text, dimensions: EMBEDDING_DIM }),
  });
  if (!res.ok) throw new Error(`embed upstream error: ${res.status}`);
  const data = (await res.json()) as { data?: { embedding?: number[] }[] };
  const embedding = data.data?.[0]?.embedding;
  if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIM) {
    throw new Error('embed upstream returned wrong vector length');
  }
  return embedding;
}

async function embed(text: string): Promise<number[]> {
  return EMBEDDER_IS_STUB ? stubEmbed(text) : openaiEmbed(text);
}

/** API calls a full (non-resumed) run of N entries makes in REAL mode. */
function callPlan(n: number): { story: number; embed: number; total: string } {
  // 1 story call per entry (the retry only fires on a bad/unsafe response, so the
  // minimum is 1; a worst case adds up to 1 retry each). 1 embed call per entry.
  return {
    story: n,
    embed: n,
    total: `${n * 2} minimum (up to ${n * 3} if every story needs its one retry)`,
  };
}

function loadEntries(): SeedEntry[] {
  if (!existsSync(ENTRIES_PATH)) throw new Error(`missing input: ${ENTRIES_PATH}`);
  const raw: unknown = JSON.parse(readFileSync(ENTRIES_PATH, 'utf8'));
  if (!Array.isArray(raw)) throw new Error('seed-entries.json must be a JSON array');
  const out: SeedEntry[] = [];
  for (const [i, item] of raw.entries()) {
    const e = item as { journal_entry?: unknown; intensity?: unknown };
    if (typeof e.journal_entry !== 'string' || e.journal_entry.trim().length === 0) {
      throw new Error(`entry ${i}: journal_entry must be a non-empty string`);
    }
    if (typeof e.intensity !== 'number' || !INTENSITY_VALUES.includes(e.intensity as Intensity)) {
      throw new Error(`entry ${i}: intensity must be one of ${INTENSITY_VALUES.join(', ')}`);
    }
    out.push({ journal_entry: e.journal_entry, intensity: e.intensity as Intensity });
  }
  return out;
}

function loadExisting(path: string): BankEntry[] {
  if (!existsSync(path)) return [];
  const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(raw) ? (raw as BankEntry[]) : [];
}

function printHelp(entries: SeedEntry[]): void {
  const plan = callPlan(entries.length);
  const provider = (process.env.LLM_PROVIDER ?? 'openai').toLowerCase();
  console.log(`build-seed-stories.ts — Story Bank seed-bank build (OWNER-RUN)

Input        : ${ENTRIES_PATH}  (${entries.length} plain entries)
Output (default): ${PREVIEW_PATH}
Output (--commit): ${SHIPPED_BANK_PATH}  (the shipped bank)

Mode  : ${usingStubLlm() ? 'STUB (key-free, deterministic, no spend)' : 'REAL (calls the provider — COSTS MONEY)'}
Story embedder: ${EMBEDDER_IS_STUB ? 'stub-hash-v1 (local, no key)' : `${EMBEDDING_MODEL} (OpenAI)`}

A full REAL run would call provider "${provider}":
  - story-generation calls: ${plan.story}  (one per entry; one extra retry only on a bad response)
  - embedding calls       : ${plan.embed}  (one per entry)
  - TOTAL                  : ${plan.total}

Keys are read from ENV ONLY (LLM_API_KEY / LLM_* ) and are NEVER printed or committed.
The OWNER runs this. An agent must NOT run the REAL path. REAL mode also requires --write.

Flags:
  --help      print this and exit (no work, no spend)
  --write     actually write the output file (REAL mode refuses to spend without it)
  --commit    write to the shipped bank ${SHIPPED_BANK_PATH} instead of the preview file
  --force     re-generate every entry even if already present (ignores resume)
`);
}

interface RunOpts {
  write: boolean;
  commit: boolean;
  force: boolean;
}

async function run(opts: RunOpts): Promise<void> {
  const entries = loadEntries();
  const stub = usingStubLlm();
  const provider = (process.env.LLM_PROVIDER ?? 'openai').toLowerCase();
  const outPath = opts.commit ? SHIPPED_BANK_PATH : PREVIEW_PATH;

  // REAL mode must never spend without an explicit --write. STUB mode is free.
  if (!stub && !opts.write) {
    console.log('REAL mode is a DRY RUN without --write. No API calls made, nothing written.');
    printHelp(entries);
    return;
  }

  // Resume against whatever file we are about to write.
  const existing = opts.force ? [] : loadExisting(outPath);
  const byHash = new Map(existing.map((r) => [r.id, r] as const));

  const bank: BankEntry[] = [];
  let generated = 0;
  let skipped = 0;
  let storyCalls = 0;
  let embedCalls = 0;

  for (const e of entries) {
    const id = entryHash(e.journal_entry, e.intensity);
    const prior = byHash.get(id);
    if (prior) {
      bank.push(prior);
      skipped += 1;
      continue;
    }

    // Reuse the app's server generator (stub or real, by env) — no duplicated prompt.
    storyCalls += 1;
    const result = await generateStory({ entry: e.journal_entry, intensity: e.intensity });
    if (isStoryError(result)) {
      throw new Error(`generation failed for entry "${id}" at intensity ${e.intensity}: ${result.message}`);
    }
    const timeline: Timeline = result;

    // Embed the PLAIN entry (not the story) so a runtime query over the same text matches.
    embedCalls += 1;
    const embedding = await embed(e.journal_entry);

    bank.push({
      id,
      journal_entry: e.journal_entry,
      intensity: e.intensity,
      embedding,
      embedding_model: EMBEDDING_MODEL,
      timeline,
      source: 'seed',
    });
    generated += 1;
  }

  // Invariant the bank must hold (brief: ≥5 per intensity 1–5 in the full build).
  for (const lvl of INTENSITY_VALUES) {
    const n = bank.filter((b) => b.intensity === lvl).length;
    if (n < 2) throw new Error(`intensity ${lvl} has only ${n} stories (need ≥2)`);
  }

  if (opts.write) {
    writeFileSync(outPath, `${JSON.stringify(bank, null, 2)}\n`, 'utf8');
  }

  // COST + COUNT summary. Keys are never printed.
  console.log(`\n=== build-seed-stories summary ===`);
  console.log(`mode          : ${stub ? 'STUB (no spend)' : `REAL (provider "${provider}")`}`);
  console.log(`embedder      : ${EMBEDDER_IS_STUB ? 'stub-hash-v1 (local)' : `${EMBEDDING_MODEL} (OpenAI)`}`);
  console.log(`entries       : ${entries.length}`);
  console.log(`generated     : ${generated}`);
  console.log(`skipped (resume): ${skipped}`);
  console.log(`API calls made: ${stub ? 0 : storyCalls + embedCalls} (story ${stub ? 0 : storyCalls}, embed ${stub ? 0 : embedCalls})`);
  console.log(`estimated cost: ${stub ? '$0.00 (stub, no network)' : 'see your provider pricing × the call counts above'}`);
  console.log(`output        : ${opts.write ? outPath : '(dry run — not written; pass --write)'}`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const opts: RunOpts = {
    write: argv.includes('--write'),
    commit: argv.includes('--commit'),
    force: argv.includes('--force'),
  };
  if (argv.includes('--help') || argv.includes('-h')) {
    printHelp(loadEntries());
    return;
  }
  await run(opts);
}

main().catch((err: unknown) => {
  console.error(`build-seed-stories failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
