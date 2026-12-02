/**
 * THROWAWAY clickable preview for "My Horror Diary".
 *
 * Lets the owner feel the shape of the app now: type a journal entry, pick an
 * intensity, hit submit, and step through a canned story playing beat by beat
 * beside a simple school map. There is NO LLM, NO server route, NO key, NO PWA
 * here — the story comes from `getSampleTimeline` (hardcoded, validated through
 * the real schema). The production flow (server call, playback hook) is R2/R3.
 */

import { useState } from 'react';
import { INTENSITY_LABELS, INTENSITY_VALUES, type Intensity, type Timeline } from '../shared/timeline';
import { getSampleTimeline } from './sampleTimelines';
import { MapGrid } from './MapGrid';

export function ProtoApp() {
  const [entry, setEntry] = useState('');
  const [intensity, setIntensity] = useState<Intensity>(3);
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [beatIndex, setBeatIndex] = useState(0);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    // No real request: load the canned, schema-validated sample for this band.
    setTimeline(getSampleTimeline(intensity));
    setBeatIndex(0);
  }

  const activeBeat = timeline ? timeline.beats[beatIndex] : null;
  const atStart = beatIndex === 0;
  const atEnd = timeline ? beatIndex >= timeline.beats.length - 1 : true;

  return (
    <main className="proto">
      <header className="proto__header">
        <h1>My Horror Diary</h1>
        <p className="proto__tag">Clickable preview — a throwaway taste of the real build.</p>
      </header>

      <div className="proto__columns">
        <section className="proto__panel" aria-label="Journal and story">
          <form className="proto__form" onSubmit={handleSubmit}>
            <label className="proto__label" htmlFor="proto-entry">
              Your journal entry
            </label>
            <textarea
              id="proto-entry"
              className="proto__entry"
              placeholder="Dear diary..."
              value={entry}
              onChange={(event) => setEntry(event.target.value)}
              rows={4}
            />

            <fieldset className="proto__intensity">
              <legend>Intensity</legend>
              <div className="proto__intensity-row">
                {INTENSITY_VALUES.map((level) => (
                  <label key={level} className="proto__intensity-option">
                    <input
                      type="radio"
                      name="intensity"
                      value={level}
                      checked={intensity === level}
                      onChange={() => setIntensity(level)}
                    />
                    <span>{level}</span>
                  </label>
                ))}
              </div>
              <p className="proto__intensity-label">
                Level {intensity}: <strong>{INTENSITY_LABELS[intensity]}</strong>
              </p>
            </fieldset>

            <button type="submit" className="proto__submit">
              Write my horror
            </button>
          </form>

          {timeline && activeBeat && (
            <article className="proto__story" aria-live="polite">
              <h2 className="proto__story-title">{timeline.title}</h2>
              <p className="proto__beat-count">
                Scene {beatIndex + 1} of {timeline.beats.length}
              </p>
              <div className="proto__diary">
                {activeBeat.diaryLines.map((line, i) => (
                  <p key={i} className="proto__diary-line">
                    {line}
                  </p>
                ))}
                {activeBeat.surpriseLine && (
                  <p className="proto__surprise">{activeBeat.surpriseLine}</p>
                )}
              </div>
              <div className="proto__controls">
                <button
                  type="button"
                  onClick={() => setBeatIndex((i) => Math.max(0, i - 1))}
                  disabled={atStart}
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setBeatIndex((i) => Math.min(timeline.beats.length - 1, i + 1))}
                  disabled={atEnd}
                >
                  Next →
                </button>
              </div>
            </article>
          )}
        </section>

        <section className="proto__panel" aria-label="School map">
          <h2 className="proto__map-heading">The school</h2>
          <MapGrid activeBeat={activeBeat} />
          {!timeline && (
            <p className="proto__hint">
              Submit an entry to watch the story play out across the map.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
