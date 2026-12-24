import { MONTHS } from '../data/habits';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function clampWeek(weekIdx: number): number {
  return weekIdx;
}

export function getWeekStart(weekIdx: number): Date {
  return new Date(2025, 11, 28 + 7 * weekIdx);
}

export function getWeekEnd(weekIdx: number): Date {
  const start = getWeekStart(weekIdx);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
}

/** Returns the { year, month } where most days of weekIdx fall (Thursday = start + 4 days). */
export function getWeekMonthYear(weekIdx: number): { year: number; month: number } {
  const start = getWeekStart(weekIdx);
  const thu = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 4);
  return { year: thu.getFullYear(), month: thu.getMonth() };
}

export function formatShortDate(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function getWeekRangeText(weekIdx: number): string {
  return `${formatShortDate(getWeekStart(weekIdx))} – ${formatShortDate(getWeekEnd(weekIdx))}`;
}

export function getWeekHeaderParts(weekIdx: number): { days: string; month: string; year: number } {
  const a = getWeekStart(weekIdx);
  const b = getWeekEnd(weekIdx);
  const month =
    a.getMonth() === b.getMonth()
      ? MONTHS[a.getMonth()]
      : `${MONTHS[a.getMonth()]}/${MONTHS[b.getMonth()]}`;
  return {
    days: `${a.getDate()}–${b.getDate()}`,
    month,
    year: b.getFullYear(),
  };
}

export function getTodayDate(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

export function getWeekIndexForDate(d: Date): number {
  const msPerWeek = 604800000;
  const clean = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = clean.getTime() - getWeekStart(0).getTime();
  return Math.floor(diff / msPerWeek);
}

export function getCurrentWeekIndex(): number {
  return getWeekIndexForDate(getTodayDate());
}
