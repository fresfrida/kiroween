/**
 * A character's small portrait chip: the same face the school map draws,
 * through the asset seam (brief 02f items 7-8; portraits brief 07). Decorative:
 * whatever holds it names the character in text. `sinister` shows the turned
 * face (the thoughts panel's newest card).
 */

import type { CharacterId } from '../shared/cast';
import { getCharacterVisual } from '../assets/assetSource';

export function CharacterChip({ id, className = '', sinister }: { id: CharacterId; className?: string; sinister?: boolean }) {
  const Visual = getCharacterVisual(id);
  return (
    <span className={`char-chip ${className}`.trim()} aria-hidden="true">
      <Visual sinister={sinister} />
    </span>
  );
}
