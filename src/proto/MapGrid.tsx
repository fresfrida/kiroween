/**
 * The simple school map for the preview: one labelled block per cast member
 * (anchored by `mapPositionId`). The active beat highlights the characters it
 * touches, draws an in-place effect marker, and shows their secret thought.
 *
 * Throwaway preview component; the real animated map/playback is R3.
 */

import { CAST } from '../shared/cast';
import type { Beat, MapEffectKind } from '../shared/timeline';

/** Short visual marker for each effect kind the schema allows. */
const EFFECT_MARKER: Record<MapEffectKind, string> = {
  bloodstain: '🩸',
  kaputEyes: 'X X',
  flicker: '⚡',
  lockedDoorCracks: '▞▞',
};

/** Plain-language label for each effect, for the screen-reader / caption. */
const EFFECT_LABEL: Record<MapEffectKind, string> = {
  bloodstain: 'bloodstain',
  kaputEyes: 'eyes gone (X X)',
  flicker: 'lights flickering',
  lockedDoorCracks: 'locked door cracking',
};

interface MapGridProps {
  /** The beat currently playing, or null before the first step. */
  activeBeat: Beat | null;
}

export function MapGrid({ activeBeat }: MapGridProps) {
  const effectByCharacter = new Map(
    (activeBeat?.mapEffects ?? []).map((effect) => [effect.characterId, effect.effect]),
  );
  const thoughtByCharacter = new Map(
    (activeBeat?.thoughts ?? []).map((thought) => [thought.characterId, thought.thought]),
  );

  return (
    <div className="proto-map" role="group" aria-label="School map">
      {CAST.map((character) => {
        const effect = effectByCharacter.get(character.id);
        const thought = thoughtByCharacter.get(character.id);
        const active = effect !== undefined || thought !== undefined;
        return (
          <div
            key={character.id}
            className={`proto-map__block${active ? ' proto-map__block--active' : ''}`}
            data-position={character.mapPositionId}
          >
            <span className="proto-map__name">{character.name}</span>
            <span className="proto-map__place">{character.mapPositionId.replace('map.', '')}</span>
            {effect !== undefined && (
              <span className="proto-map__effect" aria-label={EFFECT_LABEL[effect]}>
                {EFFECT_MARKER[effect]}
              </span>
            )}
            {thought !== undefined && <p className="proto-map__thought">“{thought}”</p>}
          </div>
        );
      })}
    </div>
  );
}
