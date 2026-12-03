/**
 * Past entries — the "Story Bank" uniform NAV-CARD ROW. A horizontally even
 * grid of same-size cards (title + intensity badge + date), one per saved
 * story, like the reference's bottom strip. Each card is one open target; a
 * quiet Hide control sits in the same corner of every card (the repo's hide
 * marker, never a delete). The <ul> of <button>s keeps list semantics and
 * keyboard operability — only the visual rhythm changes from rows to cards.
 *
 * A brand-new visitor has NO entries, so the empty state is mandatory: a single
 * full-width inviting prompt, never a row of empty skeletons.
 *
 * Lists saved entries from the data layer (newest first); selecting one replays
 * its stored timeline without a new API call.
 */

import type { DiaryEntry } from '../data/historyRepo';
import { INTENSITY_LABELS } from '../shared/timeline';
import { Button } from './Button';

interface HistoryDrawerProps {
  entries: DiaryEntry[];
  activeId?: string;
  onOpen(entry: DiaryEntry): void;
  onHide(id: string): void;
}

/** Singapore-style date: DD MMM YYYY (e.g. 3 Dec 2026). */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function HistoryDrawer({ entries, activeId, onOpen, onHide }: HistoryDrawerProps) {
  return (
    <div className="history" aria-label="Past diary entries">
      <h2 className="history__title">Story Bank</h2>
      {entries.length === 0 ? (
        <p className="history__empty">
          No entries yet. Write tonight&rsquo;s entry above and your first story is kept here.
        </p>
      ) : (
        <ul className="history__grid">
          {entries.map((e) => (
            <li key={e.id} className={`history__card ${e.id === activeId ? 'is-active' : ''}`}>
              <button
                type="button"
                className="history__open"
                onClick={() => onOpen(e)}
                aria-label={`Reopen ${e.timeline.title}`}
              >
                <span className="history__name">{e.timeline.title}</span>
                <span className="history__facts">
                  <span className="history__pill">{INTENSITY_LABELS[e.intensity]}</span>
                  <span className="history__date">{formatDate(e.createdAt)}</span>
                </span>
              </button>
              <span className="history__action">
                <Button variant="ghost" className="history__hide" onClick={() => onHide(e.id)} aria-label="Hide entry">
                  Hide
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
