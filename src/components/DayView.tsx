import { useEffect, useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import { Habit, MONTHS, formatNumber, isMaxHabit, isNumericHabit } from '../data/habits';
import { DAY_NAMES, getCurrentWeekIndex, getTodayDate, getWeekStart } from '../utils/dates';
import { DAY_SKIP, DayNotesStore, DayStore, fromDateKey, toDateKey } from '../utils/dayStorage';
import { HabitStore } from '../utils/storage';

interface DayViewProps {
  habits: Habit[];
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  dayStore: DayStore;
  dayNotes: DayNotesStore;
  habitStore: HabitStore;
  onSetDayValue: (dateKey: string, habitId: string, value: number | undefined) => void;
  onSetDayNote: (dateKey: string, habitId: string, note: string) => void;
  onSelectHabit: (habitId: string) => void;
}

const YT_PRESETS = [0, 0.25, 0.5, 0.75, 1, 1.5];

function ProgressRing({ ratio, color }: { ratio: number; color: string }) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = 7;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped);
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="loop-ring" aria-hidden="true">
      <circle cx="9" cy="9" r={r} fill="none" stroke="var(--line)" strokeWidth="2.5" />
      {clamped > 0 && (
        <circle
          cx="9"
          cy="9"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 9 9)"
        />
      )}
    </svg>
  );
}

export function DayView({
  habits,
  dayStore,
  dayNotes,
  habitStore,
  onSetDayValue,
  onSetDayNote,
  onSelectHabit,
}: DayViewProps) {
  const [showMoreDays, setShowMoreDays] = useState(false);
  const [popup, setPopup] = useState<{ habitId: string; dateKey: string } | null>(null);

  useEffect(() => {
    if (!popup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopup(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popup]);

  const today = getTodayDate();
  const todayKey = toDateKey(today);
  const startOfYear = getWeekStart(0);
  const totalDaysSinceStart = Math.max(
    1,
    Math.floor((today.getTime() - startOfYear.getTime()) / 86400000) + 1
  );
  const dayCount = showMoreDays ? totalDaysSinceStart : Math.min(totalDaysSinceStart, 14);

  const days = Array.from({ length: dayCount }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    return {
      date: d,
      key: toDateKey(d),
      dayName: DAY_NAMES[d.getDay()].toUpperCase(),
      dayNum: d.getDate(),
      month: MONTHS[d.getMonth()],
    };
  });

  const curWeek = getCurrentWeekIndex();
  const curWeekRecord = habitStore[curWeek] || {};

  const renderCellContent = (habit: Habit, val: number | undefined) => {
    if (val === DAY_SKIP) {
      return <span className="loop-skip" title="Skipped">–</span>;
    }

    if (isNumericHabit(habit)) {
      if (val === undefined) {
        return <X size={15} strokeWidth={2.5} className="loop-cross" />;
      }
      const onTrack = isMaxHabit(habit) ? val <= habit.goal / 7 : val >= habit.goal / 7;
      return (
        <span className="loop-num" style={{ color: onTrack ? habit.color : 'var(--dim)' }}>
          <b>{formatNumber(val)}</b>
          <small>{habit.unit || 'hrs'}</small>
        </span>
      );
    }

    if (habit.kind === 'sc') {
      if (val === undefined) {
        return <X size={15} strokeWidth={2.5} className="loop-cross" />;
      }
      return (
        <span
          className="loop-num"
          style={{ color: val === 0 ? habit.color : 'var(--bad-ink)' }}
        >
          <b>{val}</b>
          <small>Time</small>
        </span>
      );
    }

    // Standard Yes/No habit: default is Cross (✕)
    if (val === 1) {
      return <Check size={18} strokeWidth={3} style={{ color: habit.color }} />;
    }
    return <X size={15} strokeWidth={2.5} className="loop-cross" />;
  };

  const popupHabit = popup ? habits.find((h) => h.id === popup.habitId) : undefined;
  const popupVal = popup ? dayStore[popup.dateKey]?.[popup.habitId] : undefined;
  const popupNote = popup ? dayNotes[popup.dateKey]?.[popup.habitId] || '' : '';
  const popupDate = popup ? fromDateKey(popup.dateKey) : undefined;

  return (
    <section aria-label="Loop-style Daily Grid">
      <div className="table-scroll loop-grid">
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {days.map((d) => (
                <th
                  key={d.key}
                  className={d.key === todayKey ? 'cur' : ''}
                  title={`${d.dayName} ${d.dayNum} ${d.month}`}
                >
                  {d.dayName}
                  <small>{d.dayNum}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => {
              const weekVal = curWeekRecord[habit.id];
              const ratio =
                weekVal === undefined
                  ? 0
                  : isMaxHabit(habit)
                  ? weekVal <= habit.goal
                    ? 1
                    : Math.max(0, 1 - (weekVal - habit.goal) / Math.max(1, habit.goal))
                  : weekVal / habit.goal;

              return (
                <tr key={habit.id}>
                  <td
                    title={`View ${habit.name} details`}
                    className="clickable-habit"
                    onClick={() => onSelectHabit(habit.id)}
                  >
                    <div className="loop-habit-cell">
                      <ProgressRing ratio={ratio} color={habit.color} />
                      <span className="loop-habit-name">
                        {habit.emoji} {habit.name}
                      </span>
                    </div>
                  </td>
                  {days.map((d) => {
                    const val = dayStore[d.key]?.[habit.id];
                    const hasNote = Boolean(dayNotes[d.key]?.[habit.id]);
                    return (
                      <td
                        key={d.key}
                        className="loop-day-cell"
                        onClick={() => setPopup({ habitId: habit.id, dateKey: d.key })}
                        role="button"
                        tabIndex={0}
                        title={hasNote ? dayNotes[d.key][habit.id] : undefined}
                        aria-label={`${habit.name} on ${d.dayName} ${d.dayNum} ${d.month}`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPopup({ habitId: habit.id, dateKey: d.key });
                          }
                        }}
                      >
                        {hasNote && <span className="loop-note-dot" aria-hidden="true" />}
                        {renderCellContent(habit, val)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="controls-row">
        <button type="button" className="btn" onClick={() => setShowMoreDays((v) => !v)}>
          {showMoreDays ? 'Show recent 14 days' : `Show all ${totalDaysSinceStart} days`}
        </button>

        <div className="legend">
          <span className="legend-item">
            <Check size={14} strokeWidth={3} style={{ color: 'var(--acc)' }} /> Done
          </span>
          <span className="legend-item">
            <X size={14} strokeWidth={2.5} className="loop-cross" /> Not done (default)
          </span>
          <span className="legend-item">
            <span className="loop-skip">–</span> Skipped
          </span>
        </div>
      </div>

      <p className="note">
        Newest day is on the left, just like Loop Habit Tracker. Tap any box to mark Tick (✓), Cross (✕), or Skip (–). Daily marks automatically fill your Weeks &amp; Months totals.
      </p>

      {popup && popupHabit && popupDate && (
        <div
          className="sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPopup(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Mark ${popupHabit.name}`}
        >
          <div className="loop-popup">
            <div className="loop-popup-head" style={{ borderLeftColor: popupHabit.color }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 17 }}>
                  {popupHabit.emoji} {popupHabit.name}
                </div>
                <div style={{ fontSize: 13, color: 'var(--dim)' }}>
                  {DAY_NAMES[popupDate.getDay()]}, {popupDate.getDate()}{' '}
                  {MONTHS[popupDate.getMonth()]} {popupDate.getFullYear()}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setPopup(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {isNumericHabit(popupHabit) ? (
              <>
                {popupHabit.kind === 'yt' && (
                  <div className="yt-presets" style={{ marginBottom: 10 }}>
                    {YT_PRESETS.map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        className={`preset-btn ${popupVal === hrs ? 'active' : ''}`}
                        onClick={() => {
                          onSetDayValue(popup.dateKey, popupHabit.id, hrs);
                          setPopup(null);
                        }}
                      >
                        {hrs === 0 ? '0m' : `${Math.round(hrs * 60)}m`}
                      </button>
                    ))}
                  </div>
                )}
                <div className="row2" style={{ marginTop: 0, marginBottom: 12 }}>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    placeholder={popupHabit.unit || 'value'}
                    value={popupVal === undefined || popupVal === DAY_SKIP ? '' : popupVal}
                    onChange={(e) => {
                      const parsed = parseFloat(e.target.value);
                      onSetDayValue(
                        popup.dateKey,
                        popupHabit.id,
                        Number.isNaN(parsed) ? undefined : Math.max(0, parsed)
                      );
                    }}
                    aria-label={`${popupHabit.name} value`}
                  />
                  <span>{popupHabit.unit || 'hours'} today</span>
                </div>
              </>
            ) : popupHabit.kind === 'sc' ? (
              <div className="sc-popup-extra">
                <div className="yt-presets" style={{ marginBottom: 10 }}>
                  {[0, 1, 2, 3, 4, 5].map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`preset-btn ${popupVal === t ? 'active' : ''}`}
                      onClick={() => {
                        onSetDayValue(popup.dateKey, popupHabit.id, t);
                        setPopup(null);
                      }}
                    >
                      {t} Time
                    </button>
                  ))}
                </div>
                <div className="row2" style={{ marginTop: 0 }}>
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    placeholder="0"
                    value={popupVal === undefined || popupVal === DAY_SKIP ? '' : popupVal}
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      onSetDayValue(
                        popup.dateKey,
                        popupHabit.id,
                        Number.isNaN(parsed) ? undefined : Math.max(0, parsed)
                      );
                    }}
                    aria-label="Self Control times today"
                  />
                  <span>times today (0 = clean day)</span>
                </div>
              </div>
            ) : null}

            <textarea
              className="loop-notes-input"
              placeholder="Notes"
              value={popupNote}
              onChange={(e) => onSetDayNote(popup.dateKey, popupHabit.id, e.target.value)}
              aria-label="Notes for this day"
            />

            <div className="loop-action-row">
              {popupHabit.kind !== 'sc' && !isNumericHabit(popupHabit) ? (
                <button
                  type="button"
                  className={`loop-action-btn tick ${popupVal === 1 ? 'active' : ''}`}
                  onClick={() => {
                    onSetDayValue(popup.dateKey, popupHabit.id, 1);
                    setPopup(null);
                  }}
                  title="Tick (Done)"
                >
                  <Check size={20} strokeWidth={3} />
                  <span>Tick</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="loop-action-btn tick active"
                  onClick={() => setPopup(null)}
                  title="Save"
                >
                  <Check size={20} strokeWidth={3} />
                  <span>Save</span>
                </button>
              )}

              <button
                type="button"
                className={`loop-action-btn skip ${popupVal === DAY_SKIP ? 'active' : ''}`}
                onClick={() => {
                  onSetDayValue(popup.dateKey, popupHabit.id, DAY_SKIP);
                  setPopup(null);
                }}
                title="Skip"
              >
                <Minus size={20} strokeWidth={3} />
                <span>Skip</span>
              </button>

              <button
                type="button"
                className={`loop-action-btn cross ${popupVal === undefined ? 'active' : ''}`}
                onClick={() => {
                  onSetDayValue(popup.dateKey, popupHabit.id, undefined);
                  setPopup(null);
                }}
                title="Cross (Clear)"
              >
                <X size={20} strokeWidth={2.5} />
                <span>Cross</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
