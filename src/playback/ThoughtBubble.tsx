/**
 * One character's inner thought for the current beat. Renders nothing when the
 * character has no thought this beat (handled by the caller passing only active
 * thoughts). Decorative container is pointer-events:none via CSS so it never
 * blocks the UI; the text itself stays selectable/readable.
 */

import { getCharacter } from '../shared/cast';

interface ThoughtBubbleProps {
  characterId: string;
  thought: string;
  /** 'float' positions absolutely over the map; 'stack' flows in the panel. */
  mode: 'float' | 'stack';
  style?: React.CSSProperties;
}

export function ThoughtBubble({ characterId, thought, mode, style }: ThoughtBubbleProps) {
  const name = getCharacter(characterId)?.name ?? characterId;
  return (
    <div className={`thought-bubble thought-bubble--${mode}`} style={style}>
      <span className="thought-bubble__name">{name}</span>
      <span className="thought-bubble__text">{thought}</span>
    </div>
  );
}
