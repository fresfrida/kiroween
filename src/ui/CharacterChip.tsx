/**
 * A character's small portrait chip: the same sprite the school map draws,
 * through the asset seam (brief 02f items 7-8). Decorative: whatever holds it
 * names the character in text.
 */

import type { CharacterId } from '../shared/cast';
import { getCharacterVisual } from '../assets/assetSource';

export function CharacterChip({ id, className = '' }: { id: CharacterId; className?: string }) {
  const Visual = getCharacterVisual(id);
  return (
    <span className={`char-chip ${className}`.trim()} aria-hidden="true">
      <Visual />
    </span>
  );
}
