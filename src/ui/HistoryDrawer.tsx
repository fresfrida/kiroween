/**
 * History list / drawer. Lists saved entries from the data layer (newest
 * first); selecting one replays its stored timeline without a new API call.
 * Hiding uses the repo's hide marker (never deletes).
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

export function HistoryDrawer({ entries, activeId, onOpen, onHide }: HistoryDrawerProps) {
  return (
    <Card className="history" aria-label="Past diary entries">
      <h2 className="history__title">Past entries</h2>
      {entries.length === 0 ? (
        <p className="history__empty">No entries yet. Your first story appears here.</p>
      ) : (
        <ul className="history__list">
          {entries.map((e) => (
            <li key={e.id} className={`history__item ${e.id === activeId ? 'is-active' : ''}`}>
              <button className="history__open" onClick={() => onOpen(e)} aria-label={`Reopen ${e.timeline.title}`}>
                <span className="history__name">{e.timeline.title}</span>
                <span className="history__meta">
                  {INTENSITY_LABELS[e.intensity]} · {new Date(e.createdAt).toLocaleDateString()}
                </span>
              </button>
              <Button variant="ghost" className="history__hide" onClick={() => onHide(e.id)} aria-label="Hide entry">
                Hide
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
