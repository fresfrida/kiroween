import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeroBook } from './HeroBook';

/**
 * The safety contract: by default (flag unset, and in jsdom with no WebGL) the
 * HeroBook renders the existing 2D hero and NEVER mounts the 3D book. This is
 * the default/production path, so it must be the plain 2D cover image.
 */
describe('HeroBook (default/safe path)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('renders the 2D cover hero when the flag is OFF', () => {
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '');
    render(<HeroBook />);
    // The 2D hero's cover image is present (its alt text names the shut diary).
    const img = screen.getByRole('img', { name: /spiral-bound diary/i });
    expect(img).toBeInTheDocument();
    expect(img.getAttribute('src')).toMatch(/journal-cover\.png$/);
    // The invitation copy is present for everyone + assistive tech.
    expect(screen.getByText(/Dear diary/i)).toBeInTheDocument();
  });

  it('still renders the 2D hero when the flag is ON but the device is not viable', () => {
    // Flag ON, but jsdom has no WebGL, so can3dBookRun() is false -> 2D hero.
    vi.stubEnv('VITE_ENABLE_3D_BOOK', '1');
    render(<HeroBook />);
    expect(screen.getByRole('img', { name: /spiral-bound diary/i })).toBeInTheDocument();
  });
});
