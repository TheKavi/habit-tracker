import { Check } from 'lucide-react';
import { habitColor } from './ui';

export const COLOR_SWATCHES = [
  '#0f766e',
  '#047857',
  '#1d4ed8',
  '#7c3aed',
  '#b45309',
  '#c2410c',
  '#dc2626',
  '#4d7c0f',
];

const ICONS = [
  '✨', '💧', '🏃', '🏋', '🧘', '📚', '✍️',
  '😴', '⏰', '🥗', '🍎', '💊', '🧠', '🎯',
  '💻', '🎸', '🎨', '🗣', '💰', '🧹', '🚭',
];

/** Name + icon + color: the identity part shared by the add and edit forms. */
export function HabitIdentityFields({
  name,
  emoji,
  color,
  onName,
  onEmoji,
  onColor,
  autoFocus,
}: {
  name: string;
  emoji: string;
  color: string;
  onName: (v: string) => void;
  onEmoji: (v: string) => void;
  onColor: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <>
      <div className="identity-row">
        <span className="habit-icon large" style={habitColor(color)} aria-hidden="true">
          {emoji}
        </span>
        <label className="field">
          <span>Name</span>
          <input
            type="text"
            placeholder="e.g. Read before bed"
            value={name}
            onChange={(e) => onName(e.target.value)}
            maxLength={32}
            autoFocus={autoFocus}
          />
        </label>
      </div>

      <div className="field">
        <span>Icon</span>
        <div className="icon-grid">
          {ICONS.map((i) => (
            <button
              key={i}
              type="button"
              className={emoji === i ? 'active' : ''}
              aria-pressed={emoji === i}
              aria-label={`Icon ${i}`}
              onClick={() => onEmoji(i)}
            >
              {i}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={emoji}
          onChange={(e) => onEmoji(e.target.value)}
          aria-label="Or type any emoji"
          placeholder="Or type any emoji"
          maxLength={8}
        />
      </div>

      <div className="field">
        <span>Color</span>
        <div className="color-row">
          {(COLOR_SWATCHES.includes(color) ? COLOR_SWATCHES : [color, ...COLOR_SWATCHES.slice(1)]).map(
            (c) => (
              <button
                key={c}
                type="button"
                className={`color-dot ${color === c ? 'active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => onColor(c)}
                aria-pressed={color === c}
                aria-label={`Color ${c}`}
              >
                {color === c && <Check size={18} color="#fff" strokeWidth={3} />}
              </button>
            )
          )}
        </div>
      </div>
    </>
  );
}

/** Daily, or a number of days per week. Stored as the existing 1–7 weekly goal. */
export function DaysPerWeekField({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  return (
    <div className="field">
      <span>How often</span>
      <div className="segmented" role="group" aria-label="How often">
        <button
          type="button"
          className={days === 7 ? 'active' : ''}
          aria-pressed={days === 7}
          onClick={() => onChange(7)}
        >
          Daily
        </button>
        <button
          type="button"
          className={days < 7 ? 'active' : ''}
          aria-pressed={days < 7}
          onClick={() => days === 7 && onChange(3)}
        >
          Weekly
        </button>
      </div>
      {days < 7 && (
        <>
          <div className="choice-row six" role="group" aria-label="Days per week">
            {[1, 2, 3, 4, 5, 6].map((d) => (
              <button
                key={d}
                type="button"
                className={`choice ${days === d ? 'active' : ''}`}
                aria-pressed={days === d}
                onClick={() => onChange(d)}
              >
                {d}
              </button>
            ))}
          </div>
          <small className="hint">
            {days === 1 ? '1 day' : `${days} days`} a week. The other days are free.
          </small>
        </>
      )}
    </div>
  );
}
