import {
  Habit,
  MONTHS,
  MONTH_WEEK_COUNTS,
  WEEK_TO_MONTH,
  formatNumber,
  getMonthlyStatus,
  isMaxHabit,
} from '../data/habits';
import { HabitStore } from '../utils/storage';

interface MonthsTableProps {
  habits: Habit[];
  store: HabitStore;
  onSelectHabit: (habitId: string) => void;
}

export function MonthsTable({ habits, store, onSelectHabit }: MonthsTableProps) {
  return (
    <section aria-label="Monthly and Yearly Totals">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {MONTHS.map((m, idx) => (
                <th key={m}>
                  {m}
                  <small>{MONTH_WEEK_COUNTS[idx]} wks</small>
                </th>
              ))}
              <th>
                Year<small>done</small>
              </th>
              <th>
                Year<small>goal</small>
              </th>
              <th>
                Year<small>%</small>
              </th>
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => {
              let yearTotal = 0;
              let yearGoal = 0;
              let anyYear = false;

              const monthCells = MONTHS.map((m, monthIdx) => {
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

                yearGoal += habit.goal * weekCount;
                if (anyMonth) {
                  yearTotal += sum;
                  anyYear = true;
                }

                const status = anyMonth ? getMonthlyStatus(habit, sum, weekCount) : '';
                return (
                  <td key={m} className={`val ${status}`}>
                    {anyMonth ? formatNumber(sum) : '–'}
                  </td>
                );
              });

              const yearPct =
                isMaxHabit(habit) || !anyYear || yearGoal === 0
                  ? ''
                  : `${Math.round((yearTotal / yearGoal) * 100)}%`;

              return (
                <tr key={habit.id}>
                  <td
                    title={`View ${habit.name} details`}
                    className="clickable-habit"
                    onClick={() => onSelectHabit(habit.id)}
                  >
                    {habit.emoji} {habit.name}
                  </td>
                  {monthCells}
                  <td className="val">{anyYear ? formatNumber(yearTotal) : '–'}</td>
                  <td>{formatNumber(yearGoal)}</td>
                  <td className="val">{yearPct}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="note">
        Calculated automatically from weekly numbers. Each week counts in the month where most of its days fall (28 Dec–3 Jan counts in January). Self Control shows clean days; YouTube shows hours. Green = goal met, blue = at least 70% of goal, red = below.
      </p>
    </section>
  );
}
