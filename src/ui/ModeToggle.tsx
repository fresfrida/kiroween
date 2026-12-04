/**
 * The production-mode toggle: "Live AI" vs "Story Bank". A labelled radio group
 * (keyboard operable: arrows move, space/enter select), styled with tokens. The
 * parent owns the mode state (persisted via useMode); this is presentational.
 */

import type { Mode } from '../lib/produceStory';

interface ModeToggleProps {
  value: Mode;
  onChange(mode: Mode): void;
  /** Disabled while a story is being produced. */
  disabled?: boolean;
}

/** The Owner's words (brief 02f item 3; the final full stops TENTATIVE). */
const OPTIONS: { mode: Mode; label: string; hint: string }[] = [
  { mode: 'live', label: 'Live AI', hint: 'The diary writes a new story.' },
  { mode: 'bank', label: 'Story Bank', hint: 'Replays the closest saved story. This is not AI generated.' },
];

export function ModeToggle({ value, onChange, disabled = false }: ModeToggleProps) {
  return (
    <fieldset className="mode-toggle" disabled={disabled}>
      <legend className="field__label">Mode</legend>
      <div className="mode-toggle__row" role="radiogroup" aria-label="Story production mode">
        {OPTIONS.map(({ mode, label, hint }) => {
          const id = `mode-${mode}`;
          const checked = value === mode;
          return (
            <label key={mode} className={`mode-toggle__option ${checked ? 'is-selected' : ''}`} htmlFor={id}>
              <input
                type="radio"
                id={id}
                name="mode"
                value={mode}
                checked={checked}
                onChange={() => onChange(mode)}
              />
              <span className="mode-toggle__label">{label}</span>
              <span className="mode-toggle__hint">{hint}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
