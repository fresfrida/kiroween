/**
 * Registers the service worker with vite-plugin-pwa's own API (autoUpdate) so
 * a visitor gets the newest version (brief 01j item 17): when a new worker
 * activates over an old one, the page reloads ONCE into it, but only if that
 * loses nothing the visitor did (reloadGuard.ts decides). Production only
 * (main.tsx).
 */

import { registerSW } from 'virtual:pwa-register';
import { shouldReloadForUpdate } from './reloadGuard';

const memory = new Map<string, string>();
const fallbackStore = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };

export function startUpdates(): void {
  registerSW({
    immediate: true,
    onNeedReload() {
      let store: Pick<Storage, 'getItem' | 'setItem'> = fallbackStore;
      try {
        store = window.sessionStorage;
      } catch {
        // sessionStorage blocked: the in-memory store still stops a loop in this page.
      }
      if (shouldReloadForUpdate(document, store, Date.now())) window.location.reload();
    },
  });
}
