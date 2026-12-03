/**
 * One character's inner thought for the current beat, in the thought panel under
 * the map's painting (ThoughtLayer). Renders nothing when the character has no
 * thought this beat (handled by the caller passing only active thoughts).
 */

import { getCharacter } from '../shared/cast';

interface ThoughtBubbleProps {
  characterId: string;
  thought: string;
}

export function ThoughtBubble({ characterId, thought }: ThoughtBubbleProps) {
  const name = getCharacter(characterId)?.name ?? characterId;
  return (
    <div className="thought-bubble">
      <span className="thought-bubble__name">{name}</span>
      <span className="thought-bubble__text">{thought}</span>
    </div>
  );
}
