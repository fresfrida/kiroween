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
 * The opening invitation: a CLOSED spiral journal sitting where the diary will
 * open — the dominant hero on the landing (ref1 mood: a damask cover with a
 * gilt WIRE-O COIL down the LEFT edge and gilt frame/corners). Pure
 * presentation — an original damask tile (our tokens, not the ref art), a gilt
 * frame + corner flourishes, the gilt coil on the gutter (left) side, a gilt
 * title, and a soft stack of closed page edges down the fore-edge. Every layer
 * is decorative (`aria-hidden`); the real copy stays in the text block for
 * screen readers. Static under reduced motion (the cover sheen is gated in
 * effects.css).
 */
export function EmptyState() {
  return (
    <div className="state state--empty closed-book" role="status">
      <div className="closed-book__volume" aria-hidden="true">
        <span className="closed-book__pages" />
        <span className="closed-book__coil" />
        <span className="closed-book__cover">
          <span className="closed-book__damask" />
          <span className="closed-book__frame" />
          <span className="closed-book__corner closed-book__corner--tl" />
          <span className="closed-book__corner closed-book__corner--tr" />
          <span className="closed-book__corner closed-book__corner--bl" />
          <span className="closed-book__corner closed-book__corner--br" />
          <span className="closed-book__sheen" />
          <span className="closed-book__plate">
            <span className="closed-book__plate-rule" />
            <span className="closed-book__title">My Horror Diary</span>
            <span className="closed-book__plate-rule" />
          </span>
          <span className="closed-book__clasp" />
        </span>
      </div>
      <div className="closed-book__invite">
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
