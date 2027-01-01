import { useEffect, useState } from 'react';
import {
  GoalDirection,
  Habit,
  TargetPeriod,
  formatHHMM,
  formatNumber,
  getDefaultMidThreshold,
  isHHMMUnit,
  isMaxHabit,
  isNumericHabit,
  parseHHMMInput,
} from '../data/habits';
import { DaysPerWeekField, HabitIdentityFields } from './HabitFormFields';
import { BottomSheet, Segmented } from './ui';

interface EditHabitModalProps {
  habit: Habit | null;
  onClose: () => void;
  onSave: (updated: Habit) => void;
}

const UNIT_SUGGESTIONS = ['Time', 'HH:MM', 'hrs', 'pages', 'reps'];
const PERIODS = [
  ['day', 'Daily'],
  ['week', 'Weekly'],
  ['month', 'Monthly'],
] as const;
const DIRECTIONS = [
  ['min', 'At least'],
  ['max', 'At most'],
] as const;
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
const DAY_SHORT_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseReminderDays(str?: string): number[] {
  if (!str || str === 'Daily' || str === 'Any day of the week') {
    return [0, 1, 2, 3, 4, 5, 6];
  }
  if (str.startsWith('Weekdays')) return [1, 2, 3, 4, 5];
  if (str.startsWith('Weekends')) return [0, 6];
  const matched: number[] = [];
  DAY_SHORT_NAMES.forEach((name, idx) => {
    if (str.includes(name)) matched.push(idx);
  });
  return matched.length > 0 ? matched : [0, 1, 2, 3, 4, 5, 6];
}

function formatReminderDays(days: number[]): string {
  if (days.length === 7 || days.length === 0) return 'Daily';
  return days.map((d) => DAY_SHORT_NAMES[d]).join(', ');
}

export function EditHabitModal({ habit, onClose, onSave }: EditHabitModalProps) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [color, setColor] = useState('#0f766e');
  const [goal, setGoal] = useState('7');
  const [unit, setUnit] = useState('Time');
  const [targetPeriod, setTargetPeriod] = useState<TargetPeriod>('week');
  const [direction, setDirection] = useState<GoalDirection>('min');
  const [reminderTime, setReminderTime] = useState('');
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [notes, setNotes] = useState('');
  const [okThreshold, setOkThreshold] = useState('');
  const [midThreshold, setMidThreshold] = useState('');
  const [showSplitBox, setShowSplitBox] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!habit) return;
    const isMeasurable = isNumericHabit(habit) || habit.kind === 'sc';
    setName(habit.name);
    setEmoji(habit.emoji);
    setColor(habit.color);
    const resolvedUnit =
      habit.unit || (habit.kind === 'sc' ? 'Time' : habit.kind === 'yt' ? 'hrs' : 'reps');
    const rawTarget = isMeasurable
      ? habit.targetValue ?? (habit.kind === 'sc' ? 0 : habit.goal)
      : habit.goal;
    setGoal(
      isMeasurable && isHHMMUnit(resolvedUnit) ? formatHHMM(rawTarget) : String(rawTarget)
    );
    setUnit(resolvedUnit);
    setTargetPeriod(habit.targetPeriod || (habit.kind === 'sc' ? 'day' : 'week'));
    setDirection(habit.direction || (habit.kind === 'yt' || habit.kind === 'sc' ? 'max' : 'min'));
    setReminderTime(habit.reminderTime || '');
    setSelectedDays(parseReminderDays(habit.reminderDays));
    setNotes(habit.notes || '');
    setOkThreshold(String(habit.okThreshold ?? habit.goal));
    setMidThreshold(String(habit.midThreshold ?? getDefaultMidThreshold(habit)));
    setShowSplitBox(habit.showSplitBox ?? habit.kind === 'sc');
    setError('');
  }, [habit]);

  if (!habit) return null;

  const isMeasurable = isNumericHabit(habit) || habit.kind === 'sc';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a habit name.');
      return;
    }
    const parsedGoal = isMeasurable && isHHMMUnit(unit) ? parseHHMMInput(goal) : parseFloat(goal);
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
      targetPeriod: isMeasurable ? targetPeriod : computedWeeklyGoal === 7 ? 'day' : 'week',
      question: undefined,
      reminderTime: reminderTime.trim() || undefined,
      reminderDays: reminderTime.trim() ? formatReminderDays(selectedDays) : undefined,
      notes: isMeasurable ? notes.trim() || undefined : undefined,
      // Left at the default: keep following the goal instead of freezing the old number.
      okThreshold:
        Number.isNaN(parsedOk) || parsedOk === habit.goal ? undefined : parsedOk,
      midThreshold:
        Number.isNaN(parsedMid) || parsedMid === getDefaultMidThreshold(habit)
          ? undefined
          : parsedMid,
      showSplitBox: isMeasurable ? showSplitBox : undefined,
    });
    onClose();
  };

  return (
    <BottomSheet open onClose={onClose} title="Edit habit">
      <form onSubmit={handleSubmit} className="sheet-form">
          <HabitIdentityFields
            name={name}
            emoji={emoji}
            color={color}
            onName={setName}
            onEmoji={setEmoji}
            onColor={setColor}
          />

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
                <div className="choice-row five">
                  {UNIT_SUGGESTIONS.map((u) => (
                    <button
                      key={u}
                      type="button"
                      className={`choice ${unit === u ? 'active' : ''}`}
                      onClick={() => setUnit(u)}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              <label className="field">
                <span>{isHHMMUnit(unit) ? 'Target (HH:MM)' : 'Target'}</span>
                <input
                  type={isHHMMUnit(unit) ? 'text' : 'number'}
                  step={isHHMMUnit(unit) ? undefined : 'any'}
                  min={isHHMMUnit(unit) ? undefined : '0'}
                  placeholder={isHHMMUnit(unit) ? 'e.g. 0:45' : undefined}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </label>

              <div className="field">
                <span>How often</span>
                <Segmented
                  options={PERIODS}
                  value={targetPeriod}
                  onChange={setTargetPeriod}
                  label="How often"
                />
              </div>

              <div className="field">
                <span>Goal</span>
                <Segmented
                  options={DIRECTIONS}
                  value={direction}
                  onChange={setDirection}
                  label="Goal type"
                />
              </div>
            </>
          ) : (
            <DaysPerWeekField
              days={Math.min(7, Math.max(1, Math.round(Number(goal)) || 7))}
              onChange={(d) => setGoal(String(d))}
            />
          )}

          <label className="field">
            <span>Reminder</span>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />
          </label>

          <div className="field">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="field-label">
                Reminder days
              </span>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedDays.length === 7}
                  onChange={(e) => {
                    setSelectedDays(e.target.checked ? [0, 1, 2, 3, 4, 5, 6] : []);
                  }}
                  style={{ width: 16, height: 16, accentColor: 'var(--acc)' }}
                />
                Daily
              </label>
            </div>
            <div className="choice-row seven">
              {DAY_LETTERS.map((letter, idx) => {
                const active = selectedDays.includes(idx);
                return (
                  <button
                    key={`${letter}-${idx}`}
                    type="button"
                    className={`choice ${active ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedDays((prev) =>
                        prev.includes(idx)
                          ? prev.filter((d) => d !== idx)
                          : [...prev, idx].sort((a, b) => a - b)
                      );
                    }}
                    aria-pressed={active}
                    aria-label={DAY_SHORT_NAMES[idx]}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>

          <details className="advanced">
          <summary>Advanced</summary>
          <div className="field">
            <span>Weekly Colors ({isMaxHabit(habit) ? '≤ max' : '≥ min'})</span>
            <div className="two-col">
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
              Values beyond Blue are shown in red in Statistics → History.
            </span>
          </div>

          {isMeasurable && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--line)',
                background: 'var(--card-alt)',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>Split Box (Total / Days)</div>
                <div style={{ fontSize: 11, color: 'var(--dim)' }}>
                  Show total and days met together in History
                </div>
              </div>
              <input
                type="checkbox"
                checked={showSplitBox}
                onChange={(e) => setShowSplitBox(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--acc)' }}
              />
            </label>
          )}

          </details>

          {isMeasurable && (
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
          )}

          {error && <div className="status-msg error">{error}</div>}

          <div className="sheet-actions sticky">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save changes
            </button>
          </div>
      </form>
    </BottomSheet>
  );
}
