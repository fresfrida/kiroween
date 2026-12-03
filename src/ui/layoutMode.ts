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
