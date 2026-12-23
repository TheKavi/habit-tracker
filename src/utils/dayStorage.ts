import { Habit } from '../data/habits';
import { getWeekStart } from './dates';
import { HabitStore } from './storage';

const DAYS_STORAGE_KEY = 'h26_days';
const DAY_NOTES_KEY = 'h26_day_notes';

/**
 * Per-date key "YYYY-MM-DD" -> habitId -> value:
 * - undefined: default Cross (✕)
 * - -1: Skip
 * - standard habits: 1 = Tick (✓)
 * - sc (Self Control): 0 = Tick/Clean day (✓), >0 = number of slips that day
 * - yt (YouTube): >=0 = hours watched that day
 */
export type DayRecord = Record<string, number>;
export type DayStore = Record<string, DayRecord>;
export type DayNotesStore = Record<string, Record<string, string>>;

export function loadDayNotes(prefix = ''): DayNotesStore {
  try {
    const raw = localStorage.getItem(prefix + DAY_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveDayNotes(notes: DayNotesStore, prefix = ''): void {
  try {
    localStorage.setItem(prefix + DAY_NOTES_KEY, JSON.stringify(notes));
  } catch {
    // Ignore quota errors
  }
}

export const DAY_SKIP = -1;

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function loadDayStore(prefix = ''): DayStore {
  try {
    const raw = localStorage.getItem(prefix + DAYS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveDayStore(days: DayStore, prefix = ''): void {
  try {
    localStorage.setItem(prefix + DAYS_STORAGE_KEY, JSON.stringify(days));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Computes the weekly totals for weekIdx from dayStore and merges them into a copy of habitStore.
 * Skipped days (-1) and unlogged/cross days (undefined) are not counted as done.
 */
export function rollupWeekFromDays(
  weekIdx: number,
  dayStore: DayStore,
  habitStore: HabitStore,
  habits: Habit[]
): HabitStore {
  const start = getWeekStart(weekIdx);
  const weekDates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    weekDates.push(toDateKey(d));
  }

  const nextHabitStore: HabitStore = { ...habitStore };
  const weekRec = { ...(nextHabitStore[weekIdx] || {}) };

  for (const habit of habits) {
    let sum = 0;
    let cleanDays = 0;
    let slipTimes = 0;
    let hasCountedDay = false;

    for (const dk of weekDates) {
      const val = dayStore[dk]?.[habit.id];
      if (val === undefined || val === DAY_SKIP) continue;
      hasCountedDay = true;

      if (habit.kind === 'sc') {
        if (val === 0) {
          cleanDays++;
        } else if (val > 0) {
          slipTimes += val;
        }
      } else if (val >= 0) {
        sum += val;
      }
    }

    if (hasCountedDay) {
      if (habit.kind === 'sc') {
        weekRec[habit.id] = cleanDays;
        weekRec.sct = slipTimes;
      } else {
        weekRec[habit.id] = Math.round(sum * 100) / 100;
      }
    } else {
      delete weekRec[habit.id];
      if (habit.kind === 'sc') {
        delete weekRec.sct;
      }
    }
  }

  nextHabitStore[weekIdx] = weekRec;
  return nextHabitStore;
}
