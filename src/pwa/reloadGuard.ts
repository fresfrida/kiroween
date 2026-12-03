/**
 * The one guard against an update-reload loop (brief 01j item 17). When a new
 * service worker takes over, the page reloads ONCE into the new version; a
 * second reload within the window is refused, so a broken deploy can never spin
 * the page.
 */

export const RELOAD_KEY = 'mhd.sw-reload-at';
/** No second update reload within this long of the last one. */
export const RELOAD_WINDOW_MS = 10_000;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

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
