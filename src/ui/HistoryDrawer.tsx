/**
 * Story Bank — on the GAME STAGE this is a TOP-RIGHT trigger (the reference's
 * "Next Level" slot) that OPENS a drawer overlay of past entries, not a
 * persistent stacked column. It is a native `<details>`/`<summary>`: the summary
 * is the always-visible trigger button; opening it reveals the panel of saved
 * stories as a uniform card grid. No JS state, fully keyboard-operable (summary
 * toggles with Enter/Space), and it collapses to an inline block on phone.
 *
 * Each card is one open target; a quiet Hide control sits in the same corner of
 * every card (the repo's hide marker, never a delete). A brand-new visitor has
 * no entries, so the panel shows the mandatory inviting empty prompt.
 *
 * Lists saved entries from the data layer (newest first); selecting one replays
 * its stored timeline without a new API call.
 *
 * ON THE STAGE (brief 02) the Story Bank is a card on the left rail instead:
 * the "Story Bank" heading with the count, and the SAME list inline, scrolling
 * inside the card. The layout comes from StageLayoutContext (AppShell's one
 * useStageScale() decision); the list markup is shared by both layouts.
 */

import { useContext } from 'react';
import type { DiaryEntry } from '../data/historyRepo';
import { INTENSITY_LABELS } from '../shared/timeline';
import { Button } from './Button';
import { StageLayoutContext } from './useStageScale';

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
  const onStage = useContext(StageLayoutContext);
  const count = entries.length;
  const list =
    count === 0 ? (
      <p className="history__empty">
        No entries yet. Write tonight&rsquo;s entry and your first story is kept here.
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
              <Button
                variant="ghost"
                className="history__hide"
                onClick={() => onHide(e.id)}
                aria-label="Hide entry"
              >
                Hide
              </Button>
            </span>
          </li>
        ))}
      </ul>
    );

  // The stage: the left rail's card, the list always shown, scrolling inside.
  if (onStage) {
    return (
      <div className="bank bank--card" role="group" aria-label="Past diary entries">
        <h2 className="bank__title">
          Story Bank
          <span className="bank__count" aria-hidden="true">
            {count}
          </span>
        </h2>
        <div className="bank__list">{list}</div>
      </div>
    );
  }

  return (
    <details className="bank" aria-label="Past diary entries">
      {/* The trigger — the "Next Level" slot, always visible top-right. */}
      <summary className="bank__trigger">
        <span className="bank__trigger-label">Story Bank</span>
        <span className="bank__count" aria-hidden="true">
          {count}
        </span>
      </summary>

      {/* The drawer panel — revealed on open, overlaying the scene. It never
          covers the centred diary (positioned to the right edge on desktop;
          inline below on phone — see app.css). */}
      <div className="bank__panel" role="group" aria-label="Saved stories">
        <h2 className="bank__title">Story Bank</h2>
        {list}
      </div>
    </details>
  );
}
