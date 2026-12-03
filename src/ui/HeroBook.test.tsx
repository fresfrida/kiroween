import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeroBook } from './HeroBook';

/**
 * The safety contract: by default (flag unset, and in jsdom with no WebGL) the
 * HeroBook renders the existing 2D empty-stage hero and NEVER mounts the 3D
 * book. This is the default/production path. (The cinematic cover art is now
 * the full-bleed hero BAND in AppShell, not this slot — the editorial re-skin —
 * so the 2D path here is the inviting empty-stage copy, which is what proves
 * the safe path rendered.)
 */
describe('HeroBook (default/safe path)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('renders the 2D empty-stage hero when the flag is OFF', () => {
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '');
    render(<HeroBook />);
    // The 2D path shows the invitation copy and NO 3D canvas.
    expect(screen.getByText(/Dear diary/i)).toBeInTheDocument();
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('still renders the 2D hero when the flag is ON but the device is not viable', () => {
    // Flag ON, but jsdom has no WebGL, so can3dBookRun() is false -> 2D hero.
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '1');
    render(<HeroBook />);
    expect(screen.getByText(/Dear diary/i)).toBeInTheDocument();
    expect(document.querySelector('canvas')).toBeNull();
  });
});
