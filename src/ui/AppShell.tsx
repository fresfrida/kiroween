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
 *
 * MODES (brief 01h, `data-mode` on the shell; layoutMode.ts maps phase -> mode):
 *   write — the write card beside the book (as above).
 *   play  — the write card steps aside: on wide its column shows the THOUGHTS
 *           PANEL (`thoughts`); on one column the region shows only the panel's
 *           "Write another entry" button and moves below the map. The write card
 *           stays MOUNTED (hidden), so the form keeps what the visitor typed.
 *
 * THE STAGE (brief 01i): on a landscape window the header + main are laid
 * out on ONE fixed 1440 x 810 design canvas (`.stage`, fixed design px) that is
 * scaled as a whole to fit the window (useStageScale.ts, the one place), so the
 * composition is the same on every desktop. `data-layout="stage"` switches the
 * stage rules on; portrait -> `data-layout="flow"`, the one-column flow above.
 * The design units ride the stage as --vw/--vh (1% of the canvas), so every
 * token sized in vw/vh resolves to fixed design px inside it.
 *
 * CINEMATIC BOOK (brief 02, reverses "nothing overlaps" FOR THE STAGE ONLY): on
 * the stage the open book is the full-bleed scene (the whole 1440 x 810) and the
 * wordmark, map, Story Bank and write card float OVER it as glass cards on one
 * fixed grid (app.css, "THE STAGE GRID"); the diary's words stay clear of the
 * cards. The backdrop outside the stage shows the same open book, blurred, so
 * the bands around a non-16:9 stage continue the desk. The flow is unchanged.
 */

import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { Intensity } from '../shared/timeline';
import type { LayoutMode } from './layoutMode';
import { DIARY_DESIGN_PX, STAGE, StageLayoutContext, UI_TEXT_MIN_DESIGN_PX, useStageScale } from './useStageScale';

/** The backdrop art: on the stage the open book itself (blurred in CSS, so the
 *  bands around a non-16:9 stage continue the desk); the flow keeps the closed
 *  diary. */
const STAGE_BACKDROP = '/journal-open.webp';
const FLOW_BACKDROP = '/journal-cover.png';

interface AppShellProps {
  write: ReactNode;
  /** The thoughts panel, shown in the write column in play mode. */
  thoughts?: ReactNode;
  /** write: the write card beside the book; play: the thoughts panel instead. */
  mode?: LayoutMode;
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

export function AppShell({ write, thoughts, mode = 'write', stage, stageRef, aside, history, intensity, soak }: AppShellProps) {
  const shellStyle = { '--soak': String(soak) } as CSSProperties;
  const fit = useStageScale();
  // Same element in both layouts (only its class/style change), so nothing
  // inside remounts when the window crosses the threshold.
  const stageStyle = (
    fit.on
      ? {
          width: STAGE.width,
          height: STAGE.height,
          '--stage-scale': String(fit.scale),
          '--vw': `${STAGE.width / 100}px`,
          '--vh': `${STAGE.height / 100}px`,
          '--dvh': `${STAGE.height / 100}px`,
          '--stage-diary': `${DIARY_DESIGN_PX}px`,
          '--stage-text-min': `${UI_TEXT_MIN_DESIGN_PX}px`,
        }
      : undefined
  ) as CSSProperties | undefined;
  return (
    <div
      className="app-shell"
      data-intensity={intensity}
      data-mode={mode}
      data-layout={fit.on ? 'stage' : 'flow'}
      style={shellStyle}
      id="top"
    >
      {/* Decoration only: a soft full-bleed backdrop on the lowest layer. It is
          `position:fixed; z-index:-1; pointer-events:none`, so it is OUTSIDE the
          document flow and covers no content. If the art fails to load the CSS
          fallback band shows. */}
      <div className="page-bg" aria-hidden="true">
        <img className="page-bg__art" src={fit.on ? STAGE_BACKDROP : FLOW_BACKDROP} alt="" aria-hidden="true" decoding="async" />
        <span className="page-bg__scrim" />
        <span className="page-bg__soak" />
      </div>

      <div className={fit.on ? 'stage' : 'stage-flow'} style={stageStyle}>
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

        {/* WRITE — the compose form: beside the book when wide, under it when not.
            PLAY mode: the thoughts panel takes its place; the form stays mounted. */}
        <section
          className="region region-write"
          aria-label={mode === 'play' ? 'Their thoughts' : "Write tonight's entry"}
        >
          {mode === 'play' && thoughts}
          <div className="write-card" hidden={mode === 'play'}>
            {write}
          </div>
        </section>

        {/* MAP — the school map, on the other side of the book when wide. */}
        {aside && (
          <section className="region region-map" aria-label="School map">
            {aside}
          </section>
        )}

        {/* STORY BANK — on the stage the left rail's card under the map (the
            list inline); in the flow the pill + panel. It reads the layout
            from StageLayoutContext. */}
        <section className="region region-bank" aria-label="Story bank">
          <StageLayoutContext.Provider value={fit.on}>{history}</StageLayoutContext.Provider>
        </section>
      </main>
      </div>
    </div>
  );
}
