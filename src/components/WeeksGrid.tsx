import { useState } from 'react';
import {
  Habit,
  formatNumber,
  getWeeklyStatus,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';
import { getCurrentWeekIndex, getTodayDate, getWeekHeaderParts, getWeekStart } from '../utils/dates';
import { DAY_SKIP, DayStore, toDateKey } from '../utils/dayStorage';
import { HabitStore } from '../utils/storage';

interface WeeksGridProps {
  habits: Habit[];
  store: HabitStore;
  dayStore: DayStore;
  onGoToDay: () => void;
  onSelectHabit: (habitId: string) => void;
}

function countWeekDaysMet(habit: Habit, weekIdx: number, dayStore: DayStore): number {
  const start = getWeekStart(weekIdx);
  const dailyTarget = habit.kind === 'sc' ? 0 : habit.targetPeriod === 'day' && habit.targetValue !== undefined ? habit.targetValue : habit.goal / 7;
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

function formatCellDisplay(
  habit: Habit,
  weekIdx: number,
  weekRecord: Record<string, number> | undefined,
  dayStore: DayStore
) {
  const value = weekRecord?.[habit.id];
  if (value === undefined) {
    return { text: '·', sub: undefined, status: '' as const };
  }
  const status = getWeeklyStatus(habit, value);
  if (isNumericHabit(habit)) {
    const daysMet = countWeekDaysMet(habit, weekIdx, dayStore);
    return { text: String(formatNumber(value)), sub: `/${daysMet}d`, status };
  }
  if (habit.kind === 'sc') {
    const times = weekRecord?.sct;
    return {
      text: String(times !== undefined ? times : value),
      sub: `/${value}d`,
      status,
    };
  }
  return { text: String(value), sub: undefined, status };
}

export function WeeksGrid({
  habits,
  store,
  dayStore,
  onGoToDay,
  onSelectHabit,
}: WeeksGridProps) {
  const [weekCount, setWeekCount] = useState(56);
  const curWeek = getCurrentWeekIndex();
  const curYear = getTodayDate().getFullYear();
  const weeks = Array.from({ length: weekCount }, (_, i) => curWeek - i);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 250) {
      setWeekCount((c) => c + 26);
    }
  };

  return (
    <section aria-label="Weekly Habit Grid">
      <div className="table-scroll" onScroll={handleScroll}>
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {weeks.map((w) => {
                const { days, month, year } = getWeekHeaderParts(w);
                return (
                  <th
                    key={w}
                    className={`week-header ${w === curWeek ? 'cur' : ''}`}
                    onClick={onGoToDay}
                    title={`Log daily entries in Day tab`}
                  >
                    {days}
                    <small>
                      {month}
                      {year !== curYear ? ` '${String(year).slice(-2)}` : ''}
                    </small>
                  </th>
                );
              })}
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
                {weeks.map((w) => {
                  const cell = formatCellDisplay(habit, w, store[w], dayStore);
                  return (
                    <td
                      key={w}
                      className={`cell-btn val ${cell.status}`}
                      onClick={onGoToDay}
                      title="Edit in Day tab"
                    >
                      {cell.text}
                      {cell.sub && <small>{cell.sub}</small>}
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
