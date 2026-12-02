/**
 * My Horror Diary — the real app. Wires the flow:
 *   JournalForm -> generateStory (provider seam) -> loading/offline/error
 *   -> save to historyRepo -> ReadingView playback over the school map.
 *
 * Side effects live in the data layer (storyApi, historyRepo); this component
 * only orchestrates state and chooses which view to show. The story provider is
 * injected via storyApi's seam, so swapping the stub for the real /api/story
 * function is one line there, not here.
 */

import { useEffect, useMemo, useState } from 'react';
import type { Intensity, Timeline } from './shared/timeline';
import { produceStory, type Mode } from './lib/produceStory';
import type { StorySource } from './data/storyApi';
import { useMode } from './lib/useMode';
import { localStorageHistoryRepo, type DiaryEntry, type HistoryRepo } from './data/historyRepo';
import { AppShell } from './ui/AppShell';
import { JournalForm } from './ui/JournalForm';
import { ModeToggle } from './ui/ModeToggle';
import { ReadingView } from './ui/ReadingView';
import { HistoryDrawer } from './ui/HistoryDrawer';
import { BankLoadingState, EmptyState, ErrorState, LoadingState, OfflineState } from './ui/states';

type Phase =
  | { kind: 'empty' }
  | { kind: 'loading'; mode: Mode }
  | { kind: 'offline' }
  | { kind: 'error'; message: string }
  | {
      kind: 'playing';
      timeline: Timeline;
      intensity: Intensity;
      source?: StorySource;
      note?: string;
    };

interface AppProps {
  /** Injectable for tests; defaults to the localStorage repo. */
  repo?: HistoryRepo;
}

export function App({ repo = localStorageHistoryRepo }: AppProps = {}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'empty' });
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>();
  const [mode, setMode] = useMode();

  useEffect(() => {
    setEntries(repo.list());
  }, [repo]);

  async function handleSubmit({ entry, intensity }: { entry: string; intensity: Intensity }) {
    setPhase({ kind: 'loading', mode });
    const result = await produceStory(mode, entry, intensity);
    if (!result.ok) {
      setPhase(result.kind === 'offline' ? { kind: 'offline' } : { kind: 'error', message: result.message });
      return;
    }
    const saved: DiaryEntry = {
      id: crypto.randomUUID(),
      entry,
      intensity,
      timeline: result.timeline,
      createdAt: new Date().toISOString(),
      source: result.source,
      note: result.note,
    };
    repo.save(saved);
    setEntries(repo.list());
    setActiveId(saved.id);
    setPhase({
      kind: 'playing',
      timeline: result.timeline,
      intensity,
      source: result.source,
      note: result.note,
    });
  }

  function openEntry(e: DiaryEntry) {
    setActiveId(e.id);
    setPhase({ kind: 'playing', timeline: e.timeline, intensity: e.intensity, source: e.source, note: e.note });
  }

  function hideEntry(id: string) {
    repo.hide(id);
    setEntries(repo.list());
    if (activeId === id) {
      setActiveId(undefined);
      setPhase({ kind: 'empty' });
    }
  }

  const pending = phase.kind === 'loading';

  const stage = useMemo(() => {
    switch (phase.kind) {
      case 'empty':
        return <EmptyState />;
      case 'loading':
        return phase.mode === 'bank' ? <BankLoadingState /> : <LoadingState />;
      case 'offline':
        return <OfflineState />;
      case 'error':
        return <ErrorState message={phase.message} onRetry={() => setPhase({ kind: 'empty' })} />;
      case 'playing':
        return (
          <ReadingView
            timeline={phase.timeline}
            intensity={phase.intensity}
            source={phase.source}
            note={phase.note}
          />
        );
    }
  }, [phase]);

  return (
    <AppShell
      hero={
        <>
          <h1 className="app-hero__title">My Horror Diary</h1>
          <p className="app-hero__tag">Write an ordinary school day. Choose how dark it turns.</p>
        </>
      }
      write={
        <>
          <ModeToggle value={mode} onChange={setMode} disabled={pending} />
          <JournalForm pending={pending} onSubmit={handleSubmit} />
        </>
      }
      stage={stage}
      history={
        <HistoryDrawer entries={entries} activeId={activeId} onOpen={openEntry} onHide={hideEntry} />
      }
    />
  );
}
