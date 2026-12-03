/**
 * The page shell — NORMAL DOCUMENT FLOW, no fixed/floating layers.
 *
 * The owner's layout rule (R16): nothing overlaps. Every region is a block in
 * normal flow, laid out with CSS grid/flex — never `position:fixed`/`absolute`
 * for the title, map, story or form. Reading order, top to bottom:
 *
 *   <header>  .page-header  — the wordmark + eyebrow/headline/CTA TITLE CARD,
 *                             inside the header (not floating).
 *   <main>    .page-main    — a normal grid:
 *     .region-map    — the required 6-character school MAP, LARGE and centred,
 *                      >= 60% of the content width on desktop, full width on phone.
 *                      It reads FIRST (above the story).
 *     .region-story  — the DIARY (the open spiral two-page book), centred BELOW
 *                      the map.
 *     .region-write  — the compose FORM (mode toggle + entry + intensity +
 *                      submit), in the RIGHT column on desktop, below on phone.
 *     .region-bank   — the Story Bank shelf (history), after the form.
 *
 * On phone it is one single column in the same order: header -> map -> story ->
 * form -> bank. A soft full-bleed background sits on the lowest layer
 * (`position:fixed; z-index:-1`) purely as decoration; it is inert and never
 * participates in flow, so it covers nothing. `data-intensity` + `--soak` ride
 * the shell so the scene + map curdle together as the dial turns.
 */

import type { CSSProperties, ReactNode } from 'react';
import type { Intensity } from '../shared/timeline';

interface AppShellProps {
  hero: ReactNode;
  write: ReactNode;
  stage: ReactNode;
  aside: ReactNode;
  history: ReactNode;
  /** The level the page reflects now (the dial before submit; the story after). */
  intensity: Intensity;
  /** The 0..1 soak the scene + map curdle to (shared diarySoak). */
  soak: number;
}

export function AppShell({ hero, write, stage, aside, history, intensity, soak }: AppShellProps) {
  const shellStyle = { '--soak': String(soak) } as CSSProperties;
  return (
    <div className="app-shell" data-intensity={intensity} style={shellStyle} id="top">
      {/* Decoration only: a soft full-bleed backdrop on the lowest layer. It is
          `position:fixed; z-index:-1; pointer-events:none`, so it is OUTSIDE the
          document flow and covers no content — the stage no longer floats over
          anything. If the art fails to load the CSS fallback band shows. */}
      <div className="page-bg" aria-hidden="true">
        <img className="page-bg__art" src="/journal-cover.png" alt="" aria-hidden="true" decoding="async" />
        <span className="page-bg__scrim" />
        <span className="page-bg__soak" />
      </div>

      {/* TITLE CARD — inside the header, in normal flow (not floating). */}
      <header className="page-header">
        <a className="page-header__brand" href="#top">
          My Horror Diary
        </a>
        <div className="page-header__card">{hero}</div>
      </header>

      <main className="page-main">
        {/* MAP — reads FIRST, large and centred (>=60% width on desktop). */}
        <section className="region region-map" aria-label="School map">
          {aside}
        </section>

        {/* STORY — the diary (open spiral book), centred below the map. */}
        <section className="region region-story" aria-label="The diary">
          {stage}
        </section>

        {/* WRITE — the compose form, right column on desktop, below on phone. */}
        <section className="region region-write" aria-label="Write tonight's entry">
          {write}
        </section>

        {/* STORY BANK — past entries shelf, after the form. */}
        <section className="region region-bank" aria-label="Story bank">
          {history}
        </section>
      </main>
    </div>
  );
}
