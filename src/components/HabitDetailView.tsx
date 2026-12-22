import { useState } from 'react';
import { ArrowLeft, Bell, Calendar, Pencil, Target, Trash2 } from 'lucide-react';
import {
  Habit,
  MONTHS,
  WEEK_TO_MONTH,
  formatNumber,
  getWeeklyStatus,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';
import {
  DAY_NAMES,
  getCurrentWeekIndex,
  getTodayDate,
  getWeekHeaderParts,
  getWeekStart,
} from '../utils/dates';
import { DAY_SKIP, DayStore, toDateKey } from '../utils/dayStorage';
import { HabitStore } from '../utils/storage';

interface HabitDetailViewProps {
  habit: Habit;
  habitStore: HabitStore;
  dayStore: DayStore;
  onBack: () => void;
  onEditHabit: () => void;
  onDeleteHabit?: (habitId: string) => void;
}

function isDayDone(habit: Habit, val: number | undefined): boolean {
  if (val === undefined || val === DAY_SKIP) return false;
  if (habit.kind === 'sc') return val === 0;
  if (isNumericHabit(habit)) {
    return isMaxHabit(habit) ? val <= habit.goal / 7 : val >= habit.goal / 7;
  }
  return val === 1;
}

interface Streak {
  start: string;
  end: string;
  length: number;
}

function computeBestStreaks(habit: Habit, dayStore: DayStore): Streak[] {
  const start = getWeekStart(0);
  const today = getTodayDate();
  const totalDays = Math.max(
    1,
    Math.floor((today.getTime() - start.getTime()) / 86400000) + 1
  );

  const streaks: Streak[] = [];
  let curLen = 0;
  let curStart = '';
  let curEnd = '';

  const formatLabel = (d: Date) =>
    `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = toDateKey(d);
    const val = dayStore[key]?.[habit.id];

    if (val === DAY_SKIP) {
      // Skipped days do not break a streak in Loop
      continue;
    }

    if (isDayDone(habit, val)) {
      if (curLen === 0) curStart = formatLabel(d);
      curEnd = formatLabel(d);
      curLen++;
    } else if (curLen > 0) {
      streaks.push({ start: curStart, end: curEnd, length: curLen });
      curLen = 0;
    }
  }
  if (curLen > 0) {
    streaks.push({ start: curStart, end: curEnd, length: curLen });
  }

  return streaks.sort((a, b) => b.length - a.length).slice(0, 8);
}

export function HabitDetailView({
  habit,
  habitStore,
  dayStore,
  onBack,
  onEditHabit,
  onDeleteHabit,
}: HabitDetailViewProps) {
  const [historyMode, setHistoryMode] = useState<'week' | 'month'>('week');
  const curWeek = getCurrentWeekIndex();
  const today = getTodayDate();

  // 1. Overview stats
  let totalDone = 0;
  let totalGoalSoFar = 0;
  let loggedWeeks = 0;
  let metWeeks = 0;

  for (let w = 0; w <= curWeek; w++) {
    const v = habitStore[w]?.[habit.id];
    if (v !== undefined) {
      loggedWeeks++;
      totalDone += v;
      totalGoalSoFar += habit.goal;
      if (getWeeklyStatus(habit, v) === 'ok') metWeeks++;
    }
  }

  const curMonth = today.getMonth();
  let monthDone = 0;
  let monthGoal = 0;
  WEEK_TO_MONTH.forEach((m, wIdx) => {
    if (m === curMonth && wIdx <= curWeek) {
      monthGoal += habit.goal;
      const v = habitStore[wIdx]?.[habit.id];
      if (v !== undefined) monthDone += v;
    }
  });

  const scorePct =
    loggedWeeks === 0
      ? 0
      : isMaxHabit(habit)
      ? Math.round((metWeeks / loggedWeeks) * 100)
      : Math.min(100, Math.round((totalDone / Math.max(1, totalGoalSoFar)) * 100));

  const monthPct =
    monthGoal === 0 ? 0 : Math.min(100, Math.round((monthDone / monthGoal) * 100));

  const yearTotalGoal = habit.goal * 53;
  const yearPct =
    isMaxHabit(habit) || yearTotalGoal === 0
      ? scorePct
      : Math.min(100, Math.round((totalDone / yearTotalGoal) * 100));

  // 1b. Target breakdown (Today, Week, Month, Quarter, Year) for measurable / sc / yt habits
  const showTargetCard = isNumericHabit(habit) || habit.kind === 'sc';
  const todayKey = toDateKey(today);
  const todayRaw = dayStore[todayKey]?.[habit.id];
  const todayTargetVal =
    habit.kind === 'sc'
      ? todayRaw !== undefined && todayRaw > 0
        ? todayRaw
        : 0
      : todayRaw !== undefined && todayRaw !== DAY_SKIP
      ? todayRaw
      : 0;

  const weekTargetVal =
    habit.kind === 'sc'
      ? habitStore[curWeek]?.sct ?? 0
      : habitStore[curWeek]?.[habit.id] ?? 0;

  let monthTargetVal = 0;
  WEEK_TO_MONTH.forEach((m, wIdx) => {
    if (m === curMonth && wIdx <= curWeek) {
      monthTargetVal +=
        habit.kind === 'sc'
          ? habitStore[wIdx]?.sct ?? 0
          : habitStore[wIdx]?.[habit.id] ?? 0;
    }
  });

  const curQuarter = Math.floor(curMonth / 3);
  let quarterTargetVal = 0;
  let quarterWeeks = 0;
  WEEK_TO_MONTH.forEach((m, wIdx) => {
    if (Math.floor(m / 3) === curQuarter) {
      quarterWeeks++;
      if (wIdx <= curWeek) {
        quarterTargetVal +=
          habit.kind === 'sc'
            ? habitStore[wIdx]?.sct ?? 0
            : habitStore[wIdx]?.[habit.id] ?? 0;
      }
    }
  });

  let yearTargetVal = 0;
  for (let w = 0; w <= curWeek; w++) {
    yearTargetVal +=
      habit.kind === 'sc'
        ? habitStore[w]?.sct ?? 0
        : habitStore[w]?.[habit.id] ?? 0;
  }

  const dailyGoal = habit.kind === 'sc' ? 1 : habit.goal / 7;
  const monthWeeksCount = WEEK_TO_MONTH.filter((m) => m === curMonth).length;
  const targetRows = [
    { label: 'Today', val: formatNumber(todayTargetVal), goal: formatNumber(dailyGoal) },
    { label: 'Week', val: formatNumber(weekTargetVal), goal: formatNumber(habit.goal) },
    { label: 'Month', val: formatNumber(monthTargetVal), goal: formatNumber(habit.goal * monthWeeksCount) },
    { label: 'Quarter', val: formatNumber(quarterTargetVal), goal: formatNumber(habit.goal * quarterWeeks) },
    { label: 'Year', val: formatNumber(yearTargetVal), goal: formatNumber(habit.goal * 53) },
  ];

  // 2. Score trend (last 12 weeks)
  const scoreWeeksCount = Math.min(curWeek + 1, 12);
  const scoreWeeks = Array.from(
    { length: scoreWeeksCount },
    (_, i) => curWeek - (scoreWeeksCount - 1 - i)
  );
  const scorePoints = scoreWeeks.map((w) => {
    const v = habitStore[w]?.[habit.id];
    let pct = 0;
    if (v !== undefined) {
      if (isMaxHabit(habit)) {
        pct = v <= habit.goal ? 100 : Math.max(0, Math.round((1 - (v - habit.goal) / habit.goal) * 100));
      } else {
        pct = Math.min(100, Math.round((v / habit.goal) * 100));
      }
    }
    const { days, month } = getWeekHeaderParts(w);
    return { w, pct, label: `${days.split('–')[0]} ${month}` };
  });

  // 3. History bars (Week or Month)
  const historyBars =
    historyMode === 'week'
      ? scoreWeeks.map((w) => ({
          label: getWeekHeaderParts(w).days.split('–')[0] + ' ' + getWeekHeaderParts(w).month,
          value: habitStore[w]?.[habit.id] ?? 0,
        }))
      : MONTHS.map((m, mIdx) => {
          let sum = 0;
          WEEK_TO_MONTH.forEach((mapped, wIdx) => {
            if (mapped === mIdx) sum += habitStore[wIdx]?.[habit.id] ?? 0;
          });
          return { label: m, value: formatNumber(sum) };
        });

  const maxHistoryVal = Math.max(1, ...historyBars.map((b) => b.value));

  // 4. Calendar grid (last 16 weeks, 7 rows Sun..Sat)
  const calWeeksCount = Math.min(curWeek + 1, 16);
  const calWeeks = Array.from(
    { length: calWeeksCount },
    (_, i) => curWeek - (calWeeksCount - 1 - i)
  );

  // 5. Best Streaks
  const bestStreaks = computeBestStreaks(habit, dayStore);
  const maxStreak = Math.max(1, ...bestStreaks.map((s) => s.length));

  // 6. Frequency bubble matrix (7 days x 12 months)
  const freqMatrix: number[][] = Array.from({ length: 7 }, () => Array(12).fill(0));
  Object.keys(dayStore).forEach((dateKey) => {
    const val = dayStore[dateKey]?.[habit.id];
    if (!isDayDone(habit, val)) return;
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    freqMatrix[dt.getDay()][dt.getMonth()]++;
  });
  const maxFreq = Math.max(1, ...freqMatrix.flat());

  // SVG Score chart geometry
  const svgW = 560;
  const svgH = 160;
  const padX = 32;
  const padY = 18;
  const chartW = svgW - padX * 2;
  const chartH = svgH - padY * 2;
  const polylinePoints = scorePoints
    .map((pt, i) => {
      const x =
        scorePoints.length === 1
          ? padX + chartW / 2
          : padX + (i / (scorePoints.length - 1)) * chartW;
      const y = padY + chartH - (pt.pct / 100) * chartH;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <section className="detail-view" style={{ '--c': habit.color } as React.CSSProperties}>
      <div className="detail-header">
        <button type="button" className="btn" onClick={onBack}>
          <ArrowLeft size={16} /> Back
        </button>

        <div className="detail-title">
          <span className="detail-emoji">{habit.emoji}</span>
          <div>
            <h2>{habit.name}</h2>
            <div className="detail-sub">
              <span>
                <Target size={13} />{' '}
                {isNumericHabit(habit)
                  ? `${isMaxHabit(habit) ? '≤' : '≥'} ${habit.goal} ${habit.unit || 'hrs'}/wk`
                  : `${habit.goal} days/wk`}
              </span>
              <span>
                <Calendar size={13} /> {habit.goal === 7 ? 'Every day' : `${habit.goal}× week`}
              </span>
              <span>
                <Bell size={13} /> {habit.reminderTime ? habit.reminderTime : 'Off'}
              </span>
            </div>
            {habit.question && (
              <div style={{ fontSize: 13, color: 'var(--dim)', marginTop: 4 }}>
                {habit.question}
              </div>
            )}
            {habit.notes && (
              <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2, fontStyle: 'italic' }}>
                {habit.notes}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-icon"
          title="Edit habit"
          aria-label="Edit habit"
          onClick={onEditHabit}
        >
          <Pencil size={16} />
        </button>

        {onDeleteHabit && habit.id.startsWith('custom_') && (
          <button
            type="button"
            className="btn btn-icon btn-danger"
            title="Delete custom habit"
            aria-label="Delete custom habit"
            onClick={() => {
              if (window.confirm(`Delete "${habit.name}"?`)) {
                onDeleteHabit(habit.id);
                onBack();
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {/* Target (for Measurable, YouTube, and Self Control habits) */}
      {showTargetCard && (
        <div className="detail-card">
          <h3 style={{ color: habit.color }}>Target</h3>
          <div className="target-list">
            {targetRows.map((row) => {
              const pct =
                habit.kind === 'sc'
                  ? 100
                  : Math.min(100, Math.round((row.val / Math.max(0.01, row.goal)) * 100));
              return (
                <div key={row.label} className="target-row">
                  <span className="target-label">{row.label}</span>
                  <div className="target-bar-track">
                    <div
                      className="target-bar-fill"
                      style={{
                        width: `${Math.max(row.val > 0 ? 10 : 0, pct)}%`,
                        backgroundColor: habit.color,
                      }}
                    >
                      <span>{row.val}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Overview */}
      <div className="detail-card">
        <h3 style={{ color: habit.color }}>Overview</h3>
        <div className="overview-grid">
          <div className="overview-stat">
            <b style={{ color: habit.color }}>{scorePct}%</b>
            <span>Score</span>
          </div>
          <div className="overview-stat">
            <b>{monthPct}%</b>
            <span>This Month</span>
          </div>
          <div className="overview-stat">
            <b>{yearPct}%</b>
            <span>2026 Year</span>
          </div>
          <div className="overview-stat">
            <b>{formatNumber(totalDone)}</b>
            <span>{isNumericHabit(habit) ? habit.unit || 'hrs' : 'Total days'}</span>
          </div>
        </div>
      </div>

      {/* Score Line Chart */}
      <div className="detail-card">
        <div className="detail-card-head">
          <h3 style={{ color: habit.color }}>Score</h3>
          <span className="detail-pill">Last {scorePoints.length} weeks</span>
        </div>
        <div className="chart-wrap">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="score-svg" role="img" aria-label="Score trend">
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = padY + chartH - (tick / 100) * chartH;
              return (
                <g key={tick}>
                  <line x1={padX} y1={y} x2={svgW - padX} y2={y} stroke="var(--line)" strokeWidth="1" />
                  <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--dim)">
                    {tick}%
                  </text>
                </g>
              );
            })}
            {scorePoints.length > 1 && (
              <polyline
                fill="none"
                stroke={habit.color}
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
              />
            )}
            {scorePoints.map((pt, i) => {
              const x =
                scorePoints.length === 1
                  ? padX + chartW / 2
                  : padX + (i / (scorePoints.length - 1)) * chartW;
              const y = padY + chartH - (pt.pct / 100) * chartH;
              return (
                <g key={pt.w}>
                  <circle cx={x} cy={y} r="4.5" fill={habit.color} stroke="var(--card)" strokeWidth="1.5" />
                  {i % Math.max(1, Math.floor(scorePoints.length / 6)) === 0 && (
                    <text x={x} y={svgH - 2} textAnchor="middle" fontSize="10" fill="var(--dim)">
                      {pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* History Bar Chart */}
      <div className="detail-card">
        <div className="detail-card-head">
          <h3 style={{ color: habit.color }}>History</h3>
          <div className="seg-toggle">
            <button
              type="button"
              className={historyMode === 'week' ? 'active' : ''}
              onClick={() => setHistoryMode('week')}
            >
              Week
            </button>
            <button
              type="button"
              className={historyMode === 'month' ? 'active' : ''}
              onClick={() => setHistoryMode('month')}
            >
              Month
            </button>
          </div>
        </div>
        <div className="history-bars">
          {historyBars.map((bar) => {
            const hPct = Math.round((bar.value / maxHistoryVal) * 100);
            return (
              <div key={bar.label} className="hbar-col" title={`${bar.label}: ${bar.value}`}>
                <span className="hbar-val">{bar.value > 0 ? bar.value : ''}</span>
                <div className="hbar-track">
                  <div
                    className="hbar-fill"
                    style={{
                      height: `${hPct}%`,
                      backgroundColor: habit.color,
                    }}
                  />
                </div>
                <span className="hbar-lbl">{bar.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Calendar Heatmap */}
      <div className="detail-card">
        <div className="detail-card-head">
          <h3 style={{ color: habit.color }}>Calendar</h3>
          <span className="detail-pill">Last {calWeeksCount} weeks</span>
        </div>
        <div className="cal-scroll">
          <div className="cal-grid">
            {DAY_NAMES.map((dayName, dayIdx) => (
              <div key={dayName} className="cal-row">
                {calWeeks.map((w) => {
                  const start = getWeekStart(w);
                  const dt = new Date(
                    start.getFullYear(),
                    start.getMonth(),
                    start.getDate() + dayIdx
                  );
                  const key = toDateKey(dt);
                  const val = dayStore[key]?.[habit.id];
                  const done = isDayDone(habit, val);
                  const skipped = val === DAY_SKIP;
                  const isFuture = dt.getTime() > today.getTime();
                  return (
                    <div
                      key={key}
                      className={`cal-cell ${done ? 'done' : ''} ${skipped ? 'skip' : ''} ${
                        isFuture ? 'future' : ''
                      }`}
                      style={done ? { backgroundColor: habit.color } : undefined}
                      title={`${dayName} ${dt.getDate()} ${MONTHS[dt.getMonth()]}`}
                    >
                      {dt.getDate()}
                    </div>
                  );
                })}
                <span className="cal-day-lbl">{dayName}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Best Streaks */}
      <div className="detail-card">
        <h3 style={{ color: habit.color }}>Best streaks</h3>
        {bestStreaks.length === 0 ? (
          <p className="note" style={{ margin: 0 }}>
            Log daily check-ins in the Day tab to build and track your streaks.
          </p>
        ) : (
          <div className="streaks-list">
            {bestStreaks.map((s, idx) => {
              const widthPct = Math.max(12, Math.round((s.length / maxStreak) * 100));
              return (
                <div key={`${s.start}-${idx}`} className="streak-row">
                  <span className="streak-date">{s.start}</span>
                  <div className="streak-bar-wrap">
                    <div
                      className="streak-bar"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: habit.color,
                      }}
                    >
                      {s.length}
                    </div>
                  </div>
                  <span className="streak-date right">{s.end}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Frequency Bubble Matrix */}
      <div className="detail-card">
        <h3 style={{ color: habit.color }}>Frequency</h3>
        <div className="freq-scroll">
          <table className="freq-table">
            <tbody>
              {DAY_NAMES.map((dayName, dIdx) => (
                <tr key={dayName}>
                  {MONTHS.map((m, mIdx) => {
                    const count = freqMatrix[dIdx][mIdx];
                    const size = count === 0 ? 0 : 6 + Math.round((count / maxFreq) * 12);
                    return (
                      <td key={m} title={`${dayName} in ${m}: ${count}`}>
                        {count > 0 ? (
                          <span
                            className="freq-dot"
                            style={{
                              width: size,
                              height: size,
                              backgroundColor: habit.color,
                            }}
                          />
                        ) : (
                          <span className="freq-empty" />
                        )}
                      </td>
                    );
                  })}
                  <td className="freq-day">{dayName}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                {MONTHS.map((m) => (
                  <th key={m}>{m}</th>
                ))}
                <th />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
