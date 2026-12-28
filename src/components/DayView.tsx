import { useEffect, useRef, useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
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
import { DAY_NAMES, getTodayDate } from '../utils/dates';
import { DAY_SKIP, DayNotesStore, DayStore, toDateKey } from '../utils/dayStorage';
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
  onReorderHabits: (nextHabits: Habit[]) => void;
  onOpenAddHabit?: () => void;
}

export function DayView({
  habits,
  dayStore,
  dayNotes,
  onSetDayValue,
  onSetDayNote,
  onSelectHabit,
  onReorderHabits,
  onOpenAddHabit,
}: DayViewProps) {
  const [dayCount, setDayCount] = useState(60);
  const [popup, setPopup] = useState<{ habitId: string; dateKey: string } | null>(null);
  const [numDraft, setNumDraft] = useState('');
  const [hhDraft, setHhDraft] = useState('0');
  const [mmDraft, setMmDraft] = useState('00');
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const pressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const dragTimerRef = useRef<number | null>(null);
  const dragActiveRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragIndexRef = useRef(-1);
  const habitsRef = useRef(habits);
  habitsRef.current = habits;

  useEffect(() => {
    if (!popup) return;
    const val = dayStore[popup.dateKey]?.[popup.habitId];
    const h = habitsRef.current.find((item) => item.id === popup.habitId);
    if (h && isHHMMUnit(h.unit)) {
      const { hh, mm } = splitHHMM(val !== undefined && val !== DAY_SKIP ? val : 0);
      setHhDraft(hh);
      setMmDraft(mm);
    } else {
      setNumDraft(val !== undefined && val !== DAY_SKIP ? String(val) : '0');
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopup(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popup, dayStore]);

  const today = getTodayDate();
  const todayKey = toDateKey(today);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 250) {
      setDayCount((c) => c + 60);
    }
  };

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

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const clearDrag = () => {
    if (dragTimerRef.current !== null) {
      window.clearTimeout(dragTimerRef.current);
      dragTimerRef.current = null;
    }
  };

  const handleHabitPointerDown = (
    e: React.PointerEvent<HTMLTableCellElement>,
    habit: Habit,
    idx: number
  ) => {
    clearDrag();
    dragActiveRef.current = false;
    dragStartYRef.current = e.clientY;
    dragIndexRef.current = idx;
    const target = e.currentTarget;
    const pointerId = e.pointerId;

    dragTimerRef.current = window.setTimeout(() => {
      dragActiveRef.current = true;
      setDraggingId(habit.id);
      try {
        target.setPointerCapture(pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }, 240);
  };

  const handleHabitPointerMove = (e: React.PointerEvent<HTMLTableCellElement>) => {
    if (!dragActiveRef.current) {
      if (Math.abs(e.clientY - dragStartYRef.current) > 8) {
        clearDrag();
      }
      return;
    }

    const rowHeight = e.currentTarget.getBoundingClientRect().height || 41;
    const deltaRows = Math.round((e.clientY - dragStartYRef.current) / rowHeight);
    if (deltaRows === 0) return;

    const currentList = habitsRef.current;
    const fromIdx = dragIndexRef.current;
    const toIdx = Math.max(0, Math.min(currentList.length - 1, fromIdx + deltaRows));
    if (toIdx === fromIdx) return;

    const next = [...currentList];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    dragIndexRef.current = toIdx;
    dragStartYRef.current += (toIdx - fromIdx) * rowHeight;
    onReorderHabits(next);
  };

  const handleHabitPointerUp = () => {
    clearDrag();
    if (dragActiveRef.current) {
      setDraggingId(null);
      window.setTimeout(() => {
        dragActiveRef.current = false;
      }, 50);
    }
  };

  const handleCellPointerDown = (habit: Habit, dateKey: string) => {
    longPressedRef.current = false;
    if (habit.kind !== 'standard') return;
    clearPressTimer();
    pressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setPopup({ habitId: habit.id, dateKey });
    }, 450);
  };

  const handleCellClick = (habit: Habit, dateKey: string) => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    if (habit.kind !== 'standard') {
      setPopup({ habitId: habit.id, dateKey });
      return;
    }
    // Standard Yes/No tap cycle: Cross (undefined) -> Tick (1) -> Skip (-1) -> Cross (undefined)
    const cur = dayStore[dateKey]?.[habit.id];
    const next = cur === undefined ? 1 : cur === 1 ? DAY_SKIP : undefined;
    onSetDayValue(dateKey, habit.id, next);
  };

  const renderCellContent = (habit: Habit, val: number | undefined) => {
    if (val === DAY_SKIP) {
      return (
        <span className="loop-skip" style={{ color: habit.color, opacity: 1 }} title="Skipped">
          –
        </span>
      );
    }

    if (isNumericHabit(habit) || habit.kind === 'sc') {
      if (val === undefined) {
        return <X size={15} strokeWidth={2.5} className="loop-cross" />;
      }
      const dailyTarget =
        habit.targetPeriod === 'day' && habit.targetValue !== undefined
          ? habit.targetValue
          : habit.kind === 'sc'
          ? habit.targetValue ?? 0
          : habit.goal / 7;
      const isMax =
        habit.kind === 'sc'
          ? habit.direction
            ? habit.direction === 'max'
            : true
          : isMaxHabit(habit);
      const onTrack = isMax ? val <= dailyTarget : val >= dailyTarget;
      return (
        <span className="loop-num" style={{ color: onTrack ? habit.color : 'var(--dim)' }}>
          <b>{isHHMMUnit(habit.unit) ? formatHHMM(val) : formatNumber(val)}</b>
          <small>{habit.unit || (habit.kind === 'sc' ? 'Time' : 'hrs')}</small>
        </span>
      );
    }

    if (val === 1) {
      return <Check size={25} strokeWidth={3.25} style={{ color: habit.color }} />;
    }
    return <X size={16} strokeWidth={2.5} className="loop-cross" />;
  };

  const popupHabit = popup ? habits.find((h) => h.id === popup.habitId) : undefined;
  const popupVal = popup ? dayStore[popup.dateKey]?.[popup.habitId] : undefined;
  const popupNote = popup ? dayNotes[popup.dateKey]?.[popup.habitId] || '' : '';
  const isMeasurablePopup = popupHabit ? popupHabit.kind !== 'standard' : false;

  const saveNumericDraft = () => {
    if (!popup || !popupHabit) return;
    if (isHHMMUnit(popupHabit.unit)) {
      if (hhDraft.trim() === '' && mmDraft.trim() === '') {
        onSetDayValue(popup.dateKey, popupHabit.id, undefined);
        setPopup(null);
        return;
      }
      const hh = Math.max(0, parseInt(hhDraft || '0', 10) || 0);
      const mm = Math.max(0, parseInt(mmDraft || '0', 10) || 0);
      const hours = Math.round(((hh * 60 + mm) / 60) * 10000) / 10000;
      onSetDayValue(popup.dateKey, popupHabit.id, hours);
      setPopup(null);
      return;
    }
    const trimmed = numDraft.trim();
    if (trimmed === '') {
      onSetDayValue(popup.dateKey, popupHabit.id, undefined);
    } else {
      const parsed = parseFloat(trimmed);
      if (!Number.isNaN(parsed)) {
        onSetDayValue(
          popup.dateKey,
          popupHabit.id,
          popupHabit.kind === 'sc' ? Math.max(0, Math.round(parsed)) : Math.max(0, parsed)
        );
      }
    }
    setPopup(null);
  };

  return (
    <section aria-label="Loop-style Daily Grid">
      {habits.length === 0 ? (
        <div className="empty-state">
          <p>No habits yet. Create your first habit to start tracking daily progress.</p>
          {onOpenAddHabit && (
            <button type="button" className="btn btn-primary" onClick={onOpenAddHabit}>
              + Add New Habit
            </button>
          )}
        </div>
      ) : (
        <div className="table-scroll loop-grid" onScroll={handleScroll}>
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
            {habits.map((habit, idx) => (
              <tr key={habit.id} className={draggingId === habit.id ? 'dragging-row' : ''}>
                <td
                  title={`Tap for ${habit.name} details · Hold & drag to reorder`}
                  className="clickable-habit"
                  style={{ touchAction: draggingId === habit.id ? 'none' : 'pan-y' }}
                  onPointerDown={(e) => handleHabitPointerDown(e, habit, idx)}
                  onPointerMove={handleHabitPointerMove}
                  onPointerUp={handleHabitPointerUp}
                  onPointerCancel={handleHabitPointerUp}
                  onClick={() => {
                    if (dragActiveRef.current) return;
                    onSelectHabit(habit.id);
                  }}
                >
                  {habit.emoji} {habit.name}
                </td>
                  {days.map((d) => {
                    const val = dayStore[d.key]?.[habit.id];
                    const hasNote = Boolean(dayNotes[d.key]?.[habit.id]);
                    return (
                      <td
                        key={d.key}
                        className="loop-day-cell"
                        onPointerDown={() => handleCellPointerDown(habit, d.key)}
                        onPointerUp={clearPressTimer}
                        onPointerCancel={clearPressTimer}
                        onPointerLeave={clearPressTimer}
                        onClick={() => handleCellClick(habit, d.key)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setPopup({ habitId: habit.id, dateKey: d.key });
                        }}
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
              ))}
          </tbody>
        </table>
      </div>
      )}

      {popup && popupHabit && (
        <div
          className="mini-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPopup(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Mark ${popupHabit.name}`}
        >
          <div className="mini-dialog">
            <textarea
              className="mini-notes"
              placeholder="Notes"
              value={popupNote}
              onChange={(e) => onSetDayNote(popup.dateKey, popupHabit.id, e.target.value)}
              aria-label="Notes"
            />

            {isMeasurablePopup ? (
              <div className="mini-bar">
                {isHHMMUnit(popupHabit.unit) ? (
                  <div className="mini-hhmm">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      className="mini-hhmm-input"
                      value={hhDraft}
                      onChange={(e) => setHhDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveNumericDraft();
                      }}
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
                      value={mmDraft}
                      onChange={(e) => setMmDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveNumericDraft();
                      }}
                      aria-label="Minutes"
                      placeholder="00"
                    />
                  </div>
                ) : (
                  <input
                    type="number"
                    inputMode="decimal"
                    step={popupHabit.kind === 'sc' ? '1' : 'any'}
                    min="0"
                    className="mini-num-input"
                    value={numDraft}
                    onChange={(e) => setNumDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveNumericDraft();
                    }}
                    autoFocus
                    aria-label="Value"
                  />
                )}
                <button type="button" className="mini-bar-btn" onClick={saveNumericDraft}>
                  SAVE
                </button>
                <button
                  type="button"
                  className="mini-bar-btn"
                  onClick={() => setPopup(null)}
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
                    onSetDayValue(popup.dateKey, popupHabit.id, undefined);
                    setPopup(null);
                  }}
                >
                  <X size={17} strokeWidth={2.5} />
                </button>
              </div>
            ) : (
              <div className="mini-bar">
                <button
                  type="button"
                  className="mini-bar-btn"
                  onClick={() => {
                    onSetDayValue(popup.dateKey, popupHabit.id, 1);
                    setPopup(null);
                  }}
                  title="Tick"
                  aria-label="Tick"
                >
                  <Check
                    size={20}
                    strokeWidth={3}
                    style={{ color: popupVal === 1 ? popupHabit.color : 'var(--ink)' }}
                  />
                </button>
                <button
                  type="button"
                  className="mini-bar-btn"
                  onClick={() => {
                    onSetDayValue(popup.dateKey, popupHabit.id, DAY_SKIP);
                    setPopup(null);
                  }}
                  title="Skip"
                  aria-label="Skip"
                >
                  <Minus
                    size={20}
                    strokeWidth={3}
                    style={{ color: popupVal === DAY_SKIP ? popupHabit.color : 'var(--ink)' }}
                  />
                </button>
                <button
                  type="button"
                  className="mini-bar-btn"
                  onClick={() => {
                    onSetDayValue(popup.dateKey, popupHabit.id, undefined);
                    setPopup(null);
                  }}
                  title="Cross"
                  aria-label="Cross"
                >
                  <X size={20} strokeWidth={2.5} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
