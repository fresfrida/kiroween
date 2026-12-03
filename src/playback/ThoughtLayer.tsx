/**
 * The active beat's thoughts on the map card: a panel UNDER the painting, never
 * floating over it. Floating bubbles were placed on the unzoomed map, so once
 * the camera framed a room they landed on the figures; under the painting they
 * can never cover a figure (brief 01h item 14).
 *
 * On the stage layout the thoughts panel beside the book shows the thoughts in
 * play mode, so the map shows none there (one CSS rule, app.css). On one
 * column this panel stays.
 */

import type { Thought } from '../shared/timeline';
import { ThoughtBubble } from './ThoughtBubble';

interface ThoughtLayerProps {
  thoughts: Thought[];
}

export function ThoughtLayer({ thoughts }: ThoughtLayerProps) {
  if (thoughts.length === 0) return null;
  return (
    <div className="thought-panel" aria-label="Character thoughts">
      {thoughts.map((t) => (
        <ThoughtBubble key={t.characterId} characterId={t.characterId} thought={t.thought} mode="stack" />
      ))}
    </div>
  );
}
