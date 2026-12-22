import { Habit, formatNumber, getWeeklyStatus, isMaxHabit, isNumericHabit } from '../data/habits';
import { getCurrentWeekIndex } from '../utils/dates';
import { HabitStore } from '../utils/storage';

interface InsightsViewProps {
  habits: Habit[];
  store: HabitStore;
  onSelectHabit: (habitId: string) => void;
}

export function InsightsView({ habits, store, onSelectHabit }: InsightsViewProps) {
  const curWeek = getCurrentWeekIndex();

  return (
    <section aria-label="Habit Insights">
      <div className="insights-grid">
        {habits.map((habit) => {
          let loggedWeeks = 0;
          let metWeeks = 0;
          let totalDone = 0;
          let totalGoalSoFar = 0;

          for (let w = 0; w <= curWeek; w++) {
            const val = store[w]?.[habit.id];
            if (val !== undefined) {
              loggedWeeks++;
              totalDone += val;
              totalGoalSoFar += habit.goal;
              if (getWeeklyStatus(habit, val) === 'ok') {
                metWeeks++;
              }
            }
          }

          const pct =
            loggedWeeks === 0
              ? 0
              : isMaxHabit(habit)
              ? Math.round((metWeeks / loggedWeeks) * 100)
              : Math.min(100, Math.round((totalDone / totalGoalSoFar) * 100));

          const badgeClass =
            loggedWeeks === 0 ? '' : pct >= 85 ? 'ok' : pct >= 65 ? 'mid' : 'bad';

          return (
            <article
              key={habit.id}
              className="insight-card clickable-habit"
              style={{ '--c': habit.color } as React.CSSProperties}
              onClick={() => onSelectHabit(habit.id)}
            >
              <div className="insight-head">
                <b>
                  {habit.emoji} {habit.name}
                </b>
                <span className={`badge ${badgeClass}`}>
                  {loggedWeeks === 0 ? 'No data' : `${pct}%`}
                </span>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: habit.color,
                  }}
                />
              </div>

              <div className="insight-meta">
                <span>
                  {metWeeks}/{loggedWeeks} weeks met
                </span>
                <span>
                  {isNumericHabit(habit)
                    ? `${formatNumber(totalDone)} ${habit.unit || 'hrs'} total`
                    : `${formatNumber(totalDone)} / ${formatNumber(totalGoalSoFar)} days`}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
