import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  GoalDirection,
  Habit,
  TargetPeriod,
  formatNumber,
  getDefaultMidThreshold,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';

interface EditHabitModalProps {
  habit: Habit | null;
  onClose: () => void;
  onSave: (updated: Habit) => void;
}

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

const UNIT_SUGGESTIONS = ['Time', 'HH:MM:SS', 'hrs', 'mins', 'reps', 'pages'];

export function EditHabitModal({ habit, onClose, onSave }: EditHabitModalProps) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [color, setColor] = useState('#0f766e');
  const [question, setQuestion] = useState('');
  const [goal, setGoal] = useState('7');
  const [unit, setUnit] = useState('Time');
  const [targetPeriod, setTargetPeriod] = useState<TargetPeriod>('week');
  const [direction, setDirection] = useState<GoalDirection>('min');
  const [reminderTime, setReminderTime] = useState('');
  const [reminderDays, setReminderDays] = useState('Any day of the week');
  const [notes, setNotes] = useState('');
  const [okThreshold, setOkThreshold] = useState('');
  const [midThreshold, setMidThreshold] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!habit) return;
    const isMeasurable = isNumericHabit(habit) || habit.kind === 'sc';
    setName(habit.name);
    setEmoji(habit.emoji);
    setColor(habit.color);
    setQuestion(habit.question || '');
    setGoal(
      isMeasurable
        ? String(habit.targetValue ?? (habit.kind === 'sc' ? 0 : habit.goal))
        : String(habit.goal)
    );
    setUnit(habit.unit || (habit.kind === 'sc' ? 'Time' : habit.kind === 'yt' ? 'hrs' : 'reps'));
    setTargetPeriod(habit.targetPeriod || (habit.kind === 'sc' ? 'day' : 'week'));
    setDirection(habit.direction || (habit.kind === 'yt' || habit.kind === 'sc' ? 'max' : 'min'));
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

  const isMeasurable = isNumericHabit(habit) || habit.kind === 'sc';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a habit name.');
      return;
    }
    const parsedGoal = parseFloat(goal);
    if (Number.isNaN(parsedGoal) || parsedGoal < 0 || (!isMeasurable && parsedGoal <= 0)) {
      setError('Please enter a valid target.');
      return;
    }

    const parsedOk = parseFloat(okThreshold);
    const parsedMid = parseFloat(midThreshold);

    const computedWeeklyGoal =
      habit.kind === 'sc'
        ? habit.goal
        : !isMeasurable
        ? Math.min(7, Math.max(1, Math.round(parsedGoal)))
        : targetPeriod === 'day'
        ? formatNumber(parsedGoal * 7)
        : targetPeriod === 'month'
        ? formatNumber(parsedGoal / 4.33)
        : parsedGoal;

    onSave({
      ...habit,
      name: trimmed,
      emoji: emoji.trim() || habit.emoji,
      color,
      goal: computedWeeklyGoal,
      unit: isMeasurable ? unit.trim() || 'Time' : undefined,
      direction: isMeasurable ? direction : undefined,
      targetValue: isMeasurable ? parsedGoal : undefined,
      targetPeriod: isMeasurable ? targetPeriod : undefined,
      question: isMeasurable ? undefined : question.trim() || undefined,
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
          <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 10 }}>
            <label className="field">
              <span>Icon</span>
              <input
                type="text"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                aria-label="Habit emoji icon"
                style={{ textAlign: 'center', fontSize: 20, padding: 0 }}
                maxLength={4}
              />
            </label>
            <label className="field">
              <span>Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
              />
            </label>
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

          {isMeasurable ? (
            <>
              <div className="field">
                <span>Unit</span>
                <input
                  type="text"
                  placeholder="e.g. Time, HH:MM:SS, reps"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  maxLength={14}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 2 }}>
                  {UNIT_SUGGESTIONS.map((u) => (
                    <button
                      key={u}
                      type="button"
                      className={`preset-btn ${unit === u ? 'active' : ''}`}
                      onClick={() => setUnit(u)}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              <div className="measurable-row">
                <label className="field">
                  <span>Target</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Frequency</span>
                  <select
                    value={targetPeriod}
                    onChange={(e) => setTargetPeriod(e.target.value as TargetPeriod)}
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
                    <option value="day">Every day</option>
                    <option value="week">Every week</option>
                    <option value="month">Every month</option>
                  </select>
                </label>
              </div>

              <label className="field">
                <span>Target Type</span>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as GoalDirection)}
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
                  <option value="min">At least (≥)</option>
                  <option value="max">At most (≤)</option>
                </select>
              </label>
            </>
          ) : (
            <>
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
            </>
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
