/**
 * Client feature flags + runtime viability checks for optional, non-essential
 * UI. ONE place the flags are read so a component never reaches into
 * `import.meta.env` directly.
 *
 * The 3D book is OFF by default: production/main stays on the safe 2D hero
 * unless the build explicitly opts in. The flag is a BUILD-TIME client env var
 * (`VITE_ENABLE_3D_BOOK`) — a VITE_ prefix is allowed here ONLY because this is
 * a public, non-secret on/off toggle. No LLM/API key is ever placed behind a
 * VITE_ prefix (that would inline the secret into the browser bundle); keys stay
 * server-side. See .env.example.
 */

/**
 * Is the 3D book enabled by the build? Reads the single VITE_ flag; treats only
 * the exact strings "1" / "true" (case-insensitive) as on. Unset/empty/anything
 * else is OFF, so the default is always the 2D hero.
 */
export function is3dBookEnabled(): boolean {
  const raw = import.meta.env.VITE_ENABLE_3D_BOOK;
  if (typeof raw !== 'string') return false;
  const v = raw.trim().toLowerCase();
  return v === '1' || v === 'true';
}

/**
 * Is the school map shown? Reads the single public build flag
 * `VITE_SHOW_SCHOOL_MAP`. Default ON: only the exact strings "0" / "false"
 * (case-insensitive, trimmed) turn it off, so a missing or mistyped value keeps
 * the map. Off = the diary alone (no map region, no map effects drawn);
 * playback and saving are unchanged. Public, non-secret on/off toggle.
 */
export function isSchoolMapEnabled(): boolean {
  const raw = import.meta.env.VITE_SHOW_SCHOOL_MAP;
  if (typeof raw !== 'string') return true;
  const v = raw.trim().toLowerCase();
  return !(v === '0' || v === 'false');
}

/**
 * Can the 3D book safely RUN in this browser, right now? The flag says "the
 * build wants it"; this says "the device can take it". Both must be true before
 * we pay the lazy Three.js chunk. Conservative on purpose — any doubt returns
 * false and the caller shows the 2D hero.
 *
 * - WebGL must be available (a <canvas> with a webgl/experimental-webgl
 *   context). No WebGL -> 2D, never a blank canvas.
 * - Very small / likely low-power screens prefer the 2D hero: a heavy canvas is
 *   not worth it on a phone, and the hero must stay light there (brief). We gate
 *   on the shorter viewport side so both portrait and landscape phones fall to
 *   2D, while tablets and up get 3D.
 *
 * Note: `prefers-reduced-motion` is NOT gated here — reduced motion still allows
 * a STATIC 3D frame (no spin). The Book3D component honours it by not animating;
 * it does not force a 2D fallback. Keeping that decision in the component lets
 * the static-frame path exist.
 */
export function can3dBookRun(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  // Prefer the 2D hero on small/likely low-power screens (phones).
  const minSide = Math.min(window.innerWidth || 0, window.innerHeight || 0);
  // shortcut: 640px is the phone/tablet seam; revisit if a device-memory or
  // hardwareConcurrency signal is wanted for a finer low-power gate.
  if (minSide > 0 && minSide < 640) return false;

  return hasWebGL();
}

/** True when the browser can create a WebGL rendering context. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return gl != null;
  } catch {
    return false;
  }
}
