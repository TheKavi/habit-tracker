import { getWeekIndexForDate } from './dates';
import { fromDateKey, rollupWeekFromDays } from './dayStorage';
import type { CloudHabitData } from './supabase';

const PENDING_KEY = 'h26_pending';

/**
 * Edits the cloud has not confirmed yet, each tagged with the revision that made it.
 * Kept in localStorage so they survive closing the app while offline.
 */
export interface PendingChanges {
  rev: number;
  /** "YYYY-MM-DD|habitId" */
  days: Record<string, number>;
  notes: Record<string, number>;
  /** Habit ids that were added, edited or deleted. */
  habits: Record<string, number>;
  /** Revision of the last reorder, 0 if none. */
  order: number;
}

export type PendingEdit =
  | { kind: 'days' | 'notes'; dateKey: string; habitId: string }
  | { kind: 'habits'; habitId: string }
  | { kind: 'order' };

const empty = (): PendingChanges => ({ rev: 0, days: {}, notes: {}, habits: {}, order: 0 });

export function loadPending(prefix: string): PendingChanges {
  try {
    const parsed = JSON.parse(localStorage.getItem(prefix + PENDING_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? { ...empty(), ...parsed } : empty();
  } catch {
    return empty();
  }
}

export function savePending(pending: PendingChanges, prefix: string): void {
  try {
    localStorage.setItem(prefix + PENDING_KEY, JSON.stringify(pending));
  } catch {
    // Ignore quota errors
  }
}

export function hasPending(p: PendingChanges): boolean {
  return (
    p.order > 0 || [p.days, p.notes, p.habits].some((group) => Object.keys(group).length > 0)
  );
}

export function addPending(p: PendingChanges, edit: PendingEdit): PendingChanges {
  const rev = p.rev + 1;
  if (edit.kind === 'order') return { ...p, rev, order: rev };
  const key = edit.kind === 'habits' ? edit.habitId : `${edit.dateKey}|${edit.habitId}`;
  return { ...p, rev, [edit.kind]: { ...p[edit.kind], [key]: rev } };
}

/** Drops everything up to the revision that was uploaded; later edits stay pending. */
export function confirmPending(p: PendingChanges, upTo: number): PendingChanges {
  const later = (group: Record<string, number>) =>
    Object.fromEntries(Object.entries(group).filter(([, rev]) => rev > upTo));
  return {
    rev: p.rev,
    days: later(p.days),
    notes: later(p.notes),
    habits: later(p.habits),
    order: p.order > upTo ? p.order : 0,
  };
}

function applyCells<T>(
  cloud: Record<string, Record<string, T>>,
  local: Record<string, Record<string, T>>,
  cells: string[]
): Record<string, Record<string, T>> {
  const next = { ...cloud };
  for (const cell of cells) {
    const dateKey = cell.slice(0, 10);
    const habitId = cell.slice(11);
    const rec = { ...next[dateKey] };
    const value = local[dateKey]?.[habitId];
    if (value === undefined) delete rec[habitId];
    else rec[habitId] = value;
    next[dateKey] = rec;
  }
  return next;
}

/** The cloud copy with this device's unconfirmed edits applied on top. */
export function mergePending(
  cloud: CloudHabitData,
  local: CloudHabitData,
  pending: PendingChanges
): CloudHabitData {
  if (!hasPending(pending)) return cloud;

  const localById = new Map(local.habits.map((h) => [h.id, h]));
  const cloudIds = new Set(cloud.habits.map((h) => h.id));
  const habits = cloud.habits.flatMap((h) => {
    if (!(h.id in pending.habits)) return [h];
    const mine = localById.get(h.id);
    return mine ? [mine] : [];
  });
  habits.push(...local.habits.filter((h) => h.id in pending.habits && !cloudIds.has(h.id)));
  if (pending.order > 0) {
    const position = new Map(local.habits.map((h, i) => [h.id, i]));
    const at = (id: string) => position.get(id) ?? local.habits.length;
    habits.sort((a, b) => at(a.id) - at(b.id));
  }

  const dayCells = Object.keys(pending.days);
  const day_store = applyCells(cloud.day_store, local.day_store, dayCells);
  const weeks = new Set(dayCells.map((c) => getWeekIndexForDate(fromDateKey(c.slice(0, 10)))));
  let week_store = cloud.week_store;
  for (const week of weeks) week_store = rollupWeekFromDays(week, day_store, week_store, habits);

  return {
    habits,
    day_store,
    week_store,
    day_notes: applyCells(cloud.day_notes, local.day_notes, Object.keys(pending.notes)),
  };
}
