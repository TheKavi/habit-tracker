import { useState } from 'react';
import {
  Habit,
  MONTHS,
  StatusTier,
  formatHHMM,
  formatNumber,
  getMonthlyStatus,
  isHHMMUnit,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';
import { getTodayDate, getWeekMonthYear, getWeekStart } from '../utils/dates';
import { DAY_SKIP, DayStore, toDateKey } from '../utils/dayStorage';
import { HabitStore } from '../utils/storage';

function tierColorVars(tier: StatusTier): { bg: string; ink: string } {
  if (tier === 'ok') return { bg: 'var(--ok)', ink: 'var(--ok-ink)' };
  if (tier === 'mid') return { bg: 'var(--mid)', ink: 'var(--mid-ink)' };
  if (tier === 'bad') return { bg: 'var(--bad)', ink: 'var(--bad-ink)' };
  return { bg: 'var(--card-alt)', ink: 'var(--dim)' };
}

interface MonthsTableProps {
  habits: Habit[];
  store: HabitStore;
  dayStore: DayStore;
  onSelectHabit: (habitId: string) => void;
  onOpenAddHabit?: () => void;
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

export function MonthsTable({ habits, store, dayStore, onSelectHabit, onOpenAddHabit }: MonthsTableProps) {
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
      {habits.length === 0 ? (
        <div className="empty-state">
          <p>No habits yet. Create your first habit to view monthly totals.</p>
          {onOpenAddHabit && (
            <button type="button" className="btn btn-primary" onClick={onOpenAddHabit}>
              + Add New Habit
            </button>
          )}
        </div>
      ) : (
      <div className="table-scroll months-grid" onScroll={handleScroll}>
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

                  const useSplit = habit.showSplitBox ?? habit.kind === 'sc';

                  if (anyMonth && useSplit && (habit.kind === 'sc' || isNumericHabit(habit))) {
                    const rStatus: StatusTier =
                      habit.kind === 'sc'
                        ? totalTimes === 0
                          ? 'ok'
                          : totalTimes <= 3 * Math.max(1, activeWeeks)
                          ? 'mid'
                          : 'bad'
                        : getMonthlyStatus(habit, sum, Math.max(1, activeWeeks));
                    const dGoal = 7 * Math.max(1, activeWeeks);
                    const dStatus: StatusTier =
                      daysMet >= dGoal ? 'ok' : daysMet >= 0.7 * dGoal ? 'mid' : 'bad';
                    const tl = tierColorVars(rStatus);
                    const br = tierColorVars(dStatus);
                    const tlText =
                      habit.kind === 'sc'
                        ? `${formatNumber(totalTimes)}R`
                        : isHHMMUnit(habit.unit)
                        ? formatHHMM(sum)
                        : `${formatNumber(sum)}`;
                    const brText = `${daysMet}D`;

                    return (
                      <td
                        key={m.key}
                        className="cell-btn split-cell"
                        title={`${tlText} · ${brText}`}
                      >
                        <div className="split-box">
                          <span
                            className="split-top"
                            style={{ background: tl.bg, color: tl.ink }}
                          >
                            {tlText}
                          </span>
                          <span
                            className="split-bottom"
                            style={{ background: br.bg, color: br.ink }}
                          >
                            {brText}
                          </span>
                        </div>
                      </td>
                    );
                  }

                  const status = anyMonth
                    ? habit.kind === 'sc'
                      ? totalTimes === 0
                        ? 'ok'
                        : totalTimes <= 3 * Math.max(1, activeWeeks)
                        ? 'mid'
                        : 'bad'
                      : getMonthlyStatus(habit, sum, Math.max(1, activeWeeks))
                    : '';
                  return (
                    <td key={m.key} className={`cell-btn val ${status}`}>
                      {anyMonth
                        ? habit.kind === 'sc'
                          ? formatNumber(totalTimes)
                          : isHHMMUnit(habit.unit)
                          ? formatHHMM(sum)
                          : formatNumber(sum)
                        : '–'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </section>
  );
}
