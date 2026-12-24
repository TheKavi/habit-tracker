import { useState } from 'react';
import {
  Habit,
  formatNumber,
  getWeeklyStatus,
  isNumericHabit,
} from '../data/habits';
import { getCurrentWeekIndex, getTodayDate, getWeekHeaderParts } from '../utils/dates';
import { HabitStore } from '../utils/storage';

interface WeeksGridProps {
  habits: Habit[];
  store: HabitStore;
  onGoToDay: () => void;
  onSelectHabit: (habitId: string) => void;
}

function formatCellDisplay(habit: Habit, weekRecord: Record<string, number> | undefined) {
  const value = weekRecord?.[habit.id];
  if (value === undefined) {
    return { text: '·', sub: undefined, status: '' as const };
  }
  const status = getWeeklyStatus(habit, value);
  if (isNumericHabit(habit)) {
    return { text: String(formatNumber(value)), sub: undefined, status };
  }
  if (habit.kind === 'sc') {
    const times = weekRecord?.sct;
    return {
      text: String(times !== undefined ? times : value),
      sub: undefined,
      status,
    };
  }
  return { text: String(value), sub: undefined, status };
}

export function WeeksGrid({
  habits,
  store,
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
                  const cell = formatCellDisplay(habit, store[w]);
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
