/**
 * Reading view: the story playing out beside/above the school map. It owns the
 * playback hook for the given timeline and composes the diary writer, the map
 * (with the active beat's effects), the thought layer and the controls. No
 * story logic beyond wiring the hook's output to presentational components.
 *
 * Layout: the map sits on the lower layer; diary text and controls on the upper
 * layer (z-index tokens + app.css grid). The data-intensity attribute drives the
 * atmosphere palette tokens.
 */

import { useEffect, useRef } from 'react';
import type { Intensity, Timeline } from '../shared/timeline';
import { useStoryPlayback } from '../playback/useStoryPlayback';
import { useDiaryReveal } from '../playback/useDiaryReveal';
import { DiaryWriter } from '../playback/DiaryWriter';
import { PersonaDrawer } from '../playback/PersonaDrawer';
import { PlaybackControls } from '../playback/PlaybackControls';
import { ThoughtLayer } from '../playback/ThoughtLayer';
import { SchoolMap } from '../map/SchoolMap';
import { getWeatherVisual } from '../assets/assetSource';
import { Badge } from './Badge';
import type { StorySource } from '../data/storyApi';

interface ReadingViewProps {
  timeline: Timeline;
  intensity: Intensity;
  /** Which mode produced this story (badge). Carried outside the Timeline. */
  source?: StorySource;
  /** In-theme note explaining an approximate Story-Bank match, if any. */
  note?: string;
}

const SOURCE_LABEL: Record<StorySource, string> = {
  live: 'Live AI',
  bank: 'Story Bank',
};

export function ReadingView({ timeline, intensity, source, note }: ReadingViewProps) {
  const pb = useStoryPlayback(timeline);
  const reveal = useDiaryReveal(intensity, pb.reducedMotion);
  const Weather = getWeatherVisual();
  const activeEffects = pb.beat?.mapEffects ?? [];
  const activeThoughts = pb.isSurprise || pb.revealedLines >= (pb.beat?.diaryLines.length ?? 0)
    ? pb.beat?.thoughts ?? []
    : [];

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
      <section
        className="reading-view__story diary"
        data-reveal={reveal.phase}
        style={reveal.style}
      >
        <div className="diary__grain" aria-hidden="true" />
        <div className="diary__binding" aria-hidden="true" />
        <div className="diary__soak" aria-hidden="true" />
        <div className="diary__shimmer" aria-hidden="true" />

        {/* Text alternative for the soak level — never colour alone. */}
        <p className="visually-hidden" aria-live="polite">
          {`The diary is ${reveal.soak.label} (level ${intensity}).`}
        </p>

        <div className="diary__page">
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

        <PersonaDrawer thoughts={pb.beat?.thoughts ?? []} />
      </section>

      <div className="reading-view__map">
        <div className="map-stage">
          {/* Weather: the lowest, intensity-driven atmosphere layer, behind the
              school map. Decorative only (pointer-events none in CSS). */}
          <div className="weather-layer" aria-hidden="false">
            <Weather intensity={intensity} />
          </div>
          <SchoolMap
            intensity={intensity}
            mapEffects={activeEffects}
            affectedCharacterIds={timeline.affectedCharacterIds}
          />
          <ThoughtLayer thoughts={activeThoughts} />
        </div>
        {/* creeping red vignette scaled by intensity (pointer-events none in CSS) */}
        <div className="vignette" aria-hidden="true" />
      </div>
    </div>
  );
}
