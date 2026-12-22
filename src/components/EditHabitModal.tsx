import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { GoalDirection, Habit, getDefaultMidThreshold, isMaxHabit, isNumericHabit } from '../data/habits';

interface EditHabitModalProps {
  habit: Habit | null;
  onClose: () => void;
  onSave: (updated: Habit) => void;
}

const EMOJI_SUGGESTIONS = ['📲', '😴', '🧠', '⏰', '🧘', '🏋', '🧑‍💻', '💬', '🗣', '🎯', '📚', '📵', '📜', '✨'];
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

export function EditHabitModal({ habit, onClose, onSave }: EditHabitModalProps) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [color, setColor] = useState('#0f766e');
  const [question, setQuestion] = useState('');
  const [goal, setGoal] = useState('7');
  const [unit, setUnit] = useState('');
  const [direction, setDirection] = useState<GoalDirection>('min');
  const [reminderTime, setReminderTime] = useState('');
  const [reminderDays, setReminderDays] = useState('Any day of the week');
  const [notes, setNotes] = useState('');
  const [okThreshold, setOkThreshold] = useState('');
  const [midThreshold, setMidThreshold] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!habit) return;
    setName(habit.name);
    setEmoji(habit.emoji);
    setColor(habit.color);
    setQuestion(habit.question || '');
    setGoal(String(habit.goal));
    setUnit(habit.unit || '');
    setDirection(habit.direction || 'min');
    setReminderTime(habit.reminderTime || '');
    setReminderDays(habit.reminderDays || 'Any day of the week');
    setNotes(habit.notes || '');
    setOkThreshold(String(habit.okThreshold ?? habit.goal));
    setMidThreshold(String(habit.midThreshold ?? getDefaultMidThreshold(habit)));
    setError('');
  }, [habit]);

  useEffect(() => {
    if (!habit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [habit, onClose]);

  if (!habit) return null;

  const numeric = isNumericHabit(habit);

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

    const parsedOk = parseFloat(okThreshold);
    const parsedMid = parseFloat(midThreshold);

    onSave({
      ...habit,
      name: trimmed,
      emoji: emoji.trim() || habit.emoji,
      color,
      goal: numeric ? parsedGoal : Math.min(7, Math.max(1, Math.round(parsedGoal))),
      unit: numeric ? unit.trim() || habit.unit || 'hrs' : undefined,
      direction: numeric ? direction : undefined,
      question: question.trim() || undefined,
      reminderTime: reminderTime.trim() || undefined,
      reminderDays: reminderTime.trim() ? reminderDays : undefined,
      notes: notes.trim() || undefined,
      okThreshold: Number.isNaN(parsedOk) ? undefined : parsedOk,
      midThreshold: Number.isNaN(parsedMid) ? undefined : parsedMid,
    });
    onClose();
  };

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Edit habit"
    >
      <div className="loop-popup add-habit-modal" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="add-habit-head">
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Edit habit</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="add-habit-form">
          <label className="field">
            <span>Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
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

          <label className="field">
            <span>Question</span>
            <input
              type="text"
              placeholder="e.g. Did you take away your phone?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={80}
            />
          </label>

          {numeric ? (
            <div className="measurable-row">
              <label className="field">
                <span>Unit</span>
                <input
                  type="text"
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
            </div>
          ) : (
            <div className="field">
              <span>Frequency (times per week)</span>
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
          )}

          <div className="measurable-row">
            <label className="field">
              <span>Reminder</span>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                style={{
                  height: 40,
                  padding: '0 10px',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg)',
                  color: 'var(--ink)',
                  font: 'inherit',
                }}
              />
            </label>
            <label className="field">
              <span>Days</span>
              <select
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                style={{
                  height: 40,
                  padding: '0 10px',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg)',
                  color: 'var(--ink)',
                  font: 'inherit',
                }}
              >
                <option value="Any day of the week">Any day of the week</option>
                <option value="Weekdays (Mon–Fri)">Weekdays (Mon–Fri)</option>
                <option value="Weekends (Sat–Sun)">Weekends (Sat–Sun)</option>
              </select>
            </label>
          </div>

          <div className="field">
            <span>Weekly Colors ({isMaxHabit(habit) ? '≤ max' : '≥ min'})</span>
            <div className="measurable-row">
              <label className="field">
                <span style={{ color: 'var(--ok-ink)' }}>Green (Goal Met)</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={okThreshold}
                  onChange={(e) => setOkThreshold(e.target.value)}
                />
              </label>
              <label className="field">
                <span style={{ color: 'var(--mid-ink)' }}>Blue (Close)</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={midThreshold}
                  onChange={(e) => setMidThreshold(e.target.value)}
                />
              </label>
            </div>
            <span style={{ fontSize: 11, color: 'var(--dim)', textTransform: 'none', fontWeight: 500 }}>
              Values beyond Blue are shown in Red in the Weeks table.
            </span>
          </div>

          <label className="field">
            <span>Notes (Optional)</span>
            <input
              type="text"
              placeholder="(Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={120}
            />
          </label>

          {error && <div className="status-msg error">{error}</div>}

          <div className="btn-row" style={{ marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
