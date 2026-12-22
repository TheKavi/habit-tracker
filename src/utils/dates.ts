import { MONTHS, TOTAL_WEEKS } from '../data/habits';

export function clampWeek(weekIdx: number): number {
  return Math.max(0, Math.min(TOTAL_WEEKS - 1, weekIdx));
}

export function getWeekStart(weekIdx: number): Date {
  return new Date(2025, 11, 28 + 7 * weekIdx);
}

export function getWeekEnd(weekIdx: number): Date {
  const start = getWeekStart(weekIdx);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
}

export function formatShortDate(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function getWeekRangeText(weekIdx: number): string {
  return `${formatShortDate(getWeekStart(weekIdx))} – ${formatShortDate(getWeekEnd(weekIdx))}`;
}

export function getWeekHeaderParts(weekIdx: number): { days: string; month: string } {
  const a = getWeekStart(weekIdx);
  const b = getWeekEnd(weekIdx);
  const month =
    a.getMonth() === b.getMonth()
      ? MONTHS[a.getMonth()]
      : `${MONTHS[a.getMonth()]}/${MONTHS[b.getMonth()]}`;
  return {
    days: `${a.getDate()}–${b.getDate()}`,
    month,
  };
}

export function getTodayDate(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getWeekIndexForDate(d: Date): number {
  const msPerWeek = 604800000;
  const clean = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = clean.getTime() - getWeekStart(0).getTime();
  return clampWeek(Math.floor(diff / msPerWeek));
}

export function getCurrentWeekIndex(): number {
  return getWeekIndexForDate(getTodayDate());
}
