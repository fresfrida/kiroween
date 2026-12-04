/**
 * "Who leads tonight?" (brief 02f item 7, TENTATIVE copy): a radio group of the
 * six characters' portrait chips plus "Surprise me" (the default), in the same
 * plate style as Mode. Story Bank replays saved stories, so there the picker
 * stays visible but dims, with the note "Live AI only".
 */

import { CAST } from '../shared/cast';
import { SURPRISE, type LeadChoice } from '../lib/lead';
import { CharacterChip } from './CharacterChip';

const LEGEND = 'Who leads tonight?';
const SURPRISE_LABEL = 'Surprise me';
const LIVE_ONLY = 'Live AI only';

interface LeadPickerProps {
  value: LeadChoice;
  onChange(value: LeadChoice): void;
  /** Story Bank is selected: the lead does nothing there. */
  liveOnly?: boolean;
  /** A story is being produced. */
  disabled?: boolean;
}

const OPTIONS: { value: LeadChoice; name: string }[] = [
  ...CAST.map((c) => ({ value: c.id as LeadChoice, name: c.name })),
  { value: SURPRISE, name: SURPRISE_LABEL },
];

export function LeadPicker({ value, onChange, liveOnly = false, disabled = false }: LeadPickerProps) {
  return (
    <fieldset
      className={`lead-picker ${liveOnly ? 'is-dimmed' : ''}`.trim()}
      disabled={disabled || liveOnly}
      aria-describedby={liveOnly ? 'lead-live-only' : undefined}
    >
      <legend className="field__label lead-picker__legend">{LEGEND}</legend>
      {liveOnly ? (
        <p className="lead-picker__note" id="lead-live-only">
          {LIVE_ONLY}
        </p>
      ) : null}
      <div className="lead-picker__grid" role="radiogroup" aria-label={LEGEND}>
        {OPTIONS.map((o) => {
          const id = `lead-${o.value}`;
          const checked = value === o.value;
          return (
            <label key={o.value} className={`lead-picker__option ${checked ? 'is-selected' : ''}`} htmlFor={id}>
              <input type="radio" id={id} name="lead" value={o.value} checked={checked} onChange={() => onChange(o.value)} />
              {o.value === SURPRISE ? (
                <span className="char-chip char-chip--surprise" aria-hidden="true">
                  ?
                </span>
              ) : (
                <CharacterChip id={o.value} />
              )}
              <span className="lead-picker__name">{o.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
