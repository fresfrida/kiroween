/**
 * Diary history storage. The UI depends on the `HistoryRepo` interface, never
 * on `localStorage` directly, so the backend can be swapped later. The default
 * reads/writes one JSON array under a single versioned key. Entries are hidden
 * with a marker, never deleted — the past is not rewritten.
 */

import type { Intensity, Timeline } from '../shared/timeline';

export interface DiaryEntry {
  /** Stable id (crypto.randomUUID()). */
  id: string;
  /** The visitor's original text. */
  entry: string;
  intensity: Intensity;
  timeline: Timeline;
  /** ISO timestamp. */
  createdAt: string;
  /**
   * Which mode produced the story ('live' | 'bank'). Lives OUTSIDE the Timeline
   * (the schema is strict) so the badge survives save/reopen. Optional so
   * entries saved before this field still read.
   */
  source?: 'live' | 'bank';
  /** In-theme note explaining an approximate Story-Bank match, if any. */
  note?: string;
  /** Hidden marker instead of deletion. */
  hidden?: boolean;
}

export interface HistoryRepo {
  /** Visible entries, newest first. */
  list(): DiaryEntry[];
  /** Insert or update by id. */
  save(entry: DiaryEntry): void;
  /** One entry by id (including hidden), or undefined. */
  get(id: string): DiaryEntry | undefined;
  /** Mark an entry hidden (never deletes). */
  hide(id: string): void;
}

const KEY = 'mhd.history.v1';

function readAll(): DiaryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DiaryEntry[]) : [];
  } catch {
    // Corrupt or unavailable storage: treat as empty rather than crash the UI.
    return [];
  }
}

function writeAll(entries: DiaryEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    // Quota or unavailable storage: history is best-effort, do not throw.
  }
}

export const localStorageHistoryRepo: HistoryRepo = {
  list() {
    return readAll()
      .filter((e) => !e.hidden)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  save(entry) {
    const all = readAll();
    const i = all.findIndex((e) => e.id === entry.id);
    if (i >= 0) all[i] = entry;
    else all.push(entry);
    writeAll(all);
  },
  get(id) {
    return readAll().find((e) => e.id === id);
  },
  hide(id) {
    const all = readAll();
    const i = all.findIndex((e) => e.id === id);
    if (i >= 0) {
      all[i] = { ...all[i], hidden: true };
      writeAll(all);
    }
  },
};
