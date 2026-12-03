/**
 * Past entries — ONE card of uniform, hairline-separated rows (never N separate
 * cards). Every row shares one height and the SAME column rhythm: title + a
 * tinted rating pill + Singapore-style date on the left, and ONE fixed action
 * slot (Hide) in the same position on the right of every row. Opening is one
 * tap on the row; hiding uses the repo's hide marker (never deletes).
 *
 * Lists saved entries from the data layer (newest first); selecting one replays
 * its stored timeline without a new API call.
 */

import type { DiaryEntry } from '../data/historyRepo';
import { INTENSITY_LABELS } from '../shared/timeline';
import { Button } from './Button';
import { Card } from './Card';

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
    <Card className="history" aria-label="Past diary entries">
      <h2 className="history__title">Past entries</h2>
      {entries.length === 0 ? (
        <p className="history__empty">No entries yet. Your first story appears here.</p>
      ) : (
        <ul className="history__list">
          {entries.map((e) => (
            <li key={e.id} className={`history__row ${e.id === activeId ? 'is-active' : ''}`}>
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
    </Card>
  );
}
