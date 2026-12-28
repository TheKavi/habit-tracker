import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, Calendar, Pencil, Target, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  Habit,
  MONTHS,
  formatHHMM,
  formatNumber,
  isHHMMUnit,
  isMaxHabit,
  isNumericHabit,
  splitHHMM,
} from '../data/habits';
import {
  DAY_NAMES,
  getCurrentWeekIndex,
  getTodayDate,
  getWeekMonthYear,
  getWeekStart,
} from '../utils/dates';
import { DAY_SKIP, DayNotesStore, DayStore, toDateKey } from '../utils/dayStorage';
import { HabitStore } from '../utils/storage';

interface HabitDetailViewProps {
  habit: Habit;
  habitStore: HabitStore;
  dayStore: DayStore;
  dayNotes: DayNotesStore;
  onBack: () => void;
  onEditHabit: () => void;
  onSetDayValue: (dateKey: string, habitId: string, value: number | undefined) => void;
  onSetDayNote: (dateKey: string, habitId: string, note: string) => void;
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
  const today = getTodayDate();
  const curWeek = getCurrentWeekIndex();
  const defaultStart = getWeekStart(curWeek - 52);

  // Find earliest logged date in dayStore if older than 1 year
  let start = defaultStart;
  for (const k of Object.keys(dayStore)) {
    const [y, m, d] = k.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getTime() < start.getTime()) {
      start = dt;
    }
  }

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

  return streaks.sort((a, b) => b.length - a.length).slice(0, 5);
}

export function HabitDetailView({
  habit,
  habitStore,
  dayStore,
  dayNotes,
  onBack,
  onEditHabit,
  onSetDayValue,
  onSetDayNote,
  onDeleteHabit,
}: HabitDetailViewProps) {
  const [scoreMode, setScoreMode] = useState<'day' | 'week' | 'month' | 'quarter' | 'year'>('week');
  const [activeScoreIdx, setActiveScoreIdx] = useState<number | null>(null);
  const [historyMode, setHistoryMode] = useState<'day' | 'week' | 'month' | 'quarter' | 'year'>('week');
  const [calEdit, setCalEdit] = useState(false);
  const [calZoom, setCalZoom] = useState(false);
  const [calWeeksCount, setCalWeeksCount] = useState(106);
  const [calPopupKey, setCalPopupKey] = useState<string | null>(null);
  const [calNumDraft, setCalNumDraft] = useState('0');
  const [calHhDraft, setCalHhDraft] = useState('0');
  const [calMmDraft, setCalMmDraft] = useState('00');
  const calScrollRef = useRef<HTMLDivElement>(null);
  const calPrevWidthRef = useRef<number | null>(null);
  const calLoadingRef = useRef(false);
  const freqScrollRef = useRef<HTMLDivElement>(null);
  const historyScrollRef = useRef<HTMLDivElement>(null);
  const curWeek = getCurrentWeekIndex();
  const today = getTodayDate();
  const todayKey = toDateKey(today);

  useEffect(() => {
    if (calScrollRef.current && calPrevWidthRef.current === null) {
      calScrollRef.current.scrollLeft = calScrollRef.current.scrollWidth;
    }
    if (freqScrollRef.current) {
      freqScrollRef.current.scrollLeft = freqScrollRef.current.scrollWidth;
    }
  }, [calZoom]);

  useEffect(() => {
    if (calScrollRef.current && calPrevWidthRef.current !== null) {
      const diff = calScrollRef.current.scrollWidth - calPrevWidthRef.current;
      calScrollRef.current.scrollLeft += diff;
      calPrevWidthRef.current = null;
      calLoadingRef.current = false;
    }
  }, [calWeeksCount]);

  const loadEarlierCalWeeks = () => {
    if (!calScrollRef.current || calLoadingRef.current) return;
    calLoadingRef.current = true;
    calPrevWidthRef.current = calScrollRef.current.scrollWidth;
    setCalWeeksCount((c) => c + 52);
  };

  const handleCalScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollLeft <= 120) {
      loadEarlierCalWeeks();
    }
  };

  useEffect(() => {
    if (historyScrollRef.current) {
      historyScrollRef.current.scrollLeft = historyScrollRef.current.scrollWidth;
    }
  }, [historyMode]);

  useEffect(() => {
    if (!calPopupKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCalPopupKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calPopupKey]);

  const curMonth = today.getMonth();
  const curYear = today.getFullYear();

  // 1b. Target breakdown (Today, Week, Month, Quarter, Year) for measurable / sc / yt habits
  const showTargetCard = isNumericHabit(habit) || habit.kind === 'sc';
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

  const curQuarter = Math.floor(curMonth / 3);
  let monthTargetVal = 0;
  let monthWeeksCount = 0;
  let quarterTargetVal = 0;
  let quarterWeeks = 0;
  let yearTargetVal = 0;
  let yearWeeksCount = 0;

  for (let wIdx = curWeek - 60; wIdx <= curWeek; wIdx++) {
    const { month: wMonth, year: wYear } = getWeekMonthYear(wIdx);
    if (wYear !== curYear) continue;
    const wVal =
      habit.kind === 'sc'
        ? habitStore[wIdx]?.sct ?? 0
        : habitStore[wIdx]?.[habit.id] ?? 0;
    yearWeeksCount++;
    yearTargetVal += wVal;
    if (wMonth === curMonth) {
      monthWeeksCount++;
      monthTargetVal += wVal;
    }
    if (Math.floor(wMonth / 3) === curQuarter) {
      quarterWeeks++;
      quarterTargetVal += wVal;
    }
  }

  const dailyGoal = habit.kind === 'sc' ? 1 : habit.goal / 7;
  const targetRows = [
    { label: 'Today', val: formatNumber(todayTargetVal), goal: formatNumber(dailyGoal) },
    { label: 'Week', val: formatNumber(weekTargetVal), goal: formatNumber(habit.goal) },
    { label: 'Month', val: formatNumber(monthTargetVal), goal: formatNumber(habit.goal * Math.max(1, monthWeeksCount)) },
    { label: 'Quarter', val: formatNumber(quarterTargetVal), goal: formatNumber(habit.goal * Math.max(1, quarterWeeks)) },
    { label: 'Year', val: formatNumber(yearTargetVal), goal: formatNumber(habit.goal * Math.max(1, yearWeeksCount)) },
  ];

  // 2. Score trend (Week / Month / Quarter / Year)
  const scoreWeeksCount = 12;
  const scoreWeeks = Array.from(
    { length: scoreWeeksCount },
    (_, i) => curWeek - (scoreWeeksCount - 1 - i)
  );

  const getWeekLoopLabel = (w: number, idx: number, list: number[]) => {
    const start = getWeekStart(w);
    const prevStart = idx > 0 ? getWeekStart(list[idx - 1]) : null;
    if (!prevStart || start.getMonth() !== prevStart.getMonth()) {
      return MONTHS[start.getMonth()];
    }
    return String(start.getDate());
  };

  const getQuarterBucket = (offsetFromCur: number) => {
    const qTotal = curYear * 4 + curQuarter - offsetFromCur;
    const year = Math.floor(qTotal / 4);
    const q = ((qTotal % 4) + 4) % 4;
    return { year, q, label: `Q${q + 1} '${String(year).slice(-2)}` };
  };

  const scorePoints =
    scoreMode === 'day'
      ? Array.from({ length: 14 }, (_, i) => {
          const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (13 - i));
          const key = toDateKey(d);
          const v = dayStore[key]?.[habit.id];
          const pct = isDayDone(habit, v) ? 100 : 0;
          const label = d.getDate() === 1 || i === 0 ? MONTHS[d.getMonth()] : String(d.getDate());
          return { key, pct, label };
        })
      : scoreMode === 'week'
      ? scoreWeeks.map((w, idx) => {
          const v = habitStore[w]?.[habit.id];
          let pct = 0;
          if (v !== undefined) {
            if (isMaxHabit(habit)) {
              pct =
                v <= habit.goal
                  ? 100
                  : Math.max(0, Math.round((1 - (v - habit.goal) / habit.goal) * 100));
            } else {
              pct = Math.min(100, Math.round((v / habit.goal) * 100));
            }
          }
          return { key: String(w), pct, label: getWeekLoopLabel(w, idx, scoreWeeks) };
        })
      : scoreMode === 'month'
      ? Array.from({ length: curMonth + 1 }, (_, mIdx) => {
          let sum = 0;
          let wks = 0;
          for (let wIdx = curWeek - 60; wIdx <= curWeek; wIdx++) {
            const { month: wMonth, year: wYear } = getWeekMonthYear(wIdx);
            if (wYear === curYear && wMonth === mIdx) {
              wks++;
              sum += habitStore[wIdx]?.[habit.id] ?? 0;
            }
          }
          const mGoal = habit.goal * Math.max(1, wks);
          const pct = isMaxHabit(habit)
            ? sum <= mGoal
              ? 100
              : Math.max(0, Math.round((1 - (sum - mGoal) / mGoal) * 100))
            : Math.min(100, Math.round((sum / mGoal) * 100));
          return { key: MONTHS[mIdx], pct, label: MONTHS[mIdx] };
        })
      : scoreMode === 'quarter'
      ? Array.from({ length: 4 }, (_, i) => {
          const { year, q, label } = getQuarterBucket(3 - i);
          let sum = 0;
          let wks = 0;
          for (let w = curWeek - 60; w <= curWeek; w++) {
            const st = getWeekStart(w);
            const wYear = st.getFullYear();
            const wQ = Math.floor(st.getMonth() / 3);
            if (wYear === year && wQ === q) {
              wks++;
              sum += habitStore[w]?.[habit.id] ?? 0;
            }
          }
          const qGoal = habit.goal * Math.max(1, wks);
          const pct = isMaxHabit(habit)
            ? sum <= qGoal
              ? 100
              : Math.max(0, Math.round((1 - (sum - qGoal) / qGoal) * 100))
            : Math.min(100, Math.round((sum / qGoal) * 100));
          return { key: label, pct, label };
        })
      : [curYear - 1, curYear].map((yr) => {
          let sum = 0;
          let wks = 0;
          for (let w = curWeek - 106; w <= curWeek; w++) {
            const st = getWeekStart(w);
            if (st.getFullYear() === yr) {
              wks++;
              sum += habitStore[w]?.[habit.id] ?? 0;
            }
          }
          const yGoal = habit.goal * Math.max(1, wks);
          const pct = isMaxHabit(habit)
            ? sum <= yGoal
              ? 100
              : Math.max(0, Math.round((1 - (sum - yGoal) / yGoal) * 100))
            : Math.min(100, Math.round((sum / yGoal) * 100));
          return { key: String(yr), pct, label: String(yr) };
        });

  // 3. History bars (Week / Month / Quarter / Year)
  const getHistWeekVal = (w: number) =>
    habit.kind === 'sc' ? habitStore[w]?.sct ?? 0 : habitStore[w]?.[habit.id] ?? 0;

  const historyBars =
    historyMode === 'day'
      ? Array.from({ length: 14 }, (_, i) => {
          const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (13 - i));
          const key = toDateKey(d);
          const raw = dayStore[key]?.[habit.id];
          const value =
            raw === undefined || raw === DAY_SKIP
              ? 0
              : habit.kind === 'sc'
              ? raw
              : isNumericHabit(habit)
              ? formatNumber(raw)
              : raw === 1
              ? 1
              : 0;
          const label = d.getDate() === 1 || i === 0 ? MONTHS[d.getMonth()] : String(d.getDate());
          return { label, value };
        })
      : historyMode === 'week'
      ? scoreWeeks.map((w, idx) => ({
          label: getWeekLoopLabel(w, idx, scoreWeeks),
          value: formatNumber(getHistWeekVal(w)),
        }))
      : historyMode === 'month'
      ? Array.from({ length: curMonth + 1 }, (_, mIdx) => {
          let sum = 0;
          for (let wIdx = curWeek - 60; wIdx <= curWeek; wIdx++) {
            const { month: wMonth, year: wYear } = getWeekMonthYear(wIdx);
            if (wYear === curYear && wMonth === mIdx) {
              sum += getHistWeekVal(wIdx);
            }
          }
          return { label: MONTHS[mIdx], value: formatNumber(sum) };
        })
      : historyMode === 'quarter'
      ? Array.from({ length: 4 }, (_, i) => {
          const { year, q, label } = getQuarterBucket(3 - i);
          let sum = 0;
          for (let w = curWeek - 60; w <= curWeek; w++) {
            const st = getWeekStart(w);
            if (st.getFullYear() === year && Math.floor(st.getMonth() / 3) === q) {
              sum += getHistWeekVal(w);
            }
          }
          return { label, value: formatNumber(sum) };
        })
      : [curYear - 1, curYear].map((yr) => {
          let sum = 0;
          for (let w = curWeek - 106; w <= curWeek; w++) {
            const st = getWeekStart(w);
            if (st.getFullYear() === yr) {
              sum += getHistWeekVal(w);
            }
          }
          return { label: String(yr), value: formatNumber(sum) };
        });

  const maxHistoryVal = Math.max(1, ...historyBars.map((b) => b.value));

  // 4. Calendar grid (unlimited past weeks, 7 rows Sun..Sat)
  const calWeeks = Array.from(
    { length: calWeeksCount },
    (_, i) => curWeek - (calWeeksCount - 1 - i)
  );

  // 5. Best Streaks
  const bestStreaks = computeBestStreaks(habit, dayStore);
  const maxStreak = Math.max(1, ...bestStreaks.map((s) => s.length));

  // 6. Frequency bubble matrix (7 days x 24 months, current month on the right)
  const freqMonths = Array.from({ length: 24 }, (_, i) => {
    const dt = new Date(curYear, curMonth - (23 - i), 1);
    return {
      year: dt.getFullYear(),
      month: dt.getMonth(),
      key: `${dt.getFullYear()}-${dt.getMonth()}`,
      label:
        dt.getMonth() === 0 || dt.getFullYear() !== curYear
          ? `${MONTHS[dt.getMonth()]} '${String(dt.getFullYear()).slice(-2)}`
          : MONTHS[dt.getMonth()],
    };
  });

  const freqMap = new Map<string, number>();
  let maxFreq = 1;
  Object.keys(dayStore).forEach((dateKey) => {
    const val = dayStore[dateKey]?.[habit.id];
    if (!isDayDone(habit, val)) return;
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const k = `${dt.getDay()}-${dt.getFullYear()}-${dt.getMonth()}`;
    const next = (freqMap.get(k) || 0) + 1;
    freqMap.set(k, next);
    if (next > maxFreq) maxFreq = next;
  });

  // SVG Score chart geometry
  const svgW = 560;
  const svgH = 184;
  const padX = 36;
  const padTop = 18;
  const padBottom = 28;
  const chartW = svgW - padX * 2;
  const chartH = svgH - padTop - padBottom;
  const baseY = padTop + chartH;

  const scoreCoords = scorePoints.map((pt, i) => ({
    ...pt,
    x:
      scorePoints.length === 1
        ? padX + chartW / 2
        : padX + (i / (scorePoints.length - 1)) * chartW,
    y: padTop + chartH - (pt.pct / 100) * chartH,
  }));

  const scoreLinePath = scoreCoords.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x},${pt.y}`;
    const prev = scoreCoords[i - 1];
    const midX = (prev.x + pt.x) / 2;
    return `${acc} C ${midX},${prev.y} ${midX},${pt.y} ${pt.x},${pt.y}`;
  }, '');

  const scoreAreaPath =
    scoreCoords.length > 1
      ? `${scoreLinePath} L ${scoreCoords[scoreCoords.length - 1].x},${baseY} L ${scoreCoords[0].x},${baseY} Z`
      : '';

  const highlightedIdx =
    activeScoreIdx !== null && activeScoreIdx < scoreCoords.length
      ? activeScoreIdx
      : scoreCoords.length - 1;
  const highlightedPt = scoreCoords[highlightedIdx];
  const scoreGradId = `score-grad-${habit.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <section className="detail-view" style={{ '--c': habit.color } as React.CSSProperties}>
      <div className="detail-header">
        <div className="detail-header-top">
          <button type="button" className="btn" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>

          <div className="detail-header-actions">
            <button
              type="button"
              className="btn btn-icon"
              title="Edit habit"
              aria-label="Edit habit"
              onClick={onEditHabit}
            >
              <Pencil size={16} />
            </button>
            {onDeleteHabit && (
              <button
                type="button"
                className="btn btn-icon btn-danger"
                title="Delete habit"
                aria-label="Delete habit"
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
        </div>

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
                      <span>{isHHMMUnit(habit.unit) ? formatHHMM(row.val) : row.val}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Score Line Chart */}
      <div className="detail-card">
        <div className="detail-card-head">
          <h3 style={{ color: habit.color }}>Score</h3>
          <div className="seg-toggle">
            {(['day', 'week', 'month', 'quarter', 'year'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={scoreMode === m ? 'active' : ''}
                onClick={() => {
                  setScoreMode(m);
                  setActiveScoreIdx(null);
                }}
              >
                {m[0].toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="chart-wrap">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="score-svg"
            role="img"
            aria-label="Score trend"
            onMouseLeave={() => setActiveScoreIdx(null)}
          >
            <defs>
              <linearGradient id={scoreGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={habit.color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={habit.color} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = padTop + chartH - (tick / 100) * chartH;
              return (
                <g key={tick}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={svgW - padX}
                    y2={y}
                    stroke="var(--line)"
                    strokeWidth="1"
                    strokeDasharray={tick === 0 ? undefined : '3 4'}
                  />
                  <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="11" fill="var(--dim)">
                    {tick}%
                  </text>
                </g>
              );
            })}
            {highlightedPt && (
              <line
                x1={highlightedPt.x}
                y1={padTop}
                x2={highlightedPt.x}
                y2={baseY}
                stroke={habit.color}
                strokeOpacity="0.3"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}
            {scoreAreaPath && <path d={scoreAreaPath} fill={`url(#${scoreGradId})`} />}
            {scoreCoords.length > 1 && (
              <path
                d={scoreLinePath}
                fill="none"
                stroke={habit.color}
                strokeWidth="2.75"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {scoreCoords.map((pt, i) => {
              const step = Math.max(1, Math.ceil(scoreCoords.length / 6));
              const isHighlighted = i === highlightedIdx;
              return (
                <g
                  key={pt.key}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setActiveScoreIdx(i)}
                  onClick={() => setActiveScoreIdx(i)}
                >
                  <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                  {isHighlighted && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="8"
                      fill={habit.color}
                      fillOpacity="0.22"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHighlighted ? 5 : 3.5}
                    fill={isHighlighted ? habit.color : 'var(--card)'}
                    stroke={habit.color}
                    strokeWidth={isHighlighted ? 2 : 2.25}
                  />
                  {(i % step === 0 || i === scoreCoords.length - 1) && (
                    <text
                      x={pt.x}
                      y={svgH - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={isHighlighted ? 700 : 500}
                      fill={isHighlighted ? 'var(--ink)' : 'var(--dim)'}
                    >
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
            {(['day', 'week', 'month', 'quarter', 'year'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={historyMode === m ? 'active' : ''}
                onClick={() => setHistoryMode(m)}
              >
                {m[0].toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="history-bars" ref={historyScrollRef}>
          {historyBars.map((bar, idx) => {
            const hPct = Math.round((bar.value / maxHistoryVal) * 100);
            return (
              <div key={`${bar.label}-${idx}`} className="hbar-col" title={`${bar.label}: ${bar.value}`}>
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
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 32, height: 32, padding: 0 }}
            onClick={() => setCalZoom((z) => !z)}
            title={calZoom ? 'Zoom out calendar' : 'Zoom in calendar'}
            aria-label={calZoom ? 'Zoom out calendar' : 'Zoom in calendar'}
          >
            {calZoom ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
          </button>
        </div>
        <div className="cal-scroll" ref={calScrollRef} onScroll={handleCalScroll}>
          <div className={`cal-grid ${calZoom ? 'zoomed' : ''}`}>
            <div className="cal-row cal-months-row">
              {calWeeks.map((w, idx) => {
                const st = getWeekStart(w);
                const prevSt = idx > 0 ? getWeekStart(calWeeks[idx - 1]) : null;
                const isNewMonth = !prevSt || st.getMonth() !== prevSt.getMonth();
                return (
                  <span key={`m-${w}`} className="cal-month-lbl">
                    {isNewMonth
                      ? st.getFullYear() !== curYear && st.getMonth() === 0
                        ? `Jan '${String(st.getFullYear()).slice(-2)}`
                        : MONTHS[st.getMonth()]
                      : ''}
                  </span>
                );
              })}
              <span className="cal-day-lbl" />
            </div>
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
                  const isToday = key === todayKey;

                  const cycleCalendarDay = () => {
                    if (isFuture) return;
                    if (habit.kind !== 'standard') {
                      if (isHHMMUnit(habit.unit)) {
                        const { hh, mm } = splitHHMM(val !== undefined && val !== DAY_SKIP ? val : 0);
                        setCalHhDraft(hh);
                        setCalMmDraft(mm);
                      } else {
                        setCalNumDraft(val !== undefined && val !== DAY_SKIP ? String(val) : '0');
                      }
                      setCalPopupKey(key);
                      return;
                    }
                    if (done) {
                      onSetDayValue(key, habit.id, DAY_SKIP);
                    } else if (skipped) {
                      onSetDayValue(key, habit.id, undefined);
                    } else {
                      onSetDayValue(key, habit.id, 1);
                    }
                  };

                  return (
                    <div
                      key={key}
                      className={`cal-cell ${done ? 'done' : ''} ${skipped ? 'skip' : ''} ${
                        isFuture ? 'future' : ''
                      } ${isToday ? 'today' : ''} ${calEdit && !isFuture ? 'editable' : ''}`}
                      style={
                        done
                          ? { backgroundColor: habit.color }
                          : skipped
                          ? {
                              backgroundImage: `repeating-linear-gradient(45deg, ${habit.color}55, ${habit.color}55 4px, transparent 4px, transparent 8px)`,
                              borderColor: habit.color,
                            }
                          : undefined
                      }
                      onClick={() => {
                        if (calEdit) cycleCalendarDay();
                      }}
                      onDoubleClick={cycleCalendarDay}
                      title={`${dayName} ${dt.getDate()} ${MONTHS[dt.getMonth()]} (double-click to toggle)`}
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
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
          <button
            type="button"
            className={`btn ${calEdit ? 'btn-primary' : ''}`}
            style={{ padding: '6px 18px', fontSize: 12, letterSpacing: '0.06em' }}
            onClick={() => setCalEdit((v) => !v)}
          >
            {calEdit ? 'DONE' : 'EDIT'}
          </button>
        </div>
      </div>

      {calPopupKey && (
        <div
          className="mini-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCalPopupKey(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Enter ${habit.name}`}
        >
          <div className="mini-dialog">
            <textarea
              className="mini-notes"
              placeholder="Notes"
              value={dayNotes[calPopupKey]?.[habit.id] || ''}
              onChange={(e) => onSetDayNote(calPopupKey, habit.id, e.target.value)}
              aria-label="Notes"
            />
            <div className="mini-bar">
              {isHHMMUnit(habit.unit) ? (
                <div className="mini-hhmm">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    className="mini-hhmm-input"
                    value={calHhDraft}
                    onChange={(e) => setCalHhDraft(e.target.value)}
                    aria-label="Hours"
                    placeholder="0"
                    autoFocus
                  />
                  <span className="mini-hhmm-colon">:</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="59"
                    className="mini-hhmm-input"
                    value={calMmDraft}
                    onChange={(e) => setCalMmDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (calHhDraft.trim() === '' && calMmDraft.trim() === '') {
                          onSetDayValue(calPopupKey, habit.id, undefined);
                          setCalPopupKey(null);
                          return;
                        }
                        const hh = Math.max(0, parseInt(calHhDraft || '0', 10) || 0);
                        const mm = Math.max(0, parseInt(calMmDraft || '0', 10) || 0);
                        const hours = Math.round(((hh * 60 + mm) / 60) * 10000) / 10000;
                        onSetDayValue(calPopupKey, habit.id, hours);
                        setCalPopupKey(null);
                      }
                    }}
                    aria-label="Minutes"
                    placeholder="00"
                  />
                </div>
              ) : (
                <input
                  type="number"
                  inputMode="decimal"
                  step={habit.kind === 'sc' ? '1' : 'any'}
                  min="0"
                  className="mini-num-input"
                  value={calNumDraft}
                  onChange={(e) => setCalNumDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const trimmed = calNumDraft.trim();
                      if (trimmed === '') {
                        onSetDayValue(calPopupKey, habit.id, undefined);
                      } else {
                        const parsed = parseFloat(trimmed);
                        if (!Number.isNaN(parsed)) {
                          onSetDayValue(
                            calPopupKey,
                            habit.id,
                            habit.kind === 'sc' ? Math.max(0, Math.round(parsed)) : Math.max(0, parsed)
                          );
                        }
                      }
                      setCalPopupKey(null);
                    }
                  }}
                  autoFocus
                  aria-label="Value"
                />
              )}
              <button
                type="button"
                className="mini-bar-btn"
                onClick={() => {
                  if (isHHMMUnit(habit.unit)) {
                    if (calHhDraft.trim() === '' && calMmDraft.trim() === '') {
                      onSetDayValue(calPopupKey, habit.id, undefined);
                      setCalPopupKey(null);
                      return;
                    }
                    const hh = Math.max(0, parseInt(calHhDraft || '0', 10) || 0);
                    const mm = Math.max(0, parseInt(calMmDraft || '0', 10) || 0);
                    const hours = Math.round(((hh * 60 + mm) / 60) * 10000) / 10000;
                    onSetDayValue(calPopupKey, habit.id, hours);
                    setCalPopupKey(null);
                    return;
                  }
                  const trimmed = calNumDraft.trim();
                  if (trimmed === '') {
                    onSetDayValue(calPopupKey, habit.id, undefined);
                  } else {
                    const parsed = parseFloat(trimmed);
                    if (!Number.isNaN(parsed)) {
                      onSetDayValue(
                        calPopupKey,
                        habit.id,
                        habit.kind === 'sc' ? Math.max(0, Math.round(parsed)) : Math.max(0, parsed)
                      );
                    }
                  }
                  setCalPopupKey(null);
                }}
              >
                SAVE
              </button>
              <button
                type="button"
                className="mini-bar-btn"
                onClick={() => setCalPopupKey(null)}
              >
                SKIP
              </button>
              <button
                type="button"
                className="mini-bar-btn"
                style={{ flex: '0 0 40px', color: 'var(--bad-ink)' }}
                title="Clear entry"
                aria-label="Clear entry"
                onClick={() => {
                  onSetDayValue(calPopupKey, habit.id, undefined);
                  setCalPopupKey(null);
                }}
              >
                <X size={17} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>
      )}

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
        <div className="freq-scroll" ref={freqScrollRef}>
          <table className="freq-table">
            <tbody>
              {DAY_NAMES.map((dayName, dIdx) => (
                <tr key={dayName}>
                  {freqMonths.map((m) => {
                    const count = freqMap.get(`${dIdx}-${m.key}`) || 0;
                    const size = count === 0 ? 0 : 6 + Math.round((count / maxFreq) * 12);
                    return (
                      <td key={m.key} title={`${dayName} in ${m.label}: ${count}`}>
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
                {freqMonths.map((m) => (
                  <th key={m.key}>{m.label}</th>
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
