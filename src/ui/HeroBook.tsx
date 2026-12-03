/**
 * HeroBook — the clean SEAM in the `.app-hero-slot`. It decides what the shut
 * journal looks like on the landing:
 *
 *   flag OFF (default)        -> the existing 2D hero (EmptyState), unchanged.
 *   device not viable         -> the 2D hero (no WebGL / small-low-power screen).
 *   flag ON + viable          -> the limited 3D book (lazy Three.js chunk).
 *   3D fails at runtime        -> fall back to the 2D hero (no blank canvas).
 *
 * The decision is made in an effect AFTER mount, and the Three.js module is
 * pulled with an imperative dynamic `import()` only inside that effect, reached
 * only when the flag is on AND the device is viable. The 2D path imports NOTHING
 * from three, so Three.js stays in its own chunk and the default path never
 * pays the bundle cost. Production/main is safe because the flag is OFF by
 * default.
 *
 * Horror identity holds either way: the SAME `.journal-hero__soak` curdle veil
 * (driven by the shared `--soak` on `.app-shell`) is layered OVER the hero —
 * the 3D canvas or the 2D photo — so the dial still tarnishes the scene before
 * submit. The canvas is decorative; the invitation copy carries the meaning for
 * assistive tech (text is not on the canvas, so AA contrast is unaffected).
 */

import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { EmptyState } from './states';
import { is3dBookEnabled, can3dBookRun } from '../lib/featureFlags';
import type { Book3DProps } from './Book3D';

/** Catches any render/runtime error from the 3D subtree and asks for 2D. */
class Book3DBoundary extends Component<{ onError(): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

type Status = 'deciding' | 'two-d' | 'three-d';

export function HeroBook() {
  const [status, setStatus] = useState<Status>('deciding');
  const [Book3D, setBook3D] = useState<ComponentType<Book3DProps> | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Decide at runtime: only attempt 3D when the build opts in AND the device
    // is viable. Both are runtime reads (the viability check touches WebGL/DOM),
    // so the dynamic import below is never statically eliminated.
    if (!is3dBookEnabled() || !can3dBookRun()) {
      setStatus('two-d');
      return;
    }

    // Pull the Three.js book chunk on demand. Any load failure -> the 2D hero,
    // never a blank canvas.
    import('./Book3D')
      .then((mod) => {
        if (cancelled) return;
        setBook3D(() => mod.default);
        setStatus('three-d');
      })
      .catch(() => {
        if (!cancelled) setStatus('two-d');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // While deciding, and on the 2D path, show the existing 2D hero. 'deciding'
  // lasts one tick on the client and is the server/first-paint state, so the
  // safe 2D hero is always what renders by default.
  if (status !== 'three-d' || !Book3D) {
    return <EmptyState />;
  }

  // The 3D hero reuses the hero frame + the SAME soak veil + the invitation
  // copy, so the only thing that changes vs 2D is the picture inside the frame.
  const fallBackTo2d = () => setStatus('two-d');
  return (
    <div className="state state--empty journal-hero" role="status">
      <figure className="journal-hero__frame journal-hero__frame--3d">
        <Book3DBoundary onError={fallBackTo2d}>
          <Book3D onError={fallBackTo2d} />
        </Book3DBoundary>
        {/* The intensity curdle veil — identical to the 2D hero, layered OVER
            the canvas. Decoration only; the soak value cascades from .app-shell. */}
        <span className="journal-hero__soak" aria-hidden="true" />
      </figure>
      <div className="journal-hero__invite">
        <p className="state__title">Dear diary&hellip;</p>
        <p className="state__body">
          Write an ordinary school day. Pick how dark it turns. The diary writes back.
        </p>
      </div>
    </div>
  );
}
