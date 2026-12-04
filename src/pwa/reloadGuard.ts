/**
 * The ONE place that decides whether a new version may reload the page (brief
 * 01j item 17). When a new service worker takes over, the page reloads into the
 * new version only if that cannot cost the visitor anything:
 *  - the visitor is on the idle title screen (the intro before "Enter here"), or
 *  - nothing is typed in the entry and no story is loading or in the book.
 * The intro is BUSY once the visitor clicks "Enter here" (the opening video, its
 * hand-off and fade): no reload then, or the video is cut off mid-play and the
 * title screen comes back (brief 09).
 * Otherwise the reload is skipped; the next visit opens the new version.
 * And never twice within RELOAD_WINDOW_MS, so a broken deploy cannot loop.
 */

export const RELOAD_KEY = 'mhd.sw-reload-at';
/** No second update reload within this long of the last one. */
export const RELOAD_WINDOW_MS = 10_000;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface VisitorState {
  /** The idle title screen is showing (the intro before "Enter here"). */
  onIntro: boolean;
  /** The intro is past "Enter here": the video plays, hands off or fades. */
  introBusy: boolean;
  /** What is typed in the entry box. */
  draft: string;
  /** The book's status (ReadingView data-status), or null before the app mounts. */
  story: string | null;
}

/** Book states that hold the visitor's work: a story on its way or in the book. */
const BUSY = new Set(['loading', 'bank-loading', 'playing']);

/** True when a reload would lose nothing the visitor did. */
export function visitorIsIdle(s: VisitorState): boolean {
  if (s.introBusy) return false;
  if (s.onIntro) return true;
  return s.draft.trim() === '' && !(s.story && BUSY.has(s.story));
}

/** Reads the visitor's state from the page. */
export function readVisitorState(doc: Document): VisitorState {
  const view = doc.querySelector<HTMLElement>('.reading-view');
  const entry = doc.querySelector<HTMLTextAreaElement>('#entry');
  const intro = doc.querySelector<HTMLElement>('.intro');
  const introIdle = !!intro && (intro.dataset.phase ?? 'idle') === 'idle';
  return {
    onIntro: introIdle && !view,
    introBusy: !!intro && !introIdle,
    draft: entry?.value ?? '',
    story: view?.dataset.status ?? null,
  };
}

/**
 * True (and remembers the time) if the page may reload now for an update;
 * false if it already reloaded for one within RELOAD_WINDOW_MS.
 */
export function claimUpdateReload(store: Store, now: number): boolean {
  const last = Number(store.getItem(RELOAD_KEY) ?? 0);
  if (last && now - last >= 0 && now - last < RELOAD_WINDOW_MS) return false;
  store.setItem(RELOAD_KEY, String(now));
  return true;
}

/** The whole decision: the visitor is idle AND no update reload just happened. */
export function shouldReloadForUpdate(doc: Document, store: Store, now: number): boolean {
  return visitorIsIdle(readVisitorState(doc)) && claimUpdateReload(store, now);
}
