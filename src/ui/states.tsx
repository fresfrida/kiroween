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
 * The empty STAGE: a quiet, inviting prompt sitting in the story slot before a
 * story plays. The cinematic cover art is now the full-bleed HERO band (see
 * AppShell / app.css), so the stage no longer repeats it — it simply invites
 * the first entry so the slot never reads as a marooned black box. A `--soak`-
 * driven curdle tint on the panel still lets the intensity dial tarnish the
 * scene toward blood BEFORE submit (the one shared soak driver on .app-shell).
 */
export function EmptyState() {
  return (
    <div className="state state--empty journal-hero" role="status">
      <div className="journal-hero__invite">
        <p className="state__title">Dear diary&hellip;</p>
        <p className="state__body">
          Write an ordinary school day above. Pick how dark it turns. The diary writes back,
          line by line, beside the school map.
        </p>
      </div>
      {/* The intensity curdle veil — tarnishes the empty stage as the dial
          rises. Decoration only; the soak value cascades from .app-shell. */}
      <span className="journal-hero__soak" aria-hidden="true" />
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
