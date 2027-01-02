export type HabitKind = 'standard' | 'sc' | 'yt' | 'measurable';
export type GoalDirection = 'min' | 'max';
export type TargetPeriod = 'day' | 'week' | 'month';

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  goal: number;
  color: string;
  kind: HabitKind;
  unit?: string;
  direction?: GoalDirection;
  targetValue?: number;
  targetPeriod?: TargetPeriod;
  question?: string;
  reminderTime?: string;
  reminderDays?: string;
  notes?: string;
  okThreshold?: number;
  midThreshold?: number;
  showSplitBox?: boolean;
  todoTitle?: string;
}

export const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export const MONTH_WEEK_COUNTS = [5, 4, 4, 5, 4, 4, 5, 4, 5, 4, 4, 5] as const;

export const TOTAL_WEEKS = 53;

/** Maps each week index (0..52) to its month index (0..11). */
export const WEEK_TO_MONTH: number[] = (() => {
  const mof: number[] = [];
  MONTH_WEEK_COUNTS.forEach((count, monthIdx) => {
    for (let i = 0; i < count; i++) {
      mof.push(monthIdx);
    }
  });
  return mof;
})();

export const DEFAULT_HABITS: Habit[] = [
  { id: 'away', name: 'Away 10:40', emoji: '📲', goal: 7, color: '#b45309', kind: 'standard' },
  { id: 'pm11', name: '11:00 PM', emoji: '😴', goal: 7, color: '#c2410c', kind: 'standard' },
  { id: 'sc', name: 'Self Control', emoji: '🧠', goal: 7, color: '#a16207', kind: 'sc', unit: 'Time', direction: 'max', targetValue: 0, targetPeriod: 'day', showSplitBox: true },
  { id: 'am6', name: '6:00 AM', emoji: '⏰', goal: 7, color: '#047857', kind: 'standard' },
  { id: 'med', name: 'Meditation', emoji: '🧘', goal: 7, color: '#047857', kind: 'standard' },
  { id: 'wo', name: 'Workout', emoji: '🏋', goal: 7, color: '#047857', kind: 'standard' },
  { id: 'prog', name: 'Programming', emoji: '🧑‍💻', goal: 6, color: '#4d7c0f', kind: 'standard' },
  { id: 'ep1', name: 'EP 1', emoji: '💬', goal: 6, color: '#a16207', kind: 'standard' },
  { id: 'ep2', name: 'EP 2', emoji: '🗣', goal: 6, color: '#a16207', kind: 'standard' },
  { id: 'mis', name: 'Next Mission', emoji: '🎯', goal: 6, color: '#7c3aed', kind: 'standard' },
  { id: 'book', name: 'Read Book', emoji: '📚', goal: 6, color: '#4d7c0f', kind: 'standard' },
  { id: 'yt', name: 'YouTube 45m', emoji: '📵', goal: 5.25, color: '#dc2626', kind: 'yt', unit: 'HH:MM', direction: 'max', targetValue: 0.75, targetPeriod: 'day' },
  { id: 'jour', name: 'Journal', emoji: '📜', goal: 7, color: '#1d4ed8', kind: 'standard' },
];

export type StatusTier = 'ok' | 'mid' | 'bad' | '';

export function formatNumber(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isHHMMUnit(unit?: string): boolean {
  const u = unit?.trim().toUpperCase();
  return u === 'HH:MM' || u === 'HH:MM:SS';
}

export function splitHHMM(hours: number): { hh: string; mm: string } {
  const totalMins = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return { hh: String(h), mm: String(m).padStart(2, '0') };
}

export function formatHHMM(hours: number): string {
  const { hh, mm } = splitHHMM(hours);
  return `${hh}:${mm}`;
}

export function parseHHMMInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  if (trimmed.includes(':')) {
    const [hStr, mStr] = trimmed.split(':');
    const h = parseInt(hStr || '0', 10);
    const m = parseInt(mStr || '0', 10);
    if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || m < 0) return Number.NaN;
    return Math.round(((h * 60 + m) / 60) * 10000) / 10000;
  }
  return parseFloat(trimmed);
}

export function isMaxHabit(habit: Habit): boolean {
  if (habit.direction) return habit.direction === 'max';
  return habit.kind === 'yt' || habit.kind === 'sc';
}

export function isNumericHabit(habit: Habit): boolean {
  return habit.kind === 'yt' || habit.kind === 'measurable';
}

export function getDefaultMidThreshold(habit: Habit): number {
  if (habit.kind === 'sc') return 3;
  if (habit.kind === 'yt') return 7;
  if (habit.kind === 'measurable') {
    return habit.direction === 'max'
      ? formatNumber(habit.goal * 1.25)
      : formatNumber(habit.goal * 0.7);
  }
  return Math.max(0, habit.goal - 2);
}

export function getWeeklyStatus(habit: Habit, value: number | undefined): StatusTier {
  if (value === undefined) return '';
  const okT = habit.okThreshold ?? habit.goal;
  const midT = habit.midThreshold ?? getDefaultMidThreshold(habit);

  if (isMaxHabit(habit)) {
    return value <= okT ? 'ok' : value <= midT ? 'mid' : 'bad';
  }
  return value >= okT ? 'ok' : value >= midT ? 'mid' : 'bad';
}

export function getMonthlyStatus(habit: Habit, sum: number, weekCount: number): StatusTier {
  const okT = (habit.okThreshold ?? habit.goal) * weekCount;
  const midT = (habit.midThreshold ?? getDefaultMidThreshold(habit)) * weekCount;

  if (isMaxHabit(habit)) {
    return sum <= okT ? 'ok' : sum <= midT ? 'mid' : 'bad';
  }
  return sum >= okT ? 'ok' : sum >= midT ? 'mid' : 'bad';
}
