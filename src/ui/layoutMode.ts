/**
 * The screen's two modes, like a game HUD (brief 01h). The ONE place the app's
 * phase maps to a mode:
 *   write — before a story (empty), or when the diary could not write one
 *           (error, offline): the write card sits beside the book.
 *   play  — while a story loads, plays, and after it ends: the write card
 *           steps aside for the thoughts panel and the map gets the stage.
 * The visitor can always get back to writing with one click ("Write another
 * entry"); App holds that choice and overrides this mapping until the next story.
 */

export type LayoutMode = 'write' | 'play';

export type PhaseKind = 'empty' | 'loading' | 'offline' | 'error' | 'playing';

export function modeForPhase(kind: PhaseKind): LayoutMode {
  return kind === 'loading' || kind === 'playing' ? 'play' : 'write';
}

/**
 * THE DRAWERS (brief 02c): on the stage the cards live in two edge drawers,
 * like a game HUD, and each mode opens the one drawer that covers the page it
 * does NOT need:
 *   write — the right page is blank, so the WRITE drawer opens over it; the
 *           left drawer (school map + thoughts, Story Bank) stays closed.
 *   play  — the story writes on the right page, so the write drawer closes and
 *           the SCHOOL drawer opens over the left page, the map in view.
 *   error / offline — the diary could not write: both drawers start closed so
 *           the message on the book is the one thing in view; the write
 *           handle still opens the write card.
 * The ONE place the default is decided; the visitor's own open/close holds
 * until this default next changes (AppShell, keyed on drawerKey).
 */
export type LeftDrawer = 'school' | 'bank' | null;
export type RightDrawer = 'write' | null;

export interface Drawers {
  left: LeftDrawer;
  right: RightDrawer;
}

/** The diary could not write a story: the book's message is the focus. */
function isQuiet(phase?: PhaseKind): boolean {
  return phase === 'error' || phase === 'offline';
}

export function drawersFor(mode: LayoutMode, phase?: PhaseKind): Drawers {
  if (isQuiet(phase)) return { left: null, right: null };
  return mode === 'write' ? { left: null, right: 'write' } : { left: 'school', right: null };
}

/**
 * A saved log loaded from the Story Bank (brief 05b): like loading a save in a
 * game, the menu closes and the visitor lands in the story, both pages in
 * view. No drawer opens on its own after that (not the School drawer either)
 * until the visitor opens one, or the mode/phase key next changes (e.g. "Write
 * another entry"). Every other drawer rule above stays as it is.
 */
export const LOADED_LOG_DRAWERS: Drawers = { left: null, right: null };

/** What the default depends on: when it changes, the visitor's choice resets
 *  (so "Try again" after an error reopens the write card). A change between
 *  loading and playing keeps the choice. */
export function drawerKey(mode: LayoutMode, phase?: PhaseKind): string {
  return `${mode}:${isQuiet(phase) ? 'quiet' : 'open'}`;
}
