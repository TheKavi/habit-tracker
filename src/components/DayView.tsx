import { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  Habit,
  MONTHS,
  formatHHMM,
  formatNumber,
  isHHMMUnit,
  isNumericHabit,
} from '../data/habits';
import { DAY_NAMES, getTodayDate } from '../utils/dates';
import { DAY_SKIP, DayNotesStore, DayStore, toDateKey } from '../utils/dayStorage';
import { isDayDone } from '../utils/metrics';
import { EntrySheet } from './EntrySheet';
import { habitColor } from './ui';

interface DayViewProps {
  habits: Habit[];
  dayStore: DayStore;
  dayNotes: DayNotesStore;
  onSetDayValue: (dateKey: string, habitId: string, value: number | undefined) => void;
  onSetDayNote: (dateKey: string, habitId: string, note: string) => void;
  onSelectHabit: (habitId: string) => void;
  onReorderHabits: (nextHabits: Habit[]) => void;
}

export function DayView({
  habits,
  dayStore,
  dayNotes,
  onSetDayValue,
  onSetDayNote,
  onSelectHabit,
  onReorderHabits,
}: DayViewProps) {
  const [dayCount, setDayCount] = useState(60);
  const [popup, setPopup] = useState<{ habitId: string; dateKey: string } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const pressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const dragTimerRef = useRef<number | null>(null);
  const dragActiveRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragIndexRef = useRef(-1);
  const habitsRef = useRef(habits);
  habitsRef.current = habits;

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
        <span className="loop-skip" style={{ color: 'var(--hc)', opacity: 1 }} title="Skipped">
          –
        </span>
      );
    }

    if (isNumericHabit(habit) || habit.kind === 'sc') {
      if (val === undefined) {
        return <X size={15} strokeWidth={2.5} className="loop-cross" />;
      }
      const onTrack = isDayDone(habit, val);
      return (
        <span className="loop-num" style={{ color: onTrack ? 'var(--hc)' : 'var(--dim)' }}>
          <b>{isHHMMUnit(habit.unit) ? formatHHMM(val) : formatNumber(val)}</b>
          <small>{habit.unit || (habit.kind === 'sc' ? 'Time' : 'hrs')}</small>
        </span>
      );
    }

    if (val === 1) {
      return <Check size={25} strokeWidth={3.25} style={{ color: 'var(--hc)' }} />;
    }
    return <X size={16} strokeWidth={2.5} className="loop-cross" />;
  };

  const popupHabit = popup ? habits.find((h) => h.id === popup.habitId) : undefined;
  return (
    <section aria-label="Loop-style Daily Grid">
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
              <tr
                key={habit.id}
                className={draggingId === habit.id ? 'dragging-row' : ''}
                style={habitColor(habit.color)}
              >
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

      {popup && popupHabit && (
        <EntrySheet
          key={`${popup.habitId}-${popup.dateKey}`}
          habit={popupHabit}
          dateKey={popup.dateKey}
          value={dayStore[popup.dateKey]?.[popup.habitId]}
          note={dayNotes[popup.dateKey]?.[popup.habitId] || ''}
          onSetValue={(v) => onSetDayValue(popup.dateKey, popupHabit.id, v)}
          onSetNote={(n) => onSetDayNote(popup.dateKey, popupHabit.id, n)}
          onClose={() => setPopup(null)}
        />
      )}
    </section>
  );
}
