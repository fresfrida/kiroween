/**
 * The thoughts panel's one ordering rule (brief 02f item 6), pure so it is
 * tested on its own: who is listed where, and which thought each card shows.
 */

import { CAST, type CharacterId } from '../shared/cast';
import type { Thought } from '../shared/timeline';

export type PersonaState = 'now' | 'earlier' | 'resting';
export interface PersonaRow {
  id: CharacterId;
  name: string;
  publicFace: string;
  thought?: string;
  state: PersonaState;
}

/**
 * The six cards, in order (one rule): this beat's speakers first (in the order
 * they speak), then the lead if they are not speaking now, then those who spoke
 * earlier in the order they FIRST spoke, then the ones who have not spoken (cast
 * order). Never plain cast order for speakers. Each carries its latest thought.
 */
export function personaRows(now: readonly Thought[], earlier: readonly Thought[] = [], leadId?: string): PersonaRow[] {
  const latest = new Map<string, string>();
  const firstSpoke: string[] = [];
  for (const t of [...earlier, ...now]) {
    if (!firstSpoke.includes(t.characterId)) firstSpoke.push(t.characterId);
    latest.set(t.characterId, t.thought);
  }
  const speakingNow: string[] = [];
  for (const t of now) if (!speakingNow.includes(t.characterId)) speakingNow.push(t.characterId);
  const order: string[] = [...speakingNow];
  const add = (id: string) => {
    if (!order.includes(id)) order.push(id);
  };
  if (leadId && CAST.some((c) => c.id === leadId)) add(leadId);
  firstSpoke.forEach(add);
  CAST.forEach((c) => add(c.id));
  return order.flatMap((id) => {
    const c = CAST.find((x) => x.id === id);
    if (!c) return [];
    const thought = latest.get(id);
    const state: PersonaState = speakingNow.includes(id) ? 'now' : thought ? 'earlier' : 'resting';
    return [{ id: c.id, name: c.name, publicFace: c.publicFace, thought, state }];
  });
}
