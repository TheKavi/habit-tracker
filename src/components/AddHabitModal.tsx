import { useEffect, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { GoalDirection, Habit } from '../data/habits';

interface AddHabitModalProps {
  open: boolean;
  onClose: () => void;
  onAddHabit: (habit: Habit) => void;
}

const EMOJI_SUGGESTIONS = ['✨', '💧', '🏃', '📖', '🧘', '💪', '🥗', '🎸', '✍️', '💊', '🛌', '🧠'];
const COLOR_SWATCHES = [
  '#0f766e',
  '#047857',
  '#1d4ed8',
  '#7c3aed',
  '#b45309',
  '#c2410c',
  '#dc2626',
  '#4d7c0f',
];

export function AddHabitModal({ open, onClose, onAddHabit }: AddHabitModalProps) {
  const [step, setStep] = useState<'choose' | 'form'>('choose');
  const [habitType, setHabitType] = useState<'standard' | 'measurable'>('standard');
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [color, setColor] = useState('#0f766e');
  const [goal, setGoal] = useState<string>('7');
  const [unit, setUnit] = useState('mins');
  const [direction, setDirection] = useState<GoalDirection>('min');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const resetAndClose = () => {
    setStep('choose');
    setName('');
    setEmoji('✨');
    setColor('#0f766e');
    setGoal('7');
    setUnit('mins');
    setDirection('min');
    setError('');
    onClose();
  };

  const handleSelectType = (type: 'standard' | 'measurable') => {
    setHabitType(type);
    setGoal(type === 'standard' ? '7' : '150');
    setStep('form');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a habit name.');
      return;
    }

    const parsedGoal = parseFloat(goal);
    if (Number.isNaN(parsedGoal) || parsedGoal <= 0) {
      setError('Please enter a valid positive weekly goal.');
      return;
    }

    const id = `custom_${Date.now().toString(36)}`;
    const newHabit: Habit =
      habitType === 'standard'
        ? {
            id,
            name: trimmed,
            emoji: emoji.trim() || '✨',
            goal: Math.min(7, Math.max(1, Math.round(parsedGoal))),
            color,
            kind: 'standard',
          }
        : {
            id,
            name: trimmed,
            emoji: emoji.trim() || '✨',
            goal: parsedGoal,
            color,
            kind: 'measurable',
            unit: unit.trim() || 'units',
            direction,
          };

    onAddHabit(newHabit);
    resetAndClose();
  };

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Add new habit"
    >
      <div className="loop-popup add-habit-modal">
        <div className="add-habit-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {step === 'form' && (
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setStep('choose')}
                aria-label="Back to habit type"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
              {step === 'choose'
                ? 'Add Habit'
                : habitType === 'standard'
                ? 'New Yes or No Habit'
                : 'New Measurable Habit'}
            </h2>
          </div>
          <button type="button" className="btn btn-icon" onClick={resetAndClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {step === 'choose' ? (
          <div className="type-chooser">
            <button
              type="button"
              className="type-card"
              onClick={() => handleSelectType('standard')}
            >
              <b>Yes or No</b>
              <span>
                e.g. Did you wake up early today? Did you exercise? Did you play chess?
              </span>
            </button>

            <button
              type="button"
              className="type-card"
              onClick={() => handleSelectType('measurable')}
            >
              <b>Measurable</b>
              <span>
                e.g. How many miles did you run today? How many pages did you read?
              </span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="add-habit-form">
            <label className="field">
              <span>Habit Name</span>
              <input
                type="text"
                placeholder={habitType === 'standard' ? 'e.g. Wake up early' : 'e.g. Read pages'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                maxLength={32}
              />
            </label>

            <div className="field">
              <span>Icon</span>
              <div className="emoji-row">
                {EMOJI_SUGGESTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`emoji-chip ${emoji === em ? 'active' : ''}`}
                    onClick={() => setEmoji(em)}
                  >
                    {em}
                  </button>
                ))}
                <input
                  type="text"
                  className="emoji-custom"
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  aria-label="Custom emoji"
                  maxLength={4}
                />
              </div>
            </div>

            <div className="field">
              <span>Color</span>
              <div className="color-row">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-dot ${color === c ? 'active' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setColor(c)}
                    aria-label={`Color ${c}`}
                  >
                    {color === c && <Check size={14} color="#fff" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>

            {habitType === 'standard' ? (
              <div className="field">
                <span>Weekly Goal (days per week)</span>
                <div className="goal-days-row">
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`preset-btn ${Number(goal) === d ? 'active' : ''}`}
                      onClick={() => setGoal(String(d))}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="measurable-row">
                <label className="field">
                  <span>Unit</span>
                  <input
                    type="text"
                    placeholder="e.g. pages, mins, km"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    maxLength={12}
                  />
                </label>

                <label className="field">
                  <span>Weekly Goal</span>
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                  />
                </label>

                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <span>Target Type</span>
                  <div className="btn-row">
                    <button
                      type="button"
                      className={`btn ${direction === 'min' ? 'btn-primary' : ''}`}
                      onClick={() => setDirection('min')}
                    >
                      At least (≥ goal)
                    </button>
                    <button
                      type="button"
                      className={`btn ${direction === 'max' ? 'btn-primary' : ''}`}
                      onClick={() => setDirection('max')}
                    >
                      At most (≤ goal)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {error && <div className="status-msg error">{error}</div>}

            <div className="btn-row" style={{ marginTop: 4 }}>
              <button type="button" className="btn" onClick={resetAndClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Habit
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
