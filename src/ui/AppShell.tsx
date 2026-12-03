/**
 * The page shell — NORMAL DOCUMENT FLOW, no fixed/floating layers.
 *
 * The owner's layout rule (R16, kept in R17): nothing overlaps. Every region is
 * a block in a CSS grid — never `position:fixed`/`absolute` for the wordmark,
 * map, book or form. The R17 order puts the OPEN BOOK first: it is the hero.
 *
 *   <header>  .page-header  — only the small "My Horror Diary" wordmark (the h1).
 *   <main>    .page-main    — a grid with named areas:
 *     .region-story  — the DIARY (the open spiral two-page book) — the hero.
 *     .region-write  — the compose FORM (mode toggle + entry + intensity + submit).
 *     .region-map    — the required 6-character school MAP.
 *     .region-bank   — the Story Bank shelf (history).
 *
 * Wide (>=1100 wide AND >=640 tall): map | BOOK | write, bank across the bottom.
 * Without a map (VITE_SHOW_SCHOOL_MAP off, so no `aside`): the map region is
 * left out; wide is BOOK | write with the book centred, one column is
 * book -> write -> bank.
 * Narrower or shorter: one column, book -> write -> map -> bank (the DOM order,
 * so screen readers and phones read the book first, then the form). A soft
 * full-bleed background sits on the lowest layer (`position:fixed; z-index:-1`)
 * purely as decoration; it never participates in flow, so it covers nothing.
 * `data-intensity` + `--soak` ride the shell so the scene + map curdle together
 * as the dial turns.
 */

import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { Intensity } from '../shared/timeline';

interface AppShellProps {
  write: ReactNode;
  stage: ReactNode;
  /** The book region, so the app can scroll it into view after a submit. */
  stageRef?: RefObject<HTMLElement>;
  /** The school map; omitted when the map feature is off. */
  aside?: ReactNode;
  history: ReactNode;
  /** The level the page reflects now (the dial before submit; the story after). */
  intensity: Intensity;
  /** The 0..1 soak the scene + map curdle to (shared diarySoak). */
  soak: number;
}

export function AppShell({ write, stage, stageRef, aside, history, intensity, soak }: AppShellProps) {
  const shellStyle = { '--soak': String(soak) } as CSSProperties;
  return (
    <div className="app-shell" data-intensity={intensity} style={shellStyle} id="top">
      {/* Decoration only: a soft full-bleed backdrop on the lowest layer. It is
          `position:fixed; z-index:-1; pointer-events:none`, so it is OUTSIDE the
          document flow and covers no content. If the art fails to load the CSS
          fallback band shows. */}
      <div className="page-bg" aria-hidden="true">
        <img className="page-bg__art" src="/journal-cover.png" alt="" aria-hidden="true" decoding="async" />
        <span className="page-bg__scrim" />
        <span className="page-bg__soak" />
      </div>

      {/* The wordmark is the page's one h1; the book below is the hero. */}
      <header className="page-header">
        <h1 className="page-header__title">
          <a className="page-header__brand" href="#top">
            My Horror Diary
          </a>
        </h1>
      </header>

      <main className={aside ? 'page-main' : 'page-main page-main--no-map'}>
        {/* BOOK — the open diary, the hero, first in reading order. */}
        <section className="region region-story" aria-label="The diary" ref={stageRef}>
          {stage}
        </section>

        {/* WRITE — the compose form: beside the book when wide, under it when not. */}
        <section className="region region-write" aria-label="Write tonight's entry">
          {write}
        </section>

        {/* MAP — the school map, on the other side of the book when wide. */}
        {aside && (
          <section className="region region-map" aria-label="School map">
            {aside}
          </section>
        )}

        {/* STORY BANK — past entries shelf, across the bottom. */}
        <section className="region region-bank" aria-label="Story bank">
          {history}
        </section>
      </main>
    </div>
  );
}
