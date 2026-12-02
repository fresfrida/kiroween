/**
 * The production-mode toggle, remembered in localStorage.
 *
 * 'live' = Live AI (the default, the judged path); 'bank' = Story Bank (the
 * no-LLM saved-story mode). Stored under one versioned key so a returning
 * visitor keeps their choice. Reads are guarded so a disabled/absent
 * localStorage never crashes the UI (history already uses this pattern).
 */

import { useCallback, useState } from 'react';
import type { Mode } from './produceStory';

const KEY = 'mhd.mode.v1';

function readMode(): Mode {
  try {
    return localStorage.getItem(KEY) === 'bank' ? 'bank' : 'live';
  } catch {
    return 'live';
  }
}

export function useMode(): [Mode, (m: Mode) => void] {
  const [mode, setModeState] = useState<Mode>(readMode);
  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      // best-effort: a disabled store just forgets the choice next visit.
    }
  }, []);
  return [mode, setMode];
}
