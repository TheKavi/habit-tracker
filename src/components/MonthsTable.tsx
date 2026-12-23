import {
  Habit,
  MONTHS,
  MONTH_WEEK_COUNTS,
  WEEK_TO_MONTH,
  formatNumber,
  getMonthlyStatus,
} from '../data/habits';
import { getTodayDate } from '../utils/dates';
import { HabitStore } from '../utils/storage';

interface MonthsTableProps {
  habits: Habit[];
  store: HabitStore;
  onSelectHabit: (habitId: string) => void;
}

export function MonthsTable({ habits, store, onSelectHabit }: MonthsTableProps) {
  const curMonth = getTodayDate().getMonth();
  const monthIndices = Array.from({ length: curMonth + 1 }, (_, i) => curMonth - i);

  return (
    <section aria-label="Monthly Totals">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {monthIndices.map((mIdx) => (
                <th key={MONTHS[mIdx]} className={mIdx === curMonth ? 'cur' : ''}>
                  {MONTHS[mIdx]}
                  <small>{MONTH_WEEK_COUNTS[mIdx]} wks</small>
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
                {monthIndices.map((monthIdx) => {
                  let sum = 0;
                  let anyMonth = false;
                  let weekCount = 0;

                  WEEK_TO_MONTH.forEach((mappedMonth, weekIdx) => {
                    if (mappedMonth !== monthIdx) return;
                    weekCount++;
                    const val = store[weekIdx]?.[habit.id];
                    if (val !== undefined) {
                      anyMonth = true;
                      sum += val;
                    }
                  });

                  const status = anyMonth ? getMonthlyStatus(habit, sum, weekCount) : '';
                  return (
                    <td key={MONTHS[monthIdx]} className={`cell-btn val ${status}`}>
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
