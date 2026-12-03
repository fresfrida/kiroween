/**
 * Reading view — the DIARY stage (hero). It owns the playback hook for the
 * given timeline and composes the diary writer, the persona drawer and the
 * controls. The school MAP is NOT here: it lives in the persistent map rail
 * (AppShell `aside`), driven by the same playback via `onBeatChange`, so there
 * is ONE map on the page in every phase.
 *
 * Layout: this is the stage column; the diary text and controls ride the upper
 * (`--z-ui`) layer. The data-intensity attribute drives the atmosphere palette.
 */

import { useEffect, useRef } from 'react';
import type { Intensity, MapEffect, Thought, Timeline } from '../shared/timeline';
import { useStoryPlayback, type Playback } from '../playback/useStoryPlayback';
import { useDiaryReveal } from '../playback/useDiaryReveal';
import { DiaryWriter } from '../playback/DiaryWriter';
import { PersonaDrawer } from '../playback/PersonaDrawer';
import { PlaybackControls } from '../playback/PlaybackControls';
import { Badge } from './Badge';
import type { StorySource } from '../data/storyApi';

interface ReadingViewProps {
  timeline: Timeline;
  intensity: Intensity;
  /** The visitor's own raw entry, shown on the LEFT page of the open spread.
   *  Optional so isolation tests can render without it. */
  entry?: string;
  /** The lifted playback (App drives the one map rail from it). Optional: when
   *  omitted (e.g. in isolation tests) the view runs its own playback. */
  playback?: Playback;
  /** Which mode produced this story (badge). Carried outside the Timeline. */
  source?: StorySource;
  /** In-theme note explaining an approximate Story-Bank match, if any. */
  note?: string;
  /** Lifts the active beat's map effects + thoughts up to the persistent map rail. */
  onBeatChange?(active: { mapEffects: MapEffect[]; thoughts: Thought[] }): void;
}

const NOOP = () => {};

const SOURCE_LABEL: Record<StorySource, string> = {
  live: 'Live AI',
  bank: 'Story Bank',
};

export function ReadingView({
  timeline,
  intensity,
  entry,
  playback,
  source,
  note,
  onBeatChange = NOOP,
}: ReadingViewProps) {
  // Always call the hook (rules of hooks); use the lifted playback when App
  // supplies one, else fall back to a self-owned playback for isolation tests.
  const ownPlayback = useStoryPlayback(playback ? null : timeline);
  const pb = playback ?? ownPlayback;
  const reveal = useDiaryReveal(intensity, pb.reducedMotion);
  const beat = pb.beat;
  const lineCount = beat?.diaryLines.length ?? 0;
  const thoughtsRevealed = pb.isSurprise || pb.revealedLines >= lineCount;

  // Feed the persistent map rail with this beat's effects + thoughts. The map
  // itself lives in AppShell `aside`; this keeps a single map on the page. The
  // effect depends on the primitive playback cursor (not freshly-built arrays)
  // so it fires once per real beat/reveal change, never on every render.
  useEffect(() => {
    onBeatChange({
      mapEffects: beat?.mapEffects ?? [],
      thoughts: thoughtsRevealed ? beat?.thoughts ?? [] : [],
    });
  }, [onBeatChange, beat, thoughtsRevealed]);

  // Keep the newest diary line in view as the entry accumulates. The scroll is
  // confined to the diary panel (overflow in CSS), so the page itself never
  // jumps and nothing covers the controls. Honour reduced motion: jump, no smooth.
  const diaryEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    diaryEndRef.current?.scrollIntoView({
      behavior: pb.reducedMotion ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [pb.index, pb.revealedLines, pb.isSurprise, pb.reducedMotion]);

  return (
    <div className="reading-view" data-intensity={intensity}>
      {/* The story card, re-skinned as a blood-soakable vintage diary. The
          paper / soak / shimmer / binding are decorative layers BELOW the text;
          the chapter and controls ride the top layer so nothing covers them. */}
      <section className="reading-view__story diary" data-reveal={reveal.phase} style={reveal.style}>
        {/* The owner's own recreated open-spread photograph as the reading
            backdrop (public/journal-spread.png, web path). It is a decorative
            surface BELOW the text (pointer-events:none, z-index 0); the two text
            columns get a paper scrim so ink stays AA over the warm paper. */}
        <img
          className="diary__backdrop"
          src="/journal-spread.png"
          alt="An open journal spread: two warm aged-paper pages bordered in gold, bound by a gilt coil down the centre — the page your story is written onto."
          aria-hidden="true"
          width={1200}
          height={675}
          decoding="async"
        />
        <div className="diary__grain" aria-hidden="true" />
        <div className="diary__soak" aria-hidden="true" />
        <div className="diary__shimmer" aria-hidden="true" />

        {/* Text alternative for the soak level — never colour alone. */}
        <p className="visually-hidden" aria-live="polite">
          {`The diary is ${reveal.soak.label} (level ${intensity}).`}
        </p>

        {/* The open TWO-PAGE SPREAD: left page = the visitor's own raw entry
            (static), a gilt wire-o coil down the centre gutter, right page =
            the accumulating horror story. On phone this collapses to the single
            story column (see app.css). */}
        <div className="diary__page">
          {/* LEFT page — the plain day the visitor wrote, beside its rewrite. */}
          <div className="diary__col diary__col--entry">
            <h3 className="diary__page-label">Your entry</h3>
            <p className="diary__entry-text">{entry?.trim() || 'Dear diary…'}</p>
          </div>

          {/* CENTRE — the gilt wire-o coil in its own gutter track. Decorative. */}
          <div className="diary__coil" aria-hidden="true" />

          {/* RIGHT page — the written horror story; the self-scroll is confined
              to this column so nothing clips and the page never jumps. */}
          <div className="diary__col diary__col--story">
            {source && (
              <p className="reading-view__meta">
                <Badge tone={source === 'bank' ? 'glow' : 'neutral'}>{SOURCE_LABEL[source]}</Badge>
                {note && <span className="reading-view__note">{note}</span>}
              </p>
            )}
            <h2 className="reading-view__title">{timeline.title}</h2>
            <div className="reading-view__diary">
              <DiaryWriter
                beats={timeline.beats}
                activeIndex={pb.index}
                revealedLines={pb.revealedLines}
                isSurprise={pb.isSurprise}
                reducedMotion={pb.reducedMotion}
              />
              <div ref={diaryEndRef} aria-hidden="true" />
            </div>
            <PlaybackControls
              isPlaying={pb.isPlaying}
              atEnd={pb.atEnd}
              index={pb.index}
              total={pb.total}
              onPlay={pb.play}
              onPause={pb.pause}
              onSkip={pb.skip}
            />
          </div>
        </div>

        <PersonaDrawer thoughts={pb.beat?.thoughts ?? []} />
      </section>
    </div>
  );
}
