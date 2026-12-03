/**
 * In-theme async state components: loading, empty, error, offline. Each has its
 * own copy from the design steering; never a blank screen or a raw error.
 *
 * The copy lives ONCE in `STATE_COPY`. Two presentations read it:
 *  - the Card components below (a boxed state, kept for any non-book surface);
 *  - `PageState`, the same copy written straight onto the diary's right page
 *    (R17: the open book is on screen in every phase, so the state is ink on
 *    paper, not a card floating over it).
 */

import { Button } from './Button';
import { Card } from './Card';

/** Every async state's title + body, in one place (the copy is not duplicated). */
export const STATE_COPY = {
  loading: {
    title: 'the diary is writing back…',
    body: 'Ink is bleeding onto the page.',
  },
  bankLoading: {
    title: 'searching the diary’s old pages…',
    body: 'Finding the saved story closest to yours.',
  },
  error: {
    title: 'The diary refused to write.',
    body: 'Something in the ink went wrong. Try again.',
  },
  offline: {
    title: 'You are offline.',
    body: 'The diary needs a connection to write a new story. Past entries still open.',
  },
} as const;

export function LoadingState() {
  return (
    <Card className="state state--loading" role="status" aria-live="polite">
      <p className="state__title">{STATE_COPY.loading.title}</p>
      <p className="state__body">{STATE_COPY.loading.body}</p>
    </Card>
  );
}

export function BankLoadingState() {
  return (
    <Card className="state state--loading" role="status" aria-live="polite">
      <p className="state__title">{STATE_COPY.bankLoading.title}</p>
      <p className="state__body">{STATE_COPY.bankLoading.body}</p>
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
      <p className="state__title">{STATE_COPY.error.title}</p>
      <p className="state__body">{message ?? STATE_COPY.error.body}</p>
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
      <p className="state__title">{STATE_COPY.offline.title}</p>
      <p className="state__body">{STATE_COPY.offline.body}</p>
    </Card>
  );
}

/** Which async state to write on the diary page. */
export type PageStateKind = 'loading' | 'bank-loading' | 'error' | 'offline';

const PAGE_COPY: Record<PageStateKind, { title: string; body: string }> = {
  loading: STATE_COPY.loading,
  'bank-loading': STATE_COPY.bankLoading,
  error: STATE_COPY.error,
  offline: STATE_COPY.offline,
};

/**
 * The same state copy, written straight on the diary's right page: no Card box,
 * no background — ink on paper. Keeps the live-region semantics of the Card
 * versions (loading/offline = status + polite, error = alert) and the error's
 * message + "Try again".
 */
export function PageState({
  kind,
  message,
  onRetry,
}: {
  kind: PageStateKind;
  message?: string;
  onRetry?: () => void;
}) {
  const copy = PAGE_COPY[kind];
  const isError = kind === 'error';
  return (
    <div
      className={`page-state page-state--${kind}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? undefined : 'polite'}
    >
      <p className="page-state__title">{copy.title}</p>
      <p className="page-state__body">{isError ? (message ?? copy.body) : copy.body}</p>
      {isError && onRetry && (
        <Button variant="ghost" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
