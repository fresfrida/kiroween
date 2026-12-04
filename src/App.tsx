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
 * Composition (R17): the OPEN DIARY is the hero in EVERY phase (AppShell
 * `stage` is always a ReadingView whose `status` follows the phase), the school
 * MAP is a PERSISTENT rail beside it (AppShell `aside`), the entry form sits on
 * the other side (`write`), and past entries are a shelf (`history`). The map rail reacts to the selected intensity BEFORE submit (the
 * dial->scene live preview) and to the playing story's active beat after it, so
 * there is exactly ONE map on the page and it is never a dead frame.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Intensity, MapEffect, Thought, Timeline } from './shared/timeline';
import type { CharacterId } from './shared/cast';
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
import { isSchoolMapEnabled } from './lib/featureFlags';
import { HistoryDrawer } from './ui/HistoryDrawer';
import { modeForPhase } from './ui/layoutMode';
import { PersonaDrawer } from './playback/PersonaDrawer';
import { STATE_COPY } from './ui/states';
import { useReducedMotion } from './playback/useReducedMotion';
import { BackToStory } from './ui/BackToStory';

/** The visitor's raw entry rides every post-submit phase so the LEFT page keeps it. */
type Phase =
  | { kind: 'empty' }
  | { kind: 'loading'; mode: Mode; entry: string }
  | { kind: 'offline'; entry: string }
  | { kind: 'error'; message: string; entry: string }
  | {
      kind: 'playing';
      timeline: Timeline;
      intensity: Intensity;
      /** The visitor's own raw entry — surfaced on the LEFT page of the spread. */
      entry: string;
      source?: StorySource;
      note?: string;
      /** Identifies this story: playback restarts only when it changes, so a
       *  live story that streams in beat by beat keeps its place (brief 02e). */
      storyKey: string;
      /** More beats are still arriving. */
      streaming?: boolean;
      /** A saved log reopened from the Story Bank: when it was written (ISO),
       *  for the left page's date (brief 05b). A new story has none: today. */
      createdAt?: string;
      /** The live story broke off after some beats: the in-theme line that
       *  ends the right page (the story is not saved). */
      broken?: string;
      /** The lead the visitor chose for a live story (brief 02f item 7). Not
       *  stored with the entry, so a saved story has none. */
      leadId?: CharacterId;
    };

interface AppProps {
  /** Injectable for tests; defaults to the localStorage repo. */
  repo?: HistoryRepo;
}

const EMPTY_ACTIVE: { mapEffects: MapEffect[]; thoughts: Thought[]; earlier: Thought[] } = { mapEffects: [], thoughts: [], earlier: [] };

export function App({ repo = localStorageHistoryRepo }: AppProps = {}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'empty' });
  const showMap = isSchoolMapEnabled();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>();
  // Scars (brief 02e item 3): every saved story leaves drops on the book,
  // derived from the history each render (nothing new is stored). The story
  // just saved keeps its own until its playback ends.
  const scars = useMemo(() => entries.map((e) => ({ id: e.id, intensity: e.intensity })), [entries]);
  const [freshScarId, setFreshScarId] = useState<string | null>(null);
  const [mode, setMode] = useMode();
  // The intensity the dial is set to BEFORE submit — it drives the live preview
  // (the quiet landing map curdles as the dial turns). Once a story plays, the
  // playing phase carries its own intensity.
  const [draftIntensity, setDraftIntensity] = useState<Intensity>(2);
  // The active beat's map effects + thoughts, lifted out of ReadingView so the
  // persistent map rail can render them. Reset whenever a new story starts.
  const [active, setActive] = useState(EMPTY_ACTIVE);
  const reducedMotion = useReducedMotion();
  // The book's region (rendered by AppShell), scrolled into view after submit.
  const bookRef = useRef<HTMLElement>(null);
  // "Write another entry": the visitor chose to write while a story is (or was)
  // on the page. Overrides the phase's mode until the next story starts.
  const [writeAgain, setWriteAgain] = useState(false);
  // Every "New entry" (the dock, the thoughts panel, the drawer handle, the
  // reading view) is a clean slate (brief 12 B2): it opens the write panel and
  // bumps blankKey, which empties the entry box. Mode, lead and intensity stay.
  const [blankKey, setBlankKey] = useState(0);
  const startNewEntry = useCallback(() => {
    setWriteAgain(true);
    setBlankKey((k) => k + 1);
  }, []);
  // Set each time a saved log is opened from the Story Bank (brief 05b).
  const [loadedLog, setLoadedLog] = useState<string>();
  const layoutMode = writeAgain ? 'write' : modeForPhase(phase.kind);

  useEffect(() => {
    setEntries(repo.list());
  }, [repo]);

  const playingTimeline = phase.kind === 'playing' ? phase.timeline : null;
  const playback = useStoryPlayback(playingTimeline, {
    storyKey: phase.kind === 'playing' ? phase.storyKey : undefined,
    streaming: phase.kind === 'playing' && phase.streaming,
  });
  // The story request in flight: a newer submit (or opening a saved entry)
  // makes an older stream's beats and result stale, so they are ignored.
  const request = useRef(0);
  const onBeatChange = useCallback(
    (next: { mapEffects: MapEffect[]; thoughts: Thought[]; earlier: Thought[] }) => setActive(next),
    [],
  );

  async function handleSubmit({ entry, intensity, leadCharacterId }: { entry: string; intensity: Intensity; leadCharacterId?: CharacterId }) {
    // Story Bank replays saved stories: the lead is ignored there (02f item 7).
    const leadId = mode === 'live' ? leadCharacterId : undefined;
    setActive(EMPTY_ACTIVE);
    setWriteAgain(false);
    setPhase({ kind: 'loading', mode, entry });
    revealBook();
    setFreshScarId(null);
    const req = ++request.current;
    const storyKey = crypto.randomUUID();
    // A live story plays from its first beat while the rest streams in.
    const onPartial = ({ title, beats }: { title: string; beats: Timeline['beats'] }) => {
      if (request.current !== req) return;
      setPhase({
        kind: 'playing',
        storyKey,
        streaming: true,
        timeline: { title, beats, affectedCharacterIds: [] },
        intensity,
        entry,
        source: 'live',
        leadId,
      });
    };
    const result = await produceStory(mode, entry, intensity, {}, undefined, { onPartial, leadCharacterId: leadId });
    if (request.current !== req) return;
    if (!result.ok) {
      if (result.kind === 'broken') {
        // The shown beats stay; the right page ends with the in-theme line.
        // Nothing is saved.
        setPhase((p) =>
          p.kind === 'playing' && p.storyKey === storyKey
            ? { ...p, streaming: false, broken: result.message }
            : { kind: 'error', message: result.message, entry },
        );
        return;
      }
      setPhase(
        result.kind === 'offline'
          ? { kind: 'offline', entry }
          : { kind: 'error', message: result.message, entry },
      );
      return;
    }
    if (result.unsaved) {
      // A shortened story that did not pass as one story (brief 02e D1): its
      // beats stay with a normal ending; nothing is saved.
      setPhase({ kind: 'playing', storyKey, timeline: result.timeline, intensity, entry, source: 'live', leadId });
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
    setFreshScarId(saved.id);
    // The full, validated story (same key: a streamed story keeps playing). A
    // Story Bank fallback gets its own key: it may replace a live beat the
    // server took back (brief 12 A1), so it plays from the start.
    setPhase({
      kind: 'playing',
      storyKey: saved.source === 'live' ? storyKey : crypto.randomUUID(),
      timeline: result.timeline,
      intensity,
      entry,
      source: result.source,
      note: result.note,
      // A Story Bank fallback did not honour the lead.
      leadId: saved.source === 'live' ? leadId : undefined,
    });
  }

  function openEntry(e: DiaryEntry) {
    setFreshScarId(null);
    request.current += 1; // a story still streaming in is left behind
    setActive(EMPTY_ACTIVE);
    setWriteAgain(false);
    setActiveId(e.id);
    const storyKey = crypto.randomUUID();
    // Loading a save (brief 05b): the drawers close and both pages show this log.
    setLoadedLog(storyKey);
    setPhase({
      kind: 'playing',
      storyKey,
      createdAt: e.createdAt,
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

  /**
   * On the one-column layouts the form sits BELOW the book, so after submit the
   * visitor would be looking at the form while the diary writes back above.
   * Bring the book into view (smooth, or instant under reduced motion). On the
   * wide layout the book is already on screen, so nothing moves.
   */
  function revealBook() {
    const book = bookRef.current;
    if (!book) return;
    const rect = book.getBoundingClientRect();
    if (rect.top >= 0 && rect.top < window.innerHeight / 3) return;
    book.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  const pending = phase.kind === 'loading';

  // Going back to WRITE mode puts the visitor in the entry box (the form kept
  // what they typed); going to PLAY mode leaves focus where it is.
  const prevMode = useRef(layoutMode);
  useEffect(() => {
    if (prevMode.current === 'play' && layoutMode === 'write') {
      document.getElementById('entry')?.focus();
    }
    prevMode.current = layoutMode;
  }, [layoutMode]);
  const playing = layoutMode === 'play';

  // The intensity the map rail shows: the playing story's level, else the dial.
  // In WRITE mode the map is calm at the dial, even with a finished story open.
  const railIntensity = phase.kind === 'playing' && playing ? phase.intensity : draftIntensity;
  // Soak the preview map (and the landing book cover) react to BEFORE submit.
  const railSoak = diarySoak(railIntensity).strength;

  const stage = useMemo(() => {
    if (phase.kind === 'playing') {
      return (
        <ReadingView
          key="playing"
          status="playing"
          timeline={phase.timeline}
          intensity={phase.intensity}
          entry={phase.entry}
          entryDate={phase.createdAt}
          playback={playback}
          source={phase.source}
          note={phase.note}
          streaming={phase.streaming}
          broken={phase.broken}
          scars={scars}
          freshScarId={freshScarId ?? undefined}
          leadId={phase.leadId}
          onBeatChange={onBeatChange}
          onWriteAgain={startNewEntry}
        />
      );
    }
    // Every other phase is the SAME open book, waiting: the left page holds the
    // entry (or "Dear diary…"), the right page the state copy. Keyed apart from
    // 'playing' so a story arriving mounts a fresh book (fresh reveal + pages).
    const status =
      phase.kind === 'loading' ? (phase.mode === 'bank' ? 'bank-loading' : 'loading') : phase.kind;
    return (
      <ReadingView
        key="idle"
        status={status}
        intensity={draftIntensity}
        entry={phase.kind === 'empty' ? undefined : phase.entry}
        message={phase.kind === 'error' ? phase.message : undefined}
        onRetry={phase.kind === 'error' ? () => setPhase({ kind: 'empty' }) : undefined}
        scars={scars}
      />
    );
  }, [phase, playback, onBeatChange, draftIntensity, scars, freshScarId, startNewEntry]);

  return (
    <AppShell
      write={
        <>
          {/* Changed their mind: back to the story still in the book (play mode,
              the thoughts panel) without submitting. Clears the same one flag. */}
          {writeAgain && phase.kind === 'playing' && (
            <BackToStory onClick={() => setWriteAgain(false)} />
          )}
          <ModeToggle value={mode} onChange={setMode} disabled={pending} />
          <JournalForm
            pending={pending}
            intensity={draftIntensity}
            onIntensityChange={setDraftIntensity}
            onSubmit={handleSubmit}
            mode={mode}
            blankKey={blankKey}
          />
        </>
      }
      mode={layoutMode}
      phase={phase.kind}
      onWriteAgain={startNewEntry}
      writeAgainDisabled={pending}
      loadedLog={loadedLog}
      thoughts={
        <PersonaDrawer
          presentation="panel"
          thoughts={active.thoughts}
          earlier={active.earlier}
          leadId={phase.kind === 'playing' ? phase.leadId : undefined}
          status={
            phase.kind === 'loading' ? (
              <p className="persona-panel__status" role="status">
                {phase.mode === 'bank' ? STATE_COPY.bankLoading.title : STATE_COPY.loading.title}
              </p>
            ) : undefined
          }
          action={
            <button type="button" className="btn btn--primary persona-panel__write" disabled={pending} onClick={startNewEntry}>
              New entry
            </button>
          }
        />
      }
      stage={stage}
      stageRef={bookRef}
      aside={
        // The school map is a build feature (VITE_SHOW_SCHOOL_MAP, default on).
        // Off: no map region; the story still plays and saves the same way.
        showMap ? (
          <MapStage
            intensity={railIntensity}
            mapEffects={playing ? active.mapEffects : []}
            affectedCharacterIds={playing && phase.kind === 'playing' ? phase.timeline.affectedCharacterIds : []}
            thoughts={playing ? active.thoughts : []}
          />
        ) : undefined
      }
      history={<HistoryDrawer entries={entries} activeId={activeId} onOpen={openEntry} onHide={hideEntry} />}
      intensity={railIntensity}
      soak={railSoak}
    />
  );
}
