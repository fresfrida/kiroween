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

export function EmptyState() {
  return (
    <Card className="state state--empty">
      <p className="state__title">Dear diary&hellip;</p>
      <p className="state__body">Write an ordinary school day. Pick how dark it turns. The diary writes back.</p>
    </Card>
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
