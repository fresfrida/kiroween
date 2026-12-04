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

import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import type { Intensity } from '../shared/timeline';
import { drawerKey, drawersFor, LOADED_LOG_DRAWERS, type Drawers, type LayoutMode, type LeftDrawer, type PhaseKind } from './layoutMode';
import { DIARY_DESIGN_PX, EntrySlotContext, STAGE, StageLayoutContext, UI_TEXT_MIN_DESIGN_PX, useStageScale } from './useStageScale';

/** The backdrop art: on the stage the open book itself (blurred in CSS, so the
 *  bands around a non-16:9 stage continue the desk); the flow keeps the closed
 *  diary. */
const STAGE_BACKDROP = '/journal-open.webp';
const FLOW_BACKDROP = '/journal-cover.png';

interface AppShellProps {
  write: ReactNode;
  /** The thoughts panel: in play mode, under the map in the School drawer on
   *  the stage; in the write column's place in the flow. */
  thoughts?: ReactNode;
  /** write: the write card is up; play: the story plays (drawersFor, the flow). */
  mode?: LayoutMode;
  /** The app's phase: error and offline start with both drawers closed. */
  phase?: PhaseKind;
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
  /** "Write another entry" (App's override): the write handle in play mode. */
  onWriteAgain?(): void;
  /** The write handle is disabled while a story is being written. */
  writeAgainDisabled?: boolean;
  /** Changes each time the visitor loads a saved log from the Story Bank
   *  (brief 05b): the drawers close (LOADED_LOG_DRAWERS). */
  loadedLog?: string;
}

/** Handle copy. "Write another entry" is the existing action; "School" and
 *  "Story Bank" are brief 02c's; "Write an entry" is the Owner's (brief 02e),
 *  also the write region's name. */
const HANDLE = {
  school: 'School',
  bank: 'Story Bank',
  write: 'Write an entry',
  writeAgain: 'Write another entry',
} as const;
/** The left drawer's own close (the Owner's words, brief 02f; TENTATIVE casing). */
const BACK = 'Back to the story';

export function AppShell({
  write,
  thoughts,
  mode = 'write',
  phase,
  stage,
  stageRef,
  aside,
  history,
  intensity,
  soak,
  onWriteAgain,
  writeAgainDisabled = false,
  loadedLog,
}: AppShellProps) {
  const shellStyle = { '--soak': String(soak) } as CSSProperties;
  const fit = useStageScale();
  // THE DRAWERS (stage only): the default (drawersFor, the one rule) until the
  // visitor opens or closes one; their choice holds until the default's key
  // (mode, and whether the phase is error/offline) next changes.
  const key = drawerKey(mode, phase);
  const [choice, setChoice] = useState<{ key: string; drawers: Drawers } | null>(null);
  // A key change drops the choice, so an old one never comes back when the
  // same mode returns later (React's reset-state-on-prop-change pattern).
  if (choice && choice.key !== key) setChoice(null);
  // A loaded log (brief 05b) closes the drawers for the key it landed in; the
  // visitor opening a drawer, or the next key change, ends it.
  const [seenLog, setSeenLog] = useState(loadedLog);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (loadedLog !== seenLog) {
    setSeenLog(loadedLog);
    setLoaded(loadedLog === undefined ? null : key);
    setChoice(null);
  }
  if (loaded !== null && loaded !== key) setLoaded(null);
  const drawers = loaded === key ? LOADED_LOG_DRAWERS : choice && choice.key === key ? choice.drawers : drawersFor(mode, phase);
  const setDrawers = (next: Drawers) => {
    setLoaded(null);
    setChoice({ key, drawers: next });
  };
  const toggleLeft = (panel: Exclude<LeftDrawer, null>) =>
    setDrawers({ ...drawers, left: drawers.left === panel ? null : panel });
  const toggleWrite = () => setDrawers({ ...drawers, right: drawers.right ? null : 'write' });
  const handleRefs = {
    school: useRef<HTMLButtonElement>(null),
    bank: useRef<HTMLButtonElement>(null),
    write: useRef<HTMLButtonElement>(null),
  };
  // Esc closes the drawer the focus is in (or whose handle has focus) and
  // returns focus to its handle. The drawers are not modal.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!fit.on || e.key !== 'Escape' || !(e.target instanceof Element)) return;
    const side = e.target.closest('[data-side]')?.getAttribute('data-side');
    if (side === 'left' && drawers.left) {
      const handle = handleRefs[drawers.left].current;
      setDrawers({ ...drawers, left: null });
      handle?.focus();
    } else if (side === 'right' && drawers.right) {
      setDrawers({ ...drawers, right: null });
      handleRefs.write.current?.focus();
    }
  };
  // "Back to the story" (brief 02f item 1): an explicit close at the top of
  // each open left panel, for visitors who do not know the handle closes it.
  // Focus returns to that panel's handle, as with Esc.
  const closeLeft = () => {
    if (!drawers.left) return;
    const handle = handleRefs[drawers.left].current;
    setDrawers({ ...drawers, left: null });
    handle?.focus();
  };
  const backButton = (panel: Exclude<LeftDrawer, null>) =>
    fit.on && drawers.left === panel ? (
      <button type="button" className="drawer-back" onClick={closeLeft}>
        <span className="drawer-back__chevron" aria-hidden="true">‹</span>
        {BACK}
      </button>
    ) : null;
  // The open handle shows a small "×" so it reads as its panel's close.
  const handleLabel = (label: string, open: boolean) => (
    <>
      {label}
      {open && (
        <span className="drawer-handle__x" aria-hidden="true">
          ×
        </span>
      )}
    </>
  );
  // On the stage the thoughts join the map in the School drawer; in the flow
  // they take the write column's place, as before.
  const schoolPanel = fit.on && (aside || mode === 'play');
  // WRITE ON THE PAGE (brief 02d): the left page's slot for the entry text box.
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  const writeOnPage = fit.on && mode === 'write';
  const entrySlot = useMemo(() => ({ active: writeOnPage, el: slotEl, setEl: setSlotEl }), [writeOnPage, slotEl]);
  const drawerState = (open: boolean) => (fit.on ? (open ? 'open' : 'closed') : undefined);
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

      <div className={fit.on ? 'stage' : 'stage-flow'} style={stageStyle} onKeyDown={onKeyDown}>
      <StageLayoutContext.Provider value={fit.on}>
      <EntrySlotContext.Provider value={entrySlot}>
      {/* The wordmark is the page's one h1. On the stage it is visually hidden
          (brief 02c): the landing and the closed cover carry the name, and the
          play screen is the book. The flow keeps it visible. */}
      <header className={fit.on ? 'page-header visually-hidden' : 'page-header'}>
        <h1 className="page-header__title">
          <a className="page-header__brand" href="#top">
            My Horror Diary
          </a>
        </h1>
      </header>

      {/* THE HANDLES (stage only): tabs on each drawer's inner edge. Each opens
          its drawer; the open panel's handle closes it. */}
      {fit.on && (
        <>
          <div className="drawer-handles drawer-handles--left" data-side="left" data-drawer={drawerState(drawers.left !== null)}>
            {schoolPanel && (
              <button
                type="button"
                className="drawer-handle"
                ref={handleRefs.school}
                aria-expanded={drawers.left === 'school'}
                aria-controls="drawer-school"
                onClick={() => toggleLeft('school')}
              >
                {handleLabel(HANDLE.school, drawers.left === 'school')}
              </button>
            )}
            <button
              type="button"
              className="drawer-handle"
              ref={handleRefs.bank}
              aria-expanded={drawers.left === 'bank'}
              aria-controls="drawer-bank"
              onClick={() => toggleLeft('bank')}
            >
              {handleLabel(HANDLE.bank, drawers.left === 'bank')}
            </button>
          </div>
          <div className="drawer-handles drawer-handles--right" data-side="right" data-drawer={drawerState(drawers.right !== null)}>
            {mode === 'play' && onWriteAgain ? (
              <button
                type="button"
                className="drawer-handle"
                ref={handleRefs.write}
                aria-expanded={false}
                aria-controls="drawer-write"
                disabled={writeAgainDisabled}
                onClick={onWriteAgain}
              >
                {HANDLE.writeAgain}
              </button>
            ) : (
              <button
                type="button"
                className="drawer-handle"
                ref={handleRefs.write}
                aria-expanded={drawers.right === 'write'}
                aria-controls="drawer-write"
                onClick={toggleWrite}
              >
                {HANDLE.write}
              </button>
            )}
          </div>
        </>
      )}

      <main className={aside ? 'page-main' : 'page-main page-main--no-map'}>
        {/* BOOK — the open diary, the hero, first in reading order. */}
        <section className="region region-story" aria-label="The diary" ref={stageRef}>
          {stage}
        </section>

        {/* WRITE — the compose form. Stage: the right drawer. Flow: under the
            book; in PLAY mode the thoughts panel takes its place. The form
            stays mounted either way, so the entry text is never lost. */}
        <section
          id="drawer-write"
          className="region region-write"
          data-side="right"
          data-drawer={drawerState(drawers.right === 'write')}
          aria-label={mode === 'play' && !fit.on ? 'Their thoughts' : 'Write an entry'}
        >
          {mode === 'play' && !fit.on && thoughts}
          <div className="write-card" hidden={mode === 'play'}>
            {write}
          </div>
        </section>

        {/* SCHOOL — the map (and on the stage, the thoughts in play mode):
            the left drawer's School panel on the stage. */}
        {(aside || schoolPanel) && (
          <section
            id="drawer-school"
            className="region region-map"
            data-side="left"
            data-drawer={drawerState(drawers.left === 'school')}
            aria-label={aside ? 'School map' : 'Their thoughts'}
          >
            {backButton('school')}
            {aside}
            {schoolPanel && mode === 'play' && thoughts}
          </section>
        )}

        {/* STORY BANK — on the stage the left drawer's Story Bank panel (the
            list inline); in the flow the pill + panel. It reads the layout
            from StageLayoutContext (provided round the whole stage above). */}
        <section
          id="drawer-bank"
          className="region region-bank"
          data-side="left"
          data-drawer={drawerState(drawers.left === 'bank')}
          aria-label="Story bank"
        >
          {backButton('bank')}
          {history}
        </section>
      </main>
      </EntrySlotContext.Provider>
      </StageLayoutContext.Provider>
      </div>
    </div>
  );
}
