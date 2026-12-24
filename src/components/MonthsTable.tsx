import { useState } from 'react';
import {
  Habit,
  MONTHS,
  formatNumber,
  getMonthlyStatus,
} from '../data/habits';
import { getTodayDate, getWeekMonthYear } from '../utils/dates';
import { HabitStore } from '../utils/storage';

interface MonthsTableProps {
  habits: Habit[];
  store: HabitStore;
  onSelectHabit: (habitId: string) => void;
}

export function MonthsTable({ habits, store, onSelectHabit }: MonthsTableProps) {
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
                  let anyMonth = false;
                  let activeWeeks = 0;

                  for (const wIdx of weekIndices) {
                    const val = store[wIdx]?.[habit.id];
                    if (val !== undefined) {
                      anyMonth = true;
                      sum += val;
                      activeWeeks++;
                    }
                  }

                  const status = anyMonth
                    ? getMonthlyStatus(habit, sum, Math.max(1, activeWeeks))
                    : '';
                  return (
                    <td key={m.key} className={`cell-btn val ${status}`}>
                      {anyMonth ? formatNumber(sum) : '–'}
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
