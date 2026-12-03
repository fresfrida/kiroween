/**
 * Registers the service worker with vite-plugin-pwa's own API (autoUpdate) so
 * a visitor always runs the newest version (brief 01j item 17): when a new
 * worker activates over an old one, the page reloads ONCE into it. The loop
 * guard is reloadGuard.ts. Production only (main.tsx).
 */

import { registerSW } from 'virtual:pwa-register';
import { claimUpdateReload } from './reloadGuard';

export function startUpdates(): void {
  registerSW({
    immediate: true,
    onNeedReload() {
      let ok = true;
      try {
        ok = claimUpdateReload(window.sessionStorage, Date.now());
      } catch {
        // sessionStorage blocked: reload anyway (the plugin's default).
      }
      if (ok) window.location.reload();
    },
  });
}
