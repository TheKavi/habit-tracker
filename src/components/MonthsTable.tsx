import { useState } from 'react';
import {
  Habit,
  MONTHS,
  formatNumber,
  getMonthlyStatus,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';
import { getTodayDate, getWeekMonthYear, getWeekStart } from '../utils/dates';
import { DAY_SKIP, DayStore, toDateKey } from '../utils/dayStorage';
import { HabitStore } from '../utils/storage';

interface MonthsTableProps {
  habits: Habit[];
  store: HabitStore;
  dayStore: DayStore;
  onSelectHabit: (habitId: string) => void;
}

function countWeekDaysMetForMonth(habit: Habit, weekIdx: number, dayStore: DayStore): number {
  const start = getWeekStart(weekIdx);
  const dailyTarget =
    habit.kind === 'sc'
      ? 0
      : habit.targetPeriod === 'day' && habit.targetValue !== undefined
      ? habit.targetValue
      : habit.goal / 7;
  let met = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const val = dayStore[toDateKey(d)]?.[habit.id];
    if (val === undefined || val === DAY_SKIP) continue;
    if (habit.kind === 'sc') {
      if (val === 0) met++;
    } else if (isMaxHabit(habit)) {
      if (val <= dailyTarget) met++;
    } else if (val >= dailyTarget) {
      met++;
    }
  }
  return met;
}

export function MonthsTable({ habits, store, dayStore, onSelectHabit }: MonthsTableProps) {
  const [monthCount, setMonthCount] = useState(18);
  const today = getTodayDate();
  const curYear = today.getFullYear();
  const curMonth = today.getMonth();

  const monthEntries = Array.from({ length: monthCount }, (_, i) => {
    const dt = new Date(curYear, curMonth - i, 1);
    return {
      year: dt.getFullYear(),
      month: dt.getMonth(),
      key: `${dt.getFullYear()}-${dt.getMonth()}`,
      label: MONTHS[dt.getMonth()],
      isCur: i === 0,
    };
  });

  // Group stored week indices by "year-month"
  const weeksByMonthKey = new Map<string, number[]>();
  const storedWeekKeys = Object.keys(store).map(Number).filter((n) => !Number.isNaN(n));
  for (const wIdx of storedWeekKeys) {
    const { year, month } = getWeekMonthYear(wIdx);
    const k = `${year}-${month}`;
    const list = weeksByMonthKey.get(k);
    if (list) list.push(wIdx);
    else weeksByMonthKey.set(k, [wIdx]);
  }

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 250) {
      setMonthCount((c) => c + 12);
    }
  };

  return (
    <section aria-label="Monthly Totals">
      <div className="table-scroll" onScroll={handleScroll}>
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {monthEntries.map((m) => (
                <th key={m.key} className={m.isCur ? 'cur' : ''}>
                  {m.label}
                  <small>{m.year !== curYear ? m.year : ''}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => (
              <tr key={habit.id}>
                <td
                  title={`View ${habit.name} details`}
                  className="clickable-habit"
                  onClick={() => onSelectHabit(habit.id)}
                >
                  {habit.emoji} {habit.name}
                </td>
                {monthEntries.map((m) => {
                  const weekIndices = weeksByMonthKey.get(m.key) || [];
                  let sum = 0;
                  let totalTimes = 0;
                  let daysMet = 0;
                  let anyMonth = false;
                  let activeWeeks = 0;

                  for (const wIdx of weekIndices) {
                    const val = store[wIdx]?.[habit.id];
                    if (val !== undefined) {
                      anyMonth = true;
                      sum += val;
                      activeWeeks++;
                      if (habit.kind === 'sc') {
                        totalTimes += store[wIdx]?.sct ?? 0;
                        daysMet += val;
                      } else if (isNumericHabit(habit)) {
                        daysMet += countWeekDaysMetForMonth(habit, wIdx, dayStore);
                      }
                    }
                  }

                  const status = anyMonth
                    ? getMonthlyStatus(habit, sum, Math.max(1, activeWeeks))
                    : '';
                  const mainText = !anyMonth
                    ? '–'
                    : habit.kind === 'sc'
                    ? formatNumber(totalTimes)
                    : formatNumber(sum);
                  const subText =
                    anyMonth && (habit.kind === 'sc' || isNumericHabit(habit))
                      ? `/${daysMet}d`
                      : undefined;

                  return (
                    <td key={m.key} className={`cell-btn val ${status}`}>
                      {mainText}
                      {subText && <small>{subText}</small>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
