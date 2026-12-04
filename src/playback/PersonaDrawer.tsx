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
 * beat. Every card shows that character's LATEST thought so far in the story
 * (brief 02f item 6): this beat's speakers are lit; those who spoke earlier
 * keep their last thought, dimmed and tagged "earlier"; those who have not
 * spoken keep the resting line (never a blank).
 */

import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import type { Thought } from '../shared/timeline';
import { personaRows, type PersonaState } from './personaRows';
import { CharacterChip } from '../ui/CharacterChip';

interface PersonaDrawerProps {
  /** The active beat's thoughts (once they show), keyed by characterId. */
  thoughts: Thought[];
  /** Every thought from the beats BEFORE the active one, in story order. */
  earlier?: Thought[];
  /** The character the visitor chose to lead (brief 02f item 7). */
  leadId?: string;
  presentation?: 'drawer' | 'panel';
  /** Panel only: shown above the list (e.g. the loading line). */
  status?: ReactNode;
  /** Panel only: the action at the top of the panel ("Write another entry"). */
  action?: ReactNode;
}

const RESTING = 'Nothing surfaces this moment — only the usual quiet.';

const CARD_CLASS: Record<PersonaState, string> = {
  now: 'persona-card is-speaking',
  earlier: 'persona-card is-earlier',
  resting: 'persona-card',
};

function PersonaList({ thoughts, earlier, leadId }: { thoughts: Thought[]; earlier?: Thought[]; leadId?: string }) {
  // The newest thought's card shows that character's sinister face (brief 07).
  const newestId = thoughts.length ? thoughts[thoughts.length - 1].characterId : undefined;
  return (
    <ul className="persona-drawer__list">
      {personaRows(thoughts, earlier, leadId).map((r) => (
        <li key={r.id} className={CARD_CLASS[r.state]}>
          <span className="persona-card__name">
            {/* The same face the map draws, so card and figure match (02f item 8). */}
            <CharacterChip id={r.id} className="char-chip--card" sinister={r.state === 'now' && r.id === newestId} />
            {r.name}
            {r.state === 'earlier' && <span className="persona-card__tag">earlier</span>}
          </span>
          <span className="persona-card__face">{r.publicFace}</span>
          <span className={r.thought ? 'persona-card__thought' : 'persona-card__thought is-resting'}>{r.thought ?? RESTING}</span>
        </li>
      ))}
    </ul>
  );
}

type ListProps = { thoughts: Thought[]; earlier?: Thought[]; leadId?: string };

export function PersonaDrawer({ thoughts, earlier, leadId, presentation = 'drawer', status, action }: PersonaDrawerProps) {
  const list = { thoughts, earlier, leadId };
  return presentation === 'panel' ? <Panel {...list} status={status} action={action} /> : <Drawer {...list} />;
}

function Panel({ status, action, ...list }: ListProps & { status?: ReactNode; action?: ReactNode }) {
  const titleId = useId();
  return (
    <div className="persona-panel" role="group" aria-labelledby={titleId}>
      {action && <div className="persona-panel__action">{action}</div>}
      <h2 className="persona-panel__title" id={titleId}>
        Their thoughts
      </h2>
      {status}
      <div className="persona-panel__scroll">
        <PersonaList {...list} />
      </div>
    </div>
  );
}

function Drawer(list: ListProps) {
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
          <PersonaList {...list} />
        </div>
      )}
    </div>
  );
}
