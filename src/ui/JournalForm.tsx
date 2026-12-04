/**
 * The "Dear diary..." form: a text box, the intensity selector, and submit. It
 * emits { entry, intensity, leadCharacterId } upward and does NO fetching itself — the parent
 * owns the call to produceStory. Fully keyboard operable and labelled.
 *
 * Intensity is CONTROLLED by the parent so turning the dial drives the live
 * preview (the landing map + book cover curdle before submit); the form keeps
 * only the entry text locally.
 *
 * WRITE ON THE PAGE (brief 02d): on the stage in write mode the ONE textarea is
 * portaled onto the diary's left page (EntrySlotContext); it is labelled by the
 * page's "Your entry" and described by the hint, which stays in the drawer. The
 * entry state stays here, so moving the box never loses the text.
 *
 * A CLEAN SLATE (brief 12 B2): each time `blankKey` changes (the parent bumps
 * it on every "New entry"), the box empties and takes the caret. Lead and
 * intensity stay as last picked; nothing else clears the text.
 */

import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Intensity } from '../shared/timeline';
import type { CharacterId } from '../shared/cast';
import type { Mode } from '../lib/produceStory';
import { resolveLead, SURPRISE, type LeadChoice } from '../lib/lead';
import { Button } from './Button';
import { Field } from './Field';
import { IntensitySelector } from './IntensitySelector';
import { LeadPicker } from './LeadPicker';
import { EntrySlotContext } from './useStageScale';

/** The Owner's words (brief 02f item 2). */
const HINT = 'Write it plain directly on the journal.';
const PLACEHOLDER = 'Dear diary, today I went to class and ate lunch in the canteen…';

interface JournalFormProps {
  pending: boolean;
  intensity: Intensity;
  onIntensityChange(value: Intensity): void;
  onSubmit(value: { entry: string; intensity: Intensity; leadCharacterId: CharacterId }): void;
  /** The production mode: Story Bank dims the lead picker (it ignores the lead). */
  mode?: Mode;
  /** Bumped by the parent on every "New entry": empty the box (brief 12 B2). */
  blankKey?: number;
}

export function JournalForm({ pending, intensity, onIntensityChange, onSubmit, mode = 'live', blankKey = 0 }: JournalFormProps) {
  const [entry, setEntry] = useState('');
  // A new blankKey empties the box, during render (React's "adjust state when
  // a prop changes"), so the old text never paints on the new page.
  const [seenBlank, setSeenBlank] = useState(blankKey);
  if (blankKey !== seenBlank) {
    setSeenBlank(blankKey);
    setEntry('');
  }
  const [lead, setLead] = useState<LeadChoice>(SURPRISE);
  const slot = useContext(EntrySlotContext);
  const page = slot.active ? slot.el : null;
  const textRef = useRef<HTMLTextAreaElement>(null);
  // The box lands on the page when write mode opens on the stage (after the
  // intro, "Write another entry"): put the visitor straight in it.
  useEffect(() => {
    if (page) textRef.current?.focus({ preventScroll: true });
  }, [page]);
  // ...and on every "New entry", the caret goes into the emptied box.
  useEffect(() => {
    if (blankKey > 0) textRef.current?.focus({ preventScroll: true });
  }, [blankKey]);

  const canSubmit = entry.trim().length > 0 && !pending;

  return (
    <form
      className="journal-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit({ entry: entry.trim(), intensity, leadCharacterId: resolveLead(lead) });
      }}
    >
      {page ? (
        <>
          <p className="field__hint journal-form__hint" id="entry-hint">
            {HINT}
          </p>
          {createPortal(
            <textarea
              id="entry"
              ref={textRef}
              className="journal-form__text journal-form__text--page"
              value={entry}
              placeholder={PLACEHOLDER}
              onChange={(e) => setEntry(e.target.value)}
              aria-labelledby="entry-page-label"
              aria-describedby="entry-hint"
            />,
            page,
          )}
        </>
      ) : (
        <Field id="entry" label="Your school day" hint={HINT}>
          <textarea
            id="entry"
            ref={textRef}
            className="journal-form__text"
            rows={5}
            value={entry}
            placeholder={PLACEHOLDER}
            onChange={(e) => setEntry(e.target.value)}
            aria-describedby="entry-hint"
          />
        </Field>
      )}
      <LeadPicker value={lead} onChange={setLead} liveOnly={mode === 'bank'} disabled={pending} />
      <IntensitySelector value={intensity} onChange={onIntensityChange} />
      <Button type="submit" disabled={!canSubmit}>
        {pending ? 'Writing…' : 'Let the diary write back'}
      </Button>
    </form>
  );
}
