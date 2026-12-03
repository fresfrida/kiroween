/**
 * My Horror Diary — the real app. Wires the flow:
 *   JournalForm -> produceStory (provider seam) -> loading/offline/error
 *   -> save to historyRepo -> ReadingView (diary stage) + MapStage (map rail).
 *
 * Side effects live in the data layer (storyApi, historyRepo); this component
 * only orchestrates state and chooses which view to show. The story provider is
 * injected via the produceStory seam, so swapping the stub for the real
 * /api/story function is one line there, not here.
 *
 * Composition: the DIARY is the hero (AppShell `stage`), the school MAP is a
 * PERSISTENT rail visible in every phase (AppShell `aside`), the entry controls
 * are a quiet band under the diary (`write`), and past entries are a shelf
 * (`history`). The map rail reacts to the selected intensity BEFORE submit (the
 * dial->scene live preview) and to the playing story's active beat after it, so
 * there is exactly ONE map on the page and it is never a dead frame.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Intensity, MapEffect, Thought, Timeline } from './shared/timeline';
import { diarySoak } from './shared/diarySoak';
import { produceStory, type Mode } from './lib/produceStory';
import type { StorySource } from './data/storyApi';
import { useMode } from './lib/useMode';
import { useStoryPlayback } from './playback/useStoryPlayback';
import { localStorageHistoryRepo, type DiaryEntry, type HistoryRepo } from './data/historyRepo';
import { AppShell } from './ui/AppShell';
import { JournalForm } from './ui/JournalForm';
import { ModeToggle } from './ui/ModeToggle';
import { ReadingView } from './ui/ReadingView';
import { MapStage } from './ui/MapStage';
import { HistoryDrawer } from './ui/HistoryDrawer';
import { HeroBook } from './ui/HeroBook';
import { BankLoadingState, ErrorState, LoadingState, OfflineState } from './ui/states';

type Phase =
  | { kind: 'empty' }
  | { kind: 'loading'; mode: Mode }
  | { kind: 'offline' }
  | { kind: 'error'; message: string }
  | {
      kind: 'playing';
      timeline: Timeline;
      intensity: Intensity;
      /** The visitor's own raw entry — surfaced on the LEFT page of the spread. */
      entry: string;
      source?: StorySource;
      note?: string;
    };

interface AppProps {
  /** Injectable for tests; defaults to the localStorage repo. */
  repo?: HistoryRepo;
}

const EMPTY_ACTIVE: { mapEffects: MapEffect[]; thoughts: Thought[] } = { mapEffects: [], thoughts: [] };

export function App({ repo = localStorageHistoryRepo }: AppProps = {}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'empty' });
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>();
  const [mode, setMode] = useMode();
  // The intensity the dial is set to BEFORE submit — it drives the live preview
  // (the quiet landing map curdles as the dial turns). Once a story plays, the
  // playing phase carries its own intensity.
  const [draftIntensity, setDraftIntensity] = useState<Intensity>(2);
  // The active beat's map effects + thoughts, lifted out of ReadingView so the
  // persistent map rail can render them. Reset whenever a new story starts.
  const [active, setActive] = useState(EMPTY_ACTIVE);

  useEffect(() => {
    setEntries(repo.list());
  }, [repo]);

  const playingTimeline = phase.kind === 'playing' ? phase.timeline : null;
  const playback = useStoryPlayback(playingTimeline);
  const onBeatChange = useCallback(
    (next: { mapEffects: MapEffect[]; thoughts: Thought[] }) => setActive(next),
    [],
  );

  async function handleSubmit({ entry, intensity }: { entry: string; intensity: Intensity }) {
    setActive(EMPTY_ACTIVE);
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
      entry,
      source: result.source,
      note: result.note,
    });
  }

  function openEntry(e: DiaryEntry) {
    setActive(EMPTY_ACTIVE);
    setActiveId(e.id);
    setPhase({
      kind: 'playing',
      timeline: e.timeline,
      intensity: e.intensity,
      entry: e.entry,
      source: e.source,
      note: e.note,
    });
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

  // The intensity the map rail shows: the playing story's level, else the dial.
  const railIntensity = phase.kind === 'playing' ? phase.intensity : draftIntensity;
  // Soak the preview map (and the landing book cover) react to BEFORE submit.
  const railSoak = diarySoak(railIntensity).strength;

  const stage = useMemo(() => {
    switch (phase.kind) {
      case 'empty':
        // HeroBook picks the 2D hero (default/safe) or the flag-gated 3D book.
        return <HeroBook />;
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
            entry={phase.entry}
            playback={playback}
            source={phase.source}
            note={phase.note}
            onBeatChange={onBeatChange}
          />
        );
    }
  }, [phase, playback, onBeatChange]);

  return (
    <AppShell
      hero={
        <>
          {/* Full-bleed cinematic hero: the cover art is the lowest layer, a
              scrim guarantees AA for the text above it, and the editorial copy
              anchors low-left (reference grammar). The art has a real alt; if it
              fails to load, the CSS --bg->--surface fallback band shows through
              behind it (no broken <img> box). */}
          <img
            className="app-hero__art"
            src="/journal-cover.png"
            alt="A spiral-bound diary with a blue-and-gold damask cover, shut on a sunlit desk — waiting to be opened."
            width={1200}
            height={675}
            decoding="async"
            fetchPriority="high"
          />
          <span className="app-hero__scrim" aria-hidden="true" />
          <div className="app-hero__content">
            <p className="app-hero__eyebrow">A Kiroween Diary</p>
            {/* Editorial headline (Cinzel, --font-title) with ONE italicised
                word — the diary-ish line, not a repeat of the wordmark (that
                lives in the top bar). */}
            <h1 className="app-hero__title">
              Dear diary, it <em>turns</em>
            </h1>
            <p className="app-hero__subtitle">
              Write an ordinary school day. Choose how dark it turns.
            </p>
            <a className="btn btn--primary app-hero__cta" href="#write">
              Open the diary
            </a>
          </div>
        </>
      }
      write={
        <>
          <ModeToggle value={mode} onChange={setMode} disabled={pending} />
          <JournalForm
            pending={pending}
            intensity={draftIntensity}
            onIntensityChange={setDraftIntensity}
            onSubmit={handleSubmit}
          />
        </>
      }
      stage={stage}
      aside={
        <MapStage
          intensity={railIntensity}
          mapEffects={active.mapEffects}
          affectedCharacterIds={phase.kind === 'playing' ? phase.timeline.affectedCharacterIds : []}
          thoughts={active.thoughts}
        />
      }
      history={<HistoryDrawer entries={entries} activeId={activeId} onOpen={openEntry} onHide={hideEntry} />}
      intensity={railIntensity}
      soak={railSoak}
    />
  );
}
