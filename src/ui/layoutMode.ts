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
 * The ONE place the default is decided; the visitor's own open/close holds
 * until the mode next changes (AppShell).
 */
export type LeftDrawer = 'school' | 'bank' | null;
export type RightDrawer = 'write' | null;

export interface Drawers {
  left: LeftDrawer;
  right: RightDrawer;
}

export function drawersFor(mode: LayoutMode): Drawers {
  return mode === 'write' ? { left: null, right: 'write' } : { left: 'school', right: null };
}
