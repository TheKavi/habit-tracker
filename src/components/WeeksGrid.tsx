import {
  Habit,
  formatNumber,
  getWeeklyStatus,
  isNumericHabit,
} from '../data/habits';
import { getCurrentWeekIndex, getWeekHeaderParts } from '../utils/dates';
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
      text: String(value),
      sub: times !== undefined ? `/${times}` : undefined,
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
  const curWeek = getCurrentWeekIndex();
  const count = curWeek + 1;
  const weeks = Array.from({ length: count }, (_, i) => curWeek - i);

  return (
    <section aria-label="Weekly Habit Grid">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {weeks.map((w) => {
                const { days, month } = getWeekHeaderParts(w);
                return (
                  <th
                    key={w}
                    className={`week-header ${w === curWeek ? 'cur' : ''}`}
                    onClick={onGoToDay}
                    title={`Log daily entries for Week ${w + 1} in Day tab`}
                  >
                    {days}
                    <small>{month}</small>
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
