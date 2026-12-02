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
 * The single source for intensity labels (1 unsettling .. 5 gory). The UI reads
 * the label for the chosen level from here; nothing else defines these words.
 */
export const INTENSITY_LABELS: Readonly<Record<Intensity, string>> = {
  1: 'unsettling',
  2: 'eerie',
  3: 'frightening',
  4: 'horrifying',
  5: 'gory',
} as const;
