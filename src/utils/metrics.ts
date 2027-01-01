import {
  Habit,
  formatHHMM,
  formatNumber,
  isHHMMUnit,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';
import { DAY_SKIP, DayStore, fromDateKey, toDateKey } from './dayStorage';

/**
 * State of one habit on one day:
 * - done / missed / skip: what it says
 * - pending: today, not logged yet
 * - rest: an off day a weekly habit allows (e.g. 3× a week), never counted against you
 * - none: in the future, or before the habit was being tracked
 */
export type DayState = 'done' | 'missed' | 'skip' | 'pending' | 'rest' | 'none';

export interface Totals {
  done: number;
  missed: number;
  pending: number;
  skipped: number;
  /** done + missed + pending */
  total: number;
  /** null when nothing was scheduled */
  pct: number | null;
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Monday of the week containing d. */
export function getMonday(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7));
}

export function daysBetween(from: Date, to: Date): Date[] {
  const out: Date[] = [];
  for (let d = from; d.getTime() <= to.getTime(); d = addDays(d, 1)) out.push(d);
  return out;
}

/** The value that counts as "done" for a single day. */
export function getDailyTarget(habit: Habit): number {
  if (habit.targetPeriod === 'day' && habit.targetValue !== undefined) return habit.targetValue;
  if (habit.kind === 'sc') return habit.targetValue ?? 0;
  if (habit.kind === 'standard') return 1;
  return habit.goal / 7;
}

export function isDayDone(habit: Habit, val: number | undefined): boolean {
  if (val === undefined || val === DAY_SKIP) return false;
  if (habit.kind === 'standard') return val === 1;
  // Weekly goals are stored rounded, so allow for that when dividing back to a day.
  const target = getDailyTarget(habit);
  return isMaxHabit(habit) ? val <= target + 0.005 : val >= target - 0.005;
}

export function formatHabitValue(habit: Habit, val: number): string {
  if (isHHMMUnit(habit.unit)) return formatHHMM(val);
  const unit = habit.unit || (habit.kind === 'sc' ? 'times' : 'hrs');
  return `${formatNumber(val)} ${unit === 'Time' ? (val === 1 ? 'time' : 'times') : unit}`;
}

export function getFrequencyLabel(habit: Habit): string {
  if (habit.kind === 'standard') {
    if (habit.goal >= 7) return 'Every day';
    return habit.goal === 1 ? 'Once a week' : `${habit.goal} days a week`;
  }
  if (habit.kind === 'sc' && !habit.targetValue) return 'Stay at zero every day';
  const period = habit.targetPeriod ?? (habit.kind === 'sc' ? 'day' : 'week');
  const target = habit.targetValue ?? habit.goal;
  return `${isMaxHabit(habit) ? 'Up to' : 'At least'} ${formatHabitValue(habit, target)} a ${period}`;
}

/** What a single tap on the check button should do. 'open' = ask for a number first. */
export function getQuickAction(
  habit: Habit,
  val: number | undefined
): { type: 'set'; value: number | undefined } | { type: 'open' } {
  if (habit.kind === 'standard') {
    return { type: 'set', value: val === 1 ? undefined : 1 };
  }
  if (habit.kind === 'sc') {
    if (val === undefined || val === DAY_SKIP) return { type: 'set', value: 0 };
    return val === 0 ? { type: 'set', value: undefined } : { type: 'open' };
  }
  // A limit needs the real number, and a logged number must never be wiped by a stray tap.
  if (isMaxHabit(habit) || (val !== undefined && val !== DAY_SKIP)) return { type: 'open' };
  const target = getDailyTarget(habit);
  const exact = habit.targetPeriod === 'day' || isHHMMUnit(habit.unit);
  return { type: 'set', value: exact ? target : Math.ceil(formatNumber(target)) };
}

function getCreatedKey(habit: Habit): string | null {
  const m = /^custom_([0-9a-z]+)$/.exec(habit.id);
  if (!m) return null;
  const ms = parseInt(m[1], 36);
  return ms > 1577836800000 && ms <= Date.now() ? toDateKey(new Date(ms)) : null;
}

export interface Metrics {
  today: Date;
  todayKey: string;
  /** First day with any log (today if there is none). */
  start: Date;
  stateOf: (habit: Habit, date: Date) => DayState;
  totals: (dates: Date[], only?: Habit) => Totals;
  habitStreak: (habit: Habit) => number;
  longestHabitStreak: (habit: Habit, dates?: Date[]) => number;
  /** Days in a row with at least one habit done. */
  currentStreak: number;
  bestStreak: number;
  totalDone: number;
}

export function buildMetrics(habits: Habit[], dayStore: DayStore, todayKey: string): Metrics {
  const today = fromDateKey(todayKey);

  const firstLog = new Map<string, string>();
  let startKey = todayKey;
  for (const key of Object.keys(dayStore)) {
    for (const id of Object.keys(dayStore[key] || {})) {
      if (key < startKey) startKey = key;
      const prev = firstLog.get(id);
      if (!prev || key < prev) firstLog.set(id, key);
    }
  }
  const start = fromDateKey(startKey);

  const habitStart = new Map<string, string>();
  for (const h of habits) {
    const created = getCreatedKey(h);
    const first = firstLog.get(h.id);
    habitStart.set(h.id, created ? (first && first < created ? first : created) : startKey);
  }

  const cache = new Map<string, DayState[]>();
  const weekStates = (habit: Habit, monday: Date): DayState[] => {
    const cacheKey = `${habit.id}|${toDateKey(monday)}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;

    const keys = Array.from({ length: 7 }, (_, i) => toDateKey(addDays(monday, i)));
    const vals = keys.map((k) => dayStore[k]?.[habit.id]);
    const isStandard = habit.kind === 'standard';
    const isWeeklySum =
      isNumericHabit(habit) && !isMaxHabit(habit) && habit.targetPeriod !== 'day';
    const doneCount = vals.filter((v) => isDayDone(habit, v)).length;
    const sum = vals.reduce<number>((a, v) => a + (v !== undefined && v > 0 ? v : 0), 0);
    const weekGoalMet =
      (isStandard && doneCount >= habit.goal) || (isWeeklySum && sum >= habit.goal);
    let offDaysLeft = isStandard ? Math.max(0, 7 - habit.goal) : 0;
    const from = habitStart.get(habit.id) ?? startKey;

    const states = keys.map((key, i): DayState => {
      const val = vals[i];
      if (isDayDone(habit, val)) return 'done';
      if (val === DAY_SKIP) return 'skip';
      if (key > todayKey || key < from) return 'none';
      if (val !== undefined && isMaxHabit(habit)) return 'missed';
      if (weekGoalMet) return 'rest';
      if (key === todayKey) return 'pending';
      if (offDaysLeft > 0) {
        offDaysLeft--;
        return 'rest';
      }
      return 'missed';
    });
    cache.set(cacheKey, states);
    return states;
  };

  const stateOf = (habit: Habit, date: Date) =>
    weekStates(habit, getMonday(date))[(date.getDay() + 6) % 7];

  const totals = (dates: Date[], only?: Habit): Totals => {
    const t = { done: 0, missed: 0, pending: 0, skipped: 0 };
    for (const d of dates) {
      for (const h of only ? [only] : habits) {
        const s = stateOf(h, d);
        if (s === 'done') t.done++;
        else if (s === 'missed') t.missed++;
        else if (s === 'pending') t.pending++;
        else if (s === 'skip') t.skipped++;
      }
    }
    const total = t.done + t.missed + t.pending;
    return { ...t, total, pct: total ? Math.round((t.done / total) * 100) : null };
  };

  const allDays = daysBetween(start, today);

  const runs = (dates: Date[], kind: (d: Date) => 'hit' | 'break' | 'pass') => {
    let current = 0;
    let best = 0;
    for (const d of dates) {
      const k = kind(d);
      if (k === 'hit') best = Math.max(best, ++current);
      else if (k === 'break') current = 0;
    }
    return { current, best };
  };
  const habitKind = (habit: Habit) => (d: Date) => {
    const s = stateOf(habit, d);
    return s === 'done' ? 'hit' : s === 'missed' ? 'break' : 'pass';
  };

  const overall = runs(allDays, (d) => {
    const t = totals([d]);
    if (t.done > 0) return 'hit';
    return t.missed > 0 && toDateKey(d) !== todayKey ? 'break' : 'pass';
  });

  return {
    today,
    todayKey,
    start,
    stateOf,
    totals,
    habitStreak: (h) => runs(allDays, habitKind(h)).current,
    longestHabitStreak: (h, dates) => runs(dates ?? allDays, habitKind(h)).best,
    currentStreak: overall.current,
    bestStreak: overall.best,
    totalDone: totals(allDays).done,
  };
}
