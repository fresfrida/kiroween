/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/*
 * Deploy base — the ONE place the hosting base path lives.
 *
 * DECIDED (R3-A steering): this app ships to Vercel at the ROOT, so the base is
 * '/'. It is still env-driven so a future move to a sub-path is a one-line
 * config change in ONE place: set `PAGES_BASE` and the Vite base, the PWA
 * manifest `start_url`/`scope` and the service-worker `scope` all follow.
 *
 * This reuses the same `PAGES_BASE` pattern as the separate proto-preview
 * (GitHub Pages at '/kiroween/'); for THIS app on Vercel it stays unset -> '/'.
 *
 * NOTE: `PAGES_BASE` is a build base path, NOT an LLM secret. The tech-steering
 * VITE_ ban is specifically about LLM_* vars (which would leak the key into the
 * bundle). A public base path is safe to inline; the LLM key is never read here.
 */
const BASE = process.env.PAGES_BASE ?? '/';

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  build: {
    rollupOptions: {
      output: {
        // Keep Three.js in its OWN chunk, always, so it is never merged into the
        // main entry bundle. Combined with the dynamic import() of the 3D book
        // (HeroBook -> lazy Book3D), the browser fetches this chunk ONLY when the
        // 3D flag is on AND the device is viable; the default 2D path never
        // requests it, so the main bundle does not carry the Three.js cost.
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered from the app with the plugin's own API (src/pwa/
      // registerUpdates.ts), which reloads the page once when a new version
      // takes over; so no separate registerSW.js script is injected.
      injectRegister: false,
      // Precache the built app SHELL only (JS/CSS/HTML/icons). The story API is
      // explicitly NOT cached here and gets NO runtime caching rule below, so
      // the service worker never holds /api/story or any value it returns.
      workbox: {
        // App-shell assets only — JS/CSS/HTML/icons AND the self-hosted
        // variable fonts (woff2). The fonts are part of the shell (the gilt
        // title, toy labels and diary ink), so precaching them keeps the shell
        // whole offline. The story API is still NEVER cached (denylist below +
        // no runtime rule), so no key or story response is ever held.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2,webmanifest}'],
        // A new version takes over at once (01j): the waiting worker activates
        // and claims open pages; registerUpdates.ts then reloads them once.
        // (Set here because injectRegister is false, so the plugin does not.)
        skipWaiting: true,
        clientsClaim: true,
        // Belt-and-braces: never let a navigation fallback or any route serve
        // /api/* from the cache. Story generation stays strictly online-only.
        navigateFallbackDenylist: [/^\/api\//],
        // No runtimeCaching entry for /api/story (or anything) — absence is the
        // guarantee: with no matching route, fetches go to the network, never
        // the cache. Documented so a later edit does not add an /api rule.
        runtimeCaching: [],
      },
      // The app shell works offline (history is read from localStorage); story
      // generation needs the network and shows the offline state when down.
      manifest: {
        name: 'My Horror Diary',
        short_name: 'Horror Diary',
        description:
          'Write an ordinary school-day diary; a cast of school characters turns it into horror.',
        // start_url and scope follow the deploy base (root on Vercel).
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        // Orientation is intentionally NOT locked (design steering): the app
        // works in portrait and landscape, so we omit the `orientation` field.
        background_color: '#0c0a12',
        theme_color: '#0c0a12',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
