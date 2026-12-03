import { afterEach, describe, expect, it, vi } from 'vitest';
import { is3dBookEnabled, can3dBookRun, hasWebGL } from './featureFlags';

describe('is3dBookEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is OFF by default (unset)', () => {
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '');
    expect(is3dBookEnabled()).toBe(false);
  });

  it('is OFF for "0" and "false"', () => {
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '0');
    expect(is3dBookEnabled()).toBe(false);
    vi.stubEnv('VITE_ENABLE_3D_BOOK', 'false');
    expect(is3dBookEnabled()).toBe(false);
  });

  it('is ON only for "1" or "true" (case-insensitive)', () => {
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '1');
    expect(is3dBookEnabled()).toBe(true);
    vi.stubEnv('VITE_ENABLE_3D_BOOK', 'TRUE');
    expect(is3dBookEnabled()).toBe(true);
  });
});

describe('can3dBookRun', () => {
  const origW = window.innerWidth;
  const origH = window.innerHeight;

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', { value: origW, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: origH, configurable: true });
    vi.restoreAllMocks();
  });

  it('returns false on a small (phone) viewport regardless of WebGL', () => {
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
    expect(can3dBookRun()).toBe(false);
  });

  it('returns false when WebGL is unavailable on a large viewport', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
    // jsdom has no WebGL context; hasWebGL() returns false, so this is false.
    expect(hasWebGL()).toBe(false);
    expect(can3dBookRun()).toBe(false);
  });
});
