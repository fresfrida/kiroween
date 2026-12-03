/**
 * The "Dear diary..." form: a text box, the intensity selector, and submit. It
 * emits { entry, intensity } upward and does NO fetching itself — the parent
 * owns the call to produceStory. Fully keyboard operable and labelled.
 *
 * Intensity is CONTROLLED by the parent so turning the dial drives the live
 * preview (the landing map + book cover curdle before submit); the form keeps
 * only the entry text locally.
 */

import { useState } from 'react';
import type { Intensity } from '../shared/timeline';
import { Button } from './Button';
import { Field } from './Field';
import { IntensitySelector } from './IntensitySelector';

interface JournalFormProps {
  pending: boolean;
  intensity: Intensity;
  onIntensityChange(value: Intensity): void;
  onSubmit(value: { entry: string; intensity: Intensity }): void;
}

export function JournalForm({ pending, intensity, onIntensityChange, onSubmit }: JournalFormProps) {
  const [entry, setEntry] = useState('');

  const canSubmit = entry.trim().length > 0 && !pending;

  return (
    <form
      className="journal-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit({ entry: entry.trim(), intensity });
      }}
    >
      <Field id="entry" label="Your school day" hint="Write it plain. The cast rewrites it.">
        <textarea
          id="entry"
          className="journal-form__text"
          rows={5}
          value={entry}
          placeholder="Dear diary, today I went to class and ate lunch in the canteen…"
          onChange={(e) => setEntry(e.target.value)}
          aria-describedby="entry-hint"
        />
      </Field>
      <IntensitySelector value={intensity} onChange={onIntensityChange} />
      <Button type="submit" disabled={!canSubmit}>
        {pending ? 'Writing…' : 'Let the diary write back'}
      </Button>
    </form>
  );
}
