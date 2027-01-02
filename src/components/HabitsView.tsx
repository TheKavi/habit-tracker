import { ReactNode, useRef, useState } from 'react';
import { BarChart3, Flame, GripVertical, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Habit } from '../data/habits';
import {
  Metrics,
  WEEKDAYS,
  addDays,
  getFrequencyLabel,
  getMonday,
} from '../utils/metrics';
import { moveItem, useRowReorder } from '../utils/useRowReorder';
import {
  AddButton,
  BottomSheet,
  ConfirmSheet,
  EmptyHabits,
  HabitIcon,
  PageHeader,
  STATE_LABEL,
  Segmented,
  StateMark,
  habitColor,
} from './ui';

export type HabitsMode = 'list' | 'grid';

interface HabitsViewProps {
  habits: Habit[];
  metrics: Metrics;
  mode: HabitsMode;
  onModeChange: (mode: HabitsMode) => void;
  /** The daily log table, shown in "grid" mode. */
  grid: ReactNode;
  onSelectHabit: (habitId: string) => void;
  onEditHabit: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onReorderHabits: (next: Habit[]) => void;
  onOpenAddHabit: () => void;
}

const MODES = [
  ['list', 'My habits'],
  ['grid', 'Daily log'],
] as const;

export function HabitsView({
  habits,
  metrics,
  mode,
  onModeChange,
  grid,
  onSelectHabit,
  onEditHabit,
  onDeleteHabit,
  onReorderHabits,
  onOpenAddHabit,
}: HabitsViewProps) {
  const [menuHabit, setMenuHabit] = useState<Habit | null>(null);
  const [deleteHabit, setDeleteHabit] = useState<Habit | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const reorder = useRowReorder(listRef, (id, to) => onReorderHabits(moveItem(habits, id, to)));

  const monday = getMonday(metrics.today);
  const weekDates = WEEKDAYS.map((_, i) => addDays(monday, i));

  const moveBy = (id: string, delta: number) => {
    const to = habits.findIndex((h) => h.id === id) + delta;
    if (to < 0 || to >= habits.length) return;
    onReorderHabits(moveItem(habits, id, to));
  };

  return (
    <section aria-label="Habits">
      <PageHeader
        title="Habits"
        eyebrow={`${habits.length} ${habits.length === 1 ? 'habit' : 'habits'}`}
      >
        {habits.length > 0 && <AddButton onClick={onOpenAddHabit} />}
      </PageHeader>

      {habits.length === 0 ? (
        <EmptyHabits text="No habits yet. Create your first one to get going." onAdd={onOpenAddHabit} />
      ) : (
        <>
          <Segmented options={MODES} value={mode} onChange={onModeChange} label="Habits view" />

          {mode === 'grid' ? (
            <>
              <p className="note">Tap a cell to mark it. Hold for notes. Swipe for earlier days.</p>
              {grid}
            </>
          ) : (
            <ul className="habit-list" ref={listRef}>
              {habits.map((habit, index) => {
                const streak = metrics.habitStreak(habit);
                return (
                  <li
                    key={habit.id}
                    data-reorder-id={habit.id}
                    className={`habit-row manage ${
                      reorder.draggingId === habit.id ? 'dragging' : ''
                    }`}
                    style={{ ...habitColor(habit.color), ...reorder.rowStyle(habit.id, index) }}
                  >
                    <button
                      type="button"
                      className="drag-handle"
                      aria-label={`Reorder ${habit.name}. Use arrow keys to move.`}
                      onPointerDown={(e) => {
                        if (e.button === 0) reorder.begin(habit.id, e.pointerId, e.clientY);
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      onKeyDown={(e) => {
                        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                        e.preventDefault();
                        moveBy(habit.id, e.key === 'ArrowUp' ? -1 : 1);
                      }}
                    >
                      <GripVertical size={18} />
                    </button>
                    <button
                      type="button"
                      className="habit-row-main"
                      onClick={() => onSelectHabit(habit.id)}
                      aria-label={`${habit.name} details`}
                    >
                      <HabitIcon habit={habit} />
                      <span className="habit-row-text">
                        <span className="habit-row-name">{habit.name}</span>
                        <span className="habit-row-sub">
                          {streak > 1 && (
                            <span className="streak-chip">
                              <Flame size={13} /> {streak}
                            </span>
                          )}
                          <span className="ellipsis">{getFrequencyLabel(habit)}</span>
                        </span>
                        <span className="week-marks">
                          {weekDates.map((d, i) => {
                            const s = metrics.stateOf(habit, d);
                            return (
                              <StateMark
                                key={i}
                                state={s}
                                title={`${WEEKDAYS[i]}: ${STATE_LABEL[s]}`}
                              />
                            );
                          })}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setMenuHabit(habit)}
                      aria-label={`Options for ${habit.name}`}
                    >
                      <MoreVertical size={20} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <BottomSheet
        open={menuHabit !== null}
        onClose={() => setMenuHabit(null)}
        title={menuHabit ? `${menuHabit.emoji} ${menuHabit.name}` : ''}
      >
        {menuHabit && (
          <div className="menu-list">
            <button
              type="button"
              onClick={() => {
                setMenuHabit(null);
                onEditHabit(menuHabit);
              }}
            >
              <Pencil size={20} /> Edit habit
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuHabit(null);
                onSelectHabit(menuHabit.id);
              }}
            >
              <BarChart3 size={20} /> View details
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                setMenuHabit(null);
                setDeleteHabit(menuHabit);
              }}
            >
              <Trash2 size={20} /> Delete habit
            </button>
          </div>
        )}
      </BottomSheet>

      <ConfirmSheet
        open={deleteHabit !== null}
        title="Delete habit?"
        text={`"${deleteHabit?.name}" will be removed from your habits and statistics.`}
        confirmLabel="Delete"
        onConfirm={() => deleteHabit && onDeleteHabit(deleteHabit.id)}
        onClose={() => setDeleteHabit(null)}
      />
    </section>
  );
}
