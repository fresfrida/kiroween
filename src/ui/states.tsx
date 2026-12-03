/**
 * In-theme async state components: loading, empty, error, offline. Each has its
 * own copy from the design steering; never a blank screen or a raw error.
 */

import { Button } from './Button';
import { Card } from './Card';

export function LoadingState() {
  return (
    <Card className="state state--loading" role="status" aria-live="polite">
      <p className="state__title">the diary is writing back&hellip;</p>
      <p className="state__body">Ink is bleeding onto the page.</p>
    </Card>
  );
}

export function BankLoadingState() {
  return (
    <Card className="state state--loading" role="status" aria-live="polite">
      <p className="state__title">searching the diary&rsquo;s old pages&hellip;</p>
      <p className="state__body">Finding the saved story closest to yours.</p>
    </Card>
  );
}

/**
 * The opening invitation: the owner's own recreated shut-journal photograph as
 * the dominant hero on the landing — a spiral-bound damask diary on a sunlit
 * desk. The image is the real asset (public/journal-cover.png, served by web
 * path), sized to dwarf the entry controls. A `--soak`-driven curdle veil sits
 * OVER the photo so turning the intensity dial tarnishes/darkens the warm scene
 * toward blood BEFORE submit (reusing the one shared soak driver on .app-shell),
 * keeping the horror promise even on the warm reference art. The veil is
 * decorative (`aria-hidden`); the invitation copy carries the meaning for
 * screen readers, and the image has meaningful alt text.
 */
export function EmptyState() {
  return (
    <div className="state state--empty journal-hero" role="status">
      <figure className="journal-hero__frame">
        <img
          className="journal-hero__img"
          src="/journal-cover.png"
          alt="A spiral-bound diary with a blue-and-gold damask cover titled “My Diary”, shut on a sunlit desk — waiting to be opened."
          width={1200}
          height={675}
          decoding="async"
        />
        {/* The intensity curdle veil — darkens/bleeds the warm cover as the dial
            rises. Decoration only; the soak value cascades from .app-shell. */}
        <span className="journal-hero__soak" aria-hidden="true" />
      </figure>
      <div className="journal-hero__invite">
        <p className="state__title">Dear diary&hellip;</p>
        <p className="state__body">Write an ordinary school day. Pick how dark it turns. The diary writes back.</p>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <Card className="state state--error" role="alert">
      <p className="state__title">The diary refused to write.</p>
      <p className="state__body">{message ?? 'Something in the ink went wrong. Try again.'}</p>
      {onRetry && (
        <Button variant="ghost" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}

export function OfflineState() {
  return (
    <Card className="state state--offline" role="status">
      <p className="state__title">You are offline.</p>
      <p className="state__body">The diary needs a connection to write a new story. Past entries still open.</p>
    </Card>
  );
}
