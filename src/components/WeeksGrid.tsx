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
  showAllWeeks: boolean;
  onToggleShowAll: () => void;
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
  showAllWeeks,
  onToggleShowAll,
  onGoToDay,
  onSelectHabit,
}: WeeksGridProps) {
  const curWeek = getCurrentWeekIndex();
  const count = showAllWeeks ? curWeek + 1 : Math.min(curWeek + 1, 8);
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
            <tr className="summary-row">
              <td>Goals met</td>
              {weeks.map((w) => {
                const rec = store[w];
                let metCount = 0;
                let any = false;
                habits.forEach((h) => {
                  if (rec?.[h.id] !== undefined) any = true;
                  if (getWeeklyStatus(h, rec?.[h.id]) === 'ok') metCount++;
                });
                return (
                  <td key={w} className="val">
                    {any ? `${metCount}/${habits.length}` : '·'}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="controls-row">
        <button className="btn" onClick={onToggleShowAll}>
          {showAllWeeks ? 'Show recent 8 weeks' : `Show all ${curWeek + 1} weeks`}
        </button>

        <div className="legend">
          <span className="legend-item">
            <span className="legend-dot ok" /> Goal met
          </span>
          <span className="legend-item">
            <span className="legend-dot mid" /> 1–2 short
          </span>
          <span className="legend-item">
            <span className="legend-dot bad" /> 3+ short
          </span>
        </div>
      </div>

      <p className="note">
        Newest week is on the left. Weekly totals are calculated automatically from your <strong>Day</strong> entries. Tap any box to open the Day tab.
      </p>
    </section>
  );
}
