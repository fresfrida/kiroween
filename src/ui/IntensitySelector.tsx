/**
 * Intensity 1..5 selector with radio-group semantics (keyboard operable: arrow
 * keys move, space/enter select via native radios). Shows the chosen level's
 * label from the shared INTENSITY_LABELS — nothing else defines those words.
 * Under the row, the two ends of the scale make it read as a ladder.
 */

import type { Intensity } from '../shared/timeline';
import { INTENSITY_LABELS, INTENSITY_VALUES } from '../shared/timeline';
import { Badge } from './Badge';

interface IntensitySelectorProps {
  value: Intensity;
  onChange(value: Intensity): void;
}

export function IntensitySelector({ value, onChange }: IntensitySelectorProps) {
  return (
    <fieldset className="intensity">
      <legend className="field__label">Intensity</legend>
      <div className="intensity__row" role="radiogroup" aria-label="Story intensity 1 to 5">
        {INTENSITY_VALUES.map((level) => {
          const id = `intensity-${level}`;
          const checked = value === level;
          return (
            <label key={level} className={`intensity__option ${checked ? 'is-selected' : ''}`} htmlFor={id}>
              <input
                type="radio"
                id={id}
                name="intensity"
                value={level}
                checked={checked}
                onChange={() => onChange(level)}
              />
              <span className="intensity__num" aria-hidden="true">
                {level}
              </span>
              <span className="visually-hidden">
                Level {level}, {INTENSITY_LABELS[level]}
              </span>
            </label>
          );
        })}
      </div>
      {/* The two ends of the ladder, under 1 and 5 (brief 02f item 5). Each
          radio already names its own label, so this is for the eye only. */}
      <div className="intensity__ends" aria-hidden="true">
        <span>{INTENSITY_LABELS[1]}</span>
        <span>{INTENSITY_LABELS[5]}</span>
      </div>
      <Badge tone={value >= 4 ? 'blood' : 'glow'} aria-live="polite">
        {value} · {INTENSITY_LABELS[value]}
      </Badge>
    </fieldset>
  );
}
