/**
 * A hidden bookmark/ribbon tab on the vintage diary. Clicking (or keyboarding)
 * the tab slides out a drawer that shows ALL six personas and their inner
 * thought for the CURRENT beat. It reuses the existing timeline data only:
 * `thoughts` are keyed by characterId per beat, and the resting line falls back
 * to the persona's `publicFace` when they have no thought this beat (never a
 * blank).
 *
 * a11y: the tab is a real <button> with `aria-expanded`/`aria-controls`; the
 * drawer closes on Escape; focus is NOT trapped (the user can Tab away freely).
 * The drawer slides from an edge on a layer that does not obscure the reading
 * column or the controls (on phone it is a full-width panel below the diary).
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CAST } from '../shared/cast';
import type { Thought } from '../shared/timeline';

interface PersonaDrawerProps {
  /** The active beat's thoughts, keyed by characterId. */
  thoughts: Thought[];
}

export function PersonaDrawer({ thoughts }: PersonaDrawerProps) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);

  const thoughtById = new Map(thoughts.map((t) => [t.characterId, t.thought]));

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
          ref={drawerRef}
          className="persona-drawer persona-drawer--open"
          role="group"
          aria-label="What the school is thinking right now"
        >
          <p className="persona-drawer__intro">What the school is thinking, right now.</p>
          <ul className="persona-drawer__list">
            {CAST.map((c) => {
              const thought = thoughtById.get(c.id);
              const resting = !thought;
              return (
                <li key={c.id} className="persona-card">
                  <span className="persona-card__name">{c.name}</span>
                  <span className="persona-card__face">{c.publicFace}</span>
                  <span className={resting ? 'persona-card__thought is-resting' : 'persona-card__thought'}>
                    {thought ?? 'Nothing surfaces this moment — only the usual quiet.'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
