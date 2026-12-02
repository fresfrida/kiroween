import { describe, expect, it } from 'vitest';
import { CAST } from '../shared/cast';
import { INTENSITY_LABELS } from '../shared/timeline';
import { buildPrompt, INTENSITY_RULES, SAFETY_RULES } from './prompt';

describe('buildPrompt', () => {
  it('returns a system + user message pair', () => {
    const msgs = buildPrompt('I went to class.', 3, CAST);
    expect(msgs.map((m) => m.role)).toEqual(['system', 'user']);
  });

  it('includes the visitor entry verbatim in the user message', () => {
    const entry = 'Dear diary, the bell rang twice today.';
    const msgs = buildPrompt(entry, 2, CAST);
    expect(msgs[1].content).toContain(entry);
  });

  it('states every hard safety rule in the system message', () => {
    const sys = buildPrompt('x', 1, CAST)[0].content;
    for (const rule of SAFETY_RULES) expect(sys).toContain(rule);
  });

  it('forbids gore below intensity 4 and allows it at 4+', () => {
    expect(buildPrompt('x', 2, CAST)[0].content).toContain('NOT allowed');
    expect(buildPrompt('x', 4, CAST)[0].content).toContain('allowed (restrained, fictional)');
  });

  it('lists only the intensity-allowed effects', () => {
    const sys1 = buildPrompt('x', 1, CAST)[0].content;
    expect(sys1).toContain('flicker');
    expect(sys1).not.toContain('kaputEyes'); // kaputEyes only from intensity 4
    const sys5 = buildPrompt('x', 5, CAST)[0].content;
    expect(sys5).toContain('kaputEyes');
  });

  it('names each frozen cast id so the model uses only those', () => {
    const sys = buildPrompt('x', 3, CAST)[0].content;
    for (const c of CAST) expect(sys).toContain(`"${c.id}"`);
  });

  it('intensity rules allow effects consistent with the floor', () => {
    expect(INTENSITY_RULES[1].goreAllowed).toBe(false);
    expect(INTENSITY_RULES[4].goreAllowed).toBe(true);
    expect(INTENSITY_RULES[4].allowedEffects).toContain('kaputEyes');
  });

  it('asks for a richer mini-chapter: 4–6 beats and paragraph diaryLines', () => {
    const sys = buildPrompt('I went to class.', 3, CAST)[0].content;
    expect(sys).toContain('MINI-CHAPTER');
    expect(sys).toContain('4 to 6 beats');
    expect(sys).toContain('narrative arc');
    expect(sys).toContain('PARAGRAPH');
    // The old "short story / at most 5 beats / short line" brevity cues are gone.
    expect(sys).not.toContain('at most 5 beats');
    expect(sys).not.toContain('each diary line short');
  });

  it('uses the film-rating ladder labels (G .. extreme R21) and sends them to the model', () => {
    expect(INTENSITY_LABELS[1]).toBe('G');
    expect(INTENSITY_LABELS[2]).toBe('PG-13');
    expect(INTENSITY_LABELS[3]).toBe('Mature 18+');
    expect(INTENSITY_LABELS[4]).toBe('R21');
    expect(INTENSITY_LABELS[5]).toBe('Extreme R21');
    const msgs = buildPrompt('x', 5, CAST);
    expect(msgs[0].content).toContain('Extreme R21'); // system
    expect(msgs[1].content).toContain('Extreme R21'); // user
  });

  it('frames tier 1 as genuinely gentle (G)', () => {
    const sys1 = buildPrompt('x', 1, CAST)[0].content;
    expect(sys1).toMatch(/gentle/i);
    expect(INTENSITY_RULES[1].goreAllowed).toBe(false);
  });

  it('escalates tier 5 materially beyond tier 4, not just a different label', () => {
    const esc4 = INTENSITY_RULES[4].escalation;
    const esc5 = INTENSITY_RULES[5].escalation;
    // Tier 5 pushes harder: longer directive, explicit "do not hedge", extreme wording.
    expect(esc5.length).toBeGreaterThan(esc4.length);
    expect(esc5).toMatch(/do not hedge/i);
    expect(esc5).toMatch(/extreme|most intense|gut-punch|visceral/i);
    // It explicitly tells the model tier 5 is a league above tier 4.
    expect(esc5).toMatch(/more intense|than r21|tier 4/i);
    // The escalation directive actually reaches the model for both tiers.
    expect(buildPrompt('x', 5, CAST)[0].content).toContain(esc5);
    expect(buildPrompt('x', 4, CAST)[0].content).toContain(esc4);
  });

  it('keeps gore gated to tiers 4 and 5 under the new ladder (safety unchanged)', () => {
    expect(INTENSITY_RULES[1].goreAllowed).toBe(false);
    expect(INTENSITY_RULES[2].goreAllowed).toBe(false);
    expect(INTENSITY_RULES[3].goreAllowed).toBe(false);
    expect(INTENSITY_RULES[4].goreAllowed).toBe(true);
    expect(INTENSITY_RULES[5].goreAllowed).toBe(true);
  });
});
