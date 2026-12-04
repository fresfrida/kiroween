/**
 * The typed timeline / payload contract.
 *
 * The shapes live in `timelineSchema.ts` (the Zod schema is the single source
 * of truth); this module re-exports them so UI, server and tests import the
 * contract from one import path, and adds the intensity labels.
 *
 * Request  -> the UI sends { entry, intensity }; the cast is server-known.
 * Response -> the server returns a Timeline the UI plays back beat by beat.
 */

export type {
  Intensity,
  MapEffectKind,
  Thought,
  MapEffect,
  Beat,
  Timeline,
  TimelineRequest,
} from './timelineSchema.js';

export {
  INTENSITY_VALUES,
  MAP_EFFECT_KINDS,
  parseTimeline,
  timelineSchema,
  timelineRequestSchema,
  intensitySchema,
  mapEffectKindSchema,
} from './timelineSchema.js';

import type { Intensity } from './timelineSchema.js';

/**
 * The single source for intensity labels. The five levels are a film-rating
 * ladder that escalates the horror ceiling: G (gentle) .. extreme R21 (maximal
 * graphic fictional horror). The UI reads the label for the chosen level from
 * here; nothing else defines these words. The ladder raises how scary/graphic
 * the horror may get — it never loosens the hard safety limits in prompt.ts.
 */
export const INTENSITY_LABELS: Readonly<Record<Intensity, string>> = {
  1: 'G',
  2: 'PG-13',
  3: 'Mature 18+',
  4: 'R21',
  5: 'Extreme R21',
} as const;

/**
 * The story's beat ceiling: the prompt asks for 4 to 6 beats, "never more than
 * 6". A streamed story is held to it on the server (a 7th beat ends the
 * stream) and again on the client before the full story is saved.
 */
export const MAX_BEATS = 6;
