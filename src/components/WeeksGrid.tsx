import { useState } from 'react';
import {
  Habit,
  StatusTier,
  formatHHMM,
  formatNumber,
  getWeeklyStatus,
  isHHMMUnit,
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
  onOpenAddHabit?: () => void;
}

function tierColorVars(tier: StatusTier): { bg: string; ink: string } {
  if (tier === 'ok') return { bg: 'var(--ok)', ink: 'var(--ok-ink)' };
  if (tier === 'mid') return { bg: 'var(--mid)', ink: 'var(--mid-ink)' };
  if (tier === 'bad') return { bg: 'var(--bad)', ink: 'var(--bad-ink)' };
  return { bg: 'var(--card-alt)', ink: 'var(--dim)' };
}

function countWeekDaysMet(habit: Habit, weekIdx: number, dayStore: DayStore): number {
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

function getCellDisplay(
  habit: Habit,
  weekIdx: number,
  weekRecord: Record<string, number> | undefined,
  dayStore: DayStore
) {
  const value = weekRecord?.[habit.id];
  if (value === undefined) {
    return { split: false as const, text: '·', status: '' as const };
  }

  const useSplit = habit.showSplitBox ?? habit.kind === 'sc';

  if (habit.kind === 'sc') {
    const times = weekRecord?.sct ?? 0;
    const rStatus: StatusTier = times === 0 ? 'ok' : times <= 3 ? 'mid' : 'bad';
    const dStatus: StatusTier = value >= 7 ? 'ok' : value >= 5 ? 'mid' : 'bad';
    if (!useSplit) {
      return { split: false as const, text: String(times), status: rStatus };
    }
    return {
      split: true as const,
      tlText: `${times}R`,
      brText: `${value}D`,
      tlStatus: rStatus,
      brStatus: dStatus,
    };
  }

  if (isNumericHabit(habit)) {
    const rStatus = getWeeklyStatus(habit, value);
    const valStr = isHHMMUnit(habit.unit) ? formatHHMM(value) : String(formatNumber(value));
    if (!useSplit) {
      return { split: false as const, text: valStr, status: rStatus };
    }
    const daysMet = countWeekDaysMet(habit, weekIdx, dayStore);
    const dStatus: StatusTier = daysMet >= 6 ? 'ok' : daysMet >= 4 ? 'mid' : 'bad';
    return {
      split: true as const,
      tlText: valStr,
      brText: `${daysMet}D`,
      tlStatus: rStatus,
      brStatus: dStatus,
    };
  }

  return { split: false as const, text: String(value), status: getWeeklyStatus(habit, value) };
}

export function WeeksGrid({
  habits,
  store,
  dayStore,
  onGoToDay,
  onSelectHabit,
  onOpenAddHabit,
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
      {habits.length === 0 ? (
        <div className="empty-state">
          <p>No habits yet. Create your first habit to view weekly progress.</p>
          {onOpenAddHabit && (
            <button type="button" className="btn btn-primary" onClick={onOpenAddHabit}>
              + Add New Habit
            </button>
          )}
        </div>
      ) : (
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
                  const cell = getCellDisplay(habit, w, store[w], dayStore);
                  if (cell.split) {
                    const tl = tierColorVars(cell.tlStatus);
                    const br = tierColorVars(cell.brStatus);
                    return (
                      <td
                        key={w}
                        className="cell-btn split-cell"
                        onClick={onGoToDay}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onGoToDay();
                          }
                        }}
                        title={`${cell.tlText} · ${cell.brText} (Edit in Day tab)`}
                      >
                        <div className="split-box">
                          <span
                            className="split-top"
                            style={{ background: tl.bg, color: tl.ink }}
                          >
                            {cell.tlText}
                          </span>
                          <span
                            className="split-bottom"
                            style={{ background: br.bg, color: br.ink }}
                          >
                            {cell.brText}
                          </span>
                        </div>
                      </td>
                    );
                  }
                  return (
                    <td
                      key={w}
                      className={`cell-btn val ${cell.status}`}
                      onClick={onGoToDay}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onGoToDay();
                        }
                      }}
                      title="Edit in Day tab"
                    >
                      {cell.text}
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
