/**
 * Runtime validation for the story timeline the server returns.
 *
 * This schema is the ONE source of truth for the response shape: the types in
 * `timeline.ts` are derived from it with `z.infer`, so the shape is written
 * exactly once. `parseTimeline` throws on invalid input; the server retries
 * once on a throw, then shows an in-theme error.
 */

import { z } from 'zod';
import { CHARACTER_IDS } from './cast.js';

/** Intensity levels 1 (unsettling) .. 5 (gory). */
export const INTENSITY_VALUES = [1, 2, 3, 4, 5] as const;

/**
 * Allowed map-effect kinds. The map renderer and the schema share this one
 * list, so an effect the map cannot draw cannot validate.
 */
export const MAP_EFFECT_KINDS = [
  'bloodstain',
  'kaputEyes', // X X eyes
  'flicker',
  'lockedDoorCracks',
  'storm', // story-driven rain/lightning over a room — tonally neutral weather
] as const;

/**
 * A cast-id check reused by thoughts and mapEffects. Cross-checks against the
 * frozen ids in `cast.ts` so an unknown characterId is rejected at parse time.
 */
const characterIdSchema = z
  .string()
  .refine((id): id is (typeof CHARACTER_IDS)[number] => (CHARACTER_IDS as readonly string[]).includes(id), {
    message: 'Unknown characterId: not one of the frozen cast ids',
  });

export const intensitySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const mapEffectKindSchema = z.enum(MAP_EFFECT_KINDS);

const thoughtSchema = z
  .object({
    characterId: characterIdSchema,
    thought: z.string().min(1),
  })
  .strict();

const mapEffectSchema = z
  .object({
    characterId: characterIdSchema,
    effect: mapEffectKindSchema,
  })
  .strict();

const beatSchema = z
  .object({
    id: z.string().min(1),
    diaryLines: z.array(z.string().min(1)).min(1),
    surpriseLine: z.string().min(1).optional(),
    thoughts: z.array(thoughtSchema),
    mapEffects: z.array(mapEffectSchema),
  })
  .strict();

export const timelineSchema = z
  .object({
    title: z.string().min(1),
    beats: z.array(beatSchema).min(1),
    affectedCharacterIds: z.array(characterIdSchema),
  })
  .strict();

/** The REQUEST payload the UI sends to the server route (cast is server-known). */
export const timelineRequestSchema = z
  .object({
    entry: z.string().min(1),
    intensity: intensitySchema,
    /** The character the visitor chose to lead (brief 02f item 7). Only a cast
     *  id passes; the server reads the name from CAST, never from the request. */
    leadCharacterId: characterIdSchema.optional(),
  })
  .strict();

/**
 * Parse unknown input into a validated Timeline, or throw a ZodError. Use this
 * on the server after the LLM call and anywhere untrusted timeline JSON enters.
 */
export function parseTimeline(input: unknown): Timeline {
  return timelineSchema.parse(input);
}

// Types derived from the schemas — the single source of truth. Re-exported
// through `timeline.ts` so consumers import shapes from one place.
export type Intensity = z.infer<typeof intensitySchema>;
export type MapEffectKind = z.infer<typeof mapEffectKindSchema>;
export type Thought = z.infer<typeof thoughtSchema>;
export type MapEffect = z.infer<typeof mapEffectSchema>;
export type Beat = z.infer<typeof beatSchema>;
export type Timeline = z.infer<typeof timelineSchema>;
export type TimelineRequest = z.infer<typeof timelineRequestSchema>;
