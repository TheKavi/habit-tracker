import { useState } from 'react';
import {
  GoalDirection,
  Habit,
  TargetPeriod,
  formatNumber,
  isHHMMUnit,
  parseHHMMInput,
} from '../data/habits';
import { DaysPerWeekField, HabitIdentityFields } from './HabitFormFields';
import { BottomSheet, Segmented } from './ui';

interface AddHabitModalProps {
  open: boolean;
  onClose: () => void;
  onAddHabit: (habit: Habit) => void;
}

const TYPES = [
  ['standard', 'Yes or no'],
  ['measurable', 'Measurable'],
] as const;
const PERIODS = [
  ['day', 'Daily'],
  ['week', 'Weekly'],
] as const;
const DIRECTIONS = [
  ['min', 'At least'],
  ['max', 'At most'],
] as const;
const UNITS = ['mins', 'hrs', 'pages', 'km', 'HH:MM'];

export function AddHabitModal({ open, onClose, onAddHabit }: AddHabitModalProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="New habit">
      <AddHabitForm onClose={onClose} onAddHabit={onAddHabit} />
    </BottomSheet>
  );
}

function AddHabitForm({ onClose, onAddHabit }: Omit<AddHabitModalProps, 'open'>) {
  const [habitType, setHabitType] = useState<'standard' | 'measurable'>('standard');
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [color, setColor] = useState('#0f766e');
  const [days, setDays] = useState(7);
  const [target, setTarget] = useState('20');
  const [unit, setUnit] = useState('mins');
  const [period, setPeriod] = useState<TargetPeriod>('day');
  const [direction, setDirection] = useState<GoalDirection>('min');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a habit name.');
      return;
    }
    const base = {
      id: `custom_${Date.now().toString(36)}`,
      name: trimmed,
      emoji: emoji.trim() || '✨',
      color,
    };

    if (habitType === 'standard') {
      onAddHabit({ ...base, goal: days, kind: 'standard' });
      onClose();
      return;
    }

    const parsed = isHHMMUnit(unit) ? parseHHMMInput(target) : parseFloat(target);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setError('Please enter a target above zero.');
      return;
    }
    onAddHabit({
      ...base,
      goal: period === 'day' ? formatNumber(parsed * 7) : parsed,
      kind: 'measurable',
      unit: unit.trim() || 'units',
      direction,
      targetValue: parsed,
      targetPeriod: period,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="sheet-form">
      <HabitIdentityFields
        name={name}
        emoji={emoji}
        color={color}
        onName={setName}
        onEmoji={setEmoji}
        onColor={setColor}
        autoFocus
      />

      <div className="field">
        <span>Type</span>
        <Segmented options={TYPES} value={habitType} onChange={setHabitType} label="Habit type" />
        <small className="hint">
          {habitType === 'standard'
            ? 'Tick it off once a day.'
            : 'Log a number, such as pages or minutes.'}
        </small>
      </div>

      {habitType === 'standard' ? (
        <DaysPerWeekField days={days} onChange={setDays} />
      ) : (
        <>
          <div className="field">
            <span>How often</span>
            <Segmented options={PERIODS} value={period} onChange={setPeriod} label="How often" />
          </div>
          <div className="field">
            <span>Goal</span>
            <Segmented options={DIRECTIONS} value={direction} onChange={setDirection} label="Goal type" />
          </div>
          <div className="two-col">
            <label className="field">
              <span>{isHHMMUnit(unit) ? 'Target (HH:MM)' : 'Target'}</span>
              <input
                type={isHHMMUnit(unit) ? 'text' : 'number'}
                inputMode={isHHMMUnit(unit) ? undefined : 'decimal'}
                step="any"
                placeholder={isHHMMUnit(unit) ? '0:45' : undefined}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Unit</span>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                maxLength={12}
              />
            </label>
          </div>
          <div className="choice-row five">
            {UNITS.map((u) => (
              <button
                key={u}
                type="button"
                className={`choice ${unit === u ? 'active' : ''}`}
                aria-pressed={unit === u}
                onClick={() => {
                  if (isHHMMUnit(u) !== isHHMMUnit(unit)) setTarget(isHHMMUnit(u) ? '0:45' : '20');
                  setUnit(u);
                }}
              >
                {u}
              </button>
            ))}
          </div>
        </>
      )}

      {error && (
        <div className="status-msg error" role="alert">
          {error}
        </div>
      )}

      <div className="sheet-actions sticky">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save habit
        </button>
      </div>
    </form>
  );
}
