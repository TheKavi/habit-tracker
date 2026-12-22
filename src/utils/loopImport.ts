import JSZip from 'jszip';
import { getWeekStart } from './dates';
import { HabitStore } from './storage';

const LOOP_PATTERNS: Array<[string, RegExp]> = [
  ['away', /away/i],
  ['pm11', /11:?00/i],
  ['sc', /self/i],
  ['am6', /6:?00/i],
  ['med', /medit/i],
  ['wo', /workout/i],
  ['prog', /program/i],
  ['ep1', /p\s*1/i],
  ['ep2', /p\s*2/i],
  ['mis', /mission/i],
  ['book', /read/i],
  ['jour', /journal/i],
];

export interface LoopImportResult {
  store: HabitStore;
  weeks: number;
  habits: number;
}

/**
 * Parses Loop Habit Tracker Checkmarks.csv text and merges into a copy of the store.
 * Yes/No habits count days marked YES. Self Control counts clean days (NO or 0) and
 * sums daily numeric values (where Loop stores 1 time as 1000).
 */
export function parseLoopCsv(text: string, existingStore: HabitStore): LoopImportResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { store: { ...existingStore }, weeks: 0, habits: 0 };
  }

  const headers = lines[0].split(',');
  const colMap: Record<string, number> = {};

  headers.forEach((h, i) => {
    if (i === 0) return;
    for (const [id, re] of LOOP_PATTERNS) {
      if (re.test(h) && !(id in colMap)) {
        colMap[id] = i;
        break;
      }
    }
  });

  type Agg = { yes: number; seen: number; clean: number; times: number };
  const aggByWeek: Record<number, Record<string, Agg>> = {};
  const week0Start = getWeekStart(0).getTime();

  for (let r = 1; r < lines.length; r++) {
    const cols = lines[r].split(',');
    const dateParts = (cols[0] || '').split('-');
    if (dateParts.length < 3) continue;

    const d = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
    const weekIdx = Math.floor((d.getTime() - week0Start) / 604800000);
    if (Number.isNaN(weekIdx) || weekIdx < 0 || weekIdx > 52) continue;

    aggByWeek[weekIdx] = aggByWeek[weekIdx] || {};

    for (const id of Object.keys(colMap)) {
      const val = (cols[colMap[id]] || '').trim();
      const entry =
        aggByWeek[weekIdx][id] || (aggByWeek[weekIdx][id] = { yes: 0, seen: 0, clean: 0, times: 0 });

      if (val === '' || val === 'UNKNOWN' || val === 'SKIP') continue;

      if (id === 'sc') {
        if (val === 'NO' || parseFloat(val) === 0) {
          entry.clean++;
          entry.seen++;
        } else {
          const num = parseFloat(val);
          if (!Number.isNaN(num)) {
            entry.times += num / 1000;
            entry.seen++;
          }
        }
      } else {
        entry.seen++;
        if (val.startsWith('YES')) entry.yes++;
      }
    }
  }

  const nextStore: HabitStore = { ...existingStore };
  let weeks = 0;

  for (const wKey of Object.keys(aggByWeek)) {
    const w = Number(wKey);
    const weekAgg = aggByWeek[w];
    let anyInWeek = false;
    const weekRecord = { ...(nextStore[w] || {}) };

    for (const id of Object.keys(weekAgg)) {
      const a = weekAgg[id];
      if (!a.seen) continue;
      anyInWeek = true;
      weekRecord[id] = id === 'sc' ? a.clean : a.yes;
      if (id === 'sc') {
        weekRecord.sct = a.times;
      }
    }

    if (anyInWeek) {
      nextStore[w] = weekRecord;
      weeks++;
    }
  }

  return {
    store: nextStore,
    weeks,
    habits: Object.keys(colMap).length,
  };
}

export async function importLoopFile(
  file: File,
  existingStore: HabitStore
): Promise<{ result?: LoopImportResult; message: string; isError: boolean }> {
  try {
    let text: string;
    if (/\.zip$/i.test(file.name)) {
      const zip = await JSZip.loadAsync(file);
      const entry = zip.file('Checkmarks.csv');
      if (!entry) {
        return {
          message: 'Checkmarks.csv was not found inside that zip file.',
          isError: true,
        };
      }
      text = await entry.async('string');
    } else {
      text = await file.text();
    }

    const result = parseLoopCsv(text, existingStore);
    if (result.habits < 5) {
      return {
        message: 'Could not find the expected habit columns. Choose Checkmarks.csv from your Loop export.',
        isError: true,
      };
    }

    return {
      result,
      message: `Imported ${result.weeks} weeks for ${result.habits} habits. YouTube remains manual.`,
      isError: false,
    };
  } catch {
    return {
      message: 'Could not read that file. Choose a Loop export .zip or Checkmarks.csv.',
      isError: true,
    };
  }
}
