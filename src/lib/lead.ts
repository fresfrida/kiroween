/**
 * Who leads the story (brief 02f item 7). The visitor picks one of the six, or
 * "Surprise me", which picks one of the six at random on submit (client side),
 * so the request always carries a real cast id and the lead is never always
 * the same.
 */

import { CHARACTER_IDS, type CharacterId } from '../shared/cast';

export const SURPRISE = 'surprise' as const;
export type LeadChoice = CharacterId | typeof SURPRISE;

/** The lead to send: the chosen character, or a random one for "Surprise me". */
export function resolveLead(choice: LeadChoice, random: () => number = Math.random): CharacterId {
  if (choice !== SURPRISE) return choice;
  const i = Math.min(CHARACTER_IDS.length - 1, Math.floor(random() * CHARACTER_IDS.length));
  return CHARACTER_IDS[i];
}
