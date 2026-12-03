/**
 * The six personas and their inner thought for the CURRENT beat — ONE
 * component, two presentations:
 *
 *   drawer (default) — a bookmark/ribbon tab on the diary that opens a drawer
 *     below the diary (one-column layouts). The tab is a real <button> with
 *     `aria-expanded`/`aria-controls`; Escape closes it; focus is not trapped.
 *   panel — always open, in the wide layout's right column in PLAY mode (brief
 *     01h): a titled card with its own scroll, never under anything.
 *
 * Both reuse the timeline data only: `thoughts` are keyed by characterId per
 * beat. The beat's SPEAKERS (the personas with a thought now) are listed first
 * and highlighted; the rest keep their resting line (never a blank).
 */

import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { CAST } from '../shared/cast';
import type { Thought } from '../shared/timeline';

interface PersonaDrawerProps {
  /** The active beat's thoughts, keyed by characterId. */
  thoughts: Thought[];
  presentation?: 'drawer' | 'panel';
  /** Panel only: shown above the list (e.g. the loading line). */
  status?: ReactNode;
  /** Panel only: the action at the top of the panel ("Write another entry"). */
  action?: ReactNode;
}

const RESTING = 'Nothing surfaces this moment — only the usual quiet.';

/** The six cards: this beat's speakers first (in cast order), then the rest. */
function PersonaList({ thoughts }: { thoughts: Thought[] }) {
  const thoughtById = new Map(thoughts.map((t) => [t.characterId, t.thought]));
  const speakers = CAST.filter((c) => thoughtById.has(c.id));
  const resting = CAST.filter((c) => !thoughtById.has(c.id));
  return (
    <ul className="persona-drawer__list">
      {[...speakers, ...resting].map((c) => {
        const thought = thoughtById.get(c.id);
        return (
          <li key={c.id} className={thought ? 'persona-card is-speaking' : 'persona-card'}>
            <span className="persona-card__name">{c.name}</span>
            <span className="persona-card__face">{c.publicFace}</span>
            <span className={thought ? 'persona-card__thought' : 'persona-card__thought is-resting'}>
              {thought ?? RESTING}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function PersonaDrawer({ thoughts, presentation = 'drawer', status, action }: PersonaDrawerProps) {
  return presentation === 'panel' ? (
    <Panel thoughts={thoughts} status={status} action={action} />
  ) : (
    <Drawer thoughts={thoughts} />
  );
}

function Panel({ thoughts, status, action }: { thoughts: Thought[]; status?: ReactNode; action?: ReactNode }) {
  const titleId = useId();
  return (
    <div className="persona-panel" role="group" aria-labelledby={titleId}>
      {action && <div className="persona-panel__action">{action}</div>}
      <h2 className="persona-panel__title" id={titleId}>
        Their thoughts
      </h2>
      {status}
      <div className="persona-panel__scroll">
        <PersonaList thoughts={thoughts} />
      </div>
    </div>
  );
}

function Drawer({ thoughts }: { thoughts: Thought[] }) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const close = useCallback(() => setOpen(false), []);

  // Escape closes the drawer (focus is not trapped, so Tab still works).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <div className="persona">
      <button
        type="button"
        className="persona-tab"
        aria-expanded={open}
        aria-controls={drawerId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="persona-tab__ribbon" aria-hidden="true" />
        <span className="persona-tab__label">{open ? 'Close thoughts' : 'Their thoughts'}</span>
      </button>

      {open && (
        <div
          id={drawerId}
          className="persona-drawer persona-drawer--open"
          role="group"
          aria-label="What the school is thinking right now"
        >
          <p className="persona-drawer__intro">What the school is thinking, right now.</p>
          <PersonaList thoughts={thoughts} />
        </div>
      )}
    </div>
  );
}
