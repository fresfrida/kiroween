/**
 * The school-map stage: the intensity-driven weather atmosphere, the school map
 * itself, an optional thought layer, and the red vignette — composed in ONE
 * place so every phase (landing, playing) shows the SAME map rail. The map now
 * lives in a persistent right rail and must render in every phase, including the
 * empty/landing state (the quiet, un-soaked toy school at the selected level).
 *
 * Presentational only: it draws exactly what it is handed. On the landing page
 * the caller passes no effects and no thoughts, so the school sits calm; once a
 * story plays, ReadingView passes the active beat's effects and thoughts.
 * Layering (weather < map < effects < ui) and reduced-motion come from the CSS.
 */

import type { Intensity, MapEffect } from '../shared/timeline';
import { SchoolMap } from '../map/SchoolMap';
import { ThoughtLayer } from '../playback/ThoughtLayer';
import { getWeatherVisual } from '../assets/assetSource';
import type { ComponentProps } from 'react';

type Thoughts = ComponentProps<typeof ThoughtLayer>['thoughts'];

interface MapStageProps {
  intensity: Intensity;
  mapEffects?: MapEffect[];
  affectedCharacterIds?: string[];
  thoughts?: Thoughts;
}

export function MapStage({
  intensity,
  mapEffects = [],
  affectedCharacterIds = [],
  thoughts = [],
}: MapStageProps) {
  const Weather = getWeatherVisual();
  return (
    <div className="reading-view__map" data-intensity={intensity}>
      <div className="map-stage">
        {/* Weather: the lowest, intensity-driven atmosphere layer, behind the
            school map. Decorative only (pointer-events none in CSS). */}
        <div className="weather-layer" aria-hidden="false">
          <Weather intensity={intensity} />
        </div>
        <SchoolMap
          intensity={intensity}
          mapEffects={mapEffects}
          affectedCharacterIds={affectedCharacterIds}
        />
        <ThoughtLayer thoughts={thoughts} />
      </div>
      {/* creeping red vignette scaled by intensity (pointer-events none in CSS) */}
      <div className="vignette" aria-hidden="true" />
    </div>
  );
}
