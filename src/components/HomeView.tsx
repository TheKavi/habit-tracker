import { useState } from 'react';
import { Check, Flame, Minus, Plus, StickyNote, Trophy, X } from 'lucide-react';
import { Habit, MONTHS } from '../data/habits';
import { DAY_NAMES } from '../utils/dates';
import { DAY_SKIP, DayNotesStore, DayStore, fromDateKey, toDateKey } from '../utils/dayStorage';
import {
  Metrics,
  addDays,
  formatHabitValue,
  getFrequencyLabel,
  getQuickAction,
} from '../utils/metrics';
import { EntrySheet } from './EntrySheet';
import { AddButton, EmptyHabits, HabitIcon, PageHeader, ProgressRing, habitColor } from './ui';

interface HomeViewProps {
  username: string;
  habits: Habit[];
  metrics: Metrics;
  dayStore: DayStore;
  dayNotes: DayNotesStore;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  onSetDayValue: (dateKey: string, habitId: string, value: number | undefined) => void;
  onSetDayNote: (dateKey: string, habitId: string, note: string) => void;
  onSelectHabit: (habitId: string) => void;
  onOpenAddHabit: () => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function getFirstName(username: string): string {
  const base = username.split('@')[0].split(' ')[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function getMessage(done: number, total: number, isToday: boolean): string {
  if (total === 0) return 'Nothing scheduled';
  if (done === total) return isToday ? 'All done. Great work!' : 'Every habit done';
  if (!isToday) return `${total - done} not done`;
  return done === 0 ? 'Tap a circle to check one off' : `${total - done} to go today`;
}

export function HomeView({
  username,
  habits,
  metrics,
  dayStore,
  dayNotes,
  selectedDateKey,
  onSelectDateKey,
  onSetDayValue,
  onSetDayNote,
  onSelectHabit,
  onOpenAddHabit,
}: HomeViewProps) {
  const [entryId, setEntryId] = useState<string | null>(null);
  const { today, todayKey } = metrics;
  const selected = fromDateKey(selectedDateKey);
  const isToday = selectedDateKey === todayKey;
  const totals = metrics.totals([selected]);
  const pct = totals.pct ?? 0;

  // Seven days ending today, or centred on an older day opened from Statistics.
  const centred = addDays(selected, 3);
  const weekAgo = addDays(today, -6);
  const stripEnd = selected < weekAgo && centred < today ? centred : today;
  const strip = Array.from({ length: 7 }, (_, i) => addDays(stripEnd, i - 6));

  const entryHabit = habits.find((h) => h.id === entryId);

  const handleCheck = (habit: Habit) => {
    const action = getQuickAction(habit, dayStore[selectedDateKey]?.[habit.id]);
    if (action.type === 'open') {
      setEntryId(habit.id);
      return;
    }
    if (action.value !== undefined) navigator.vibrate?.(12);
    onSetDayValue(selectedDateKey, habit.id, action.value);
  };

  return (
    <section aria-label="Home">
      <PageHeader
        eyebrow={`${DAY_NAMES[today.getDay()]}, ${today.getDate()} ${MONTHS[today.getMonth()]} ${today.getFullYear()}`}
        title={`${getGreeting()}, ${getFirstName(username)}`}
      />

      {habits.length === 0 ? (
        <EmptyHabits text="Start with one small habit you can do every day." onAdd={onOpenAddHabit} />
      ) : (
        <>
          <div className="card hero">
            <ProgressRing pct={pct} size={116} stroke={11}>
              <b>{pct}%</b>
            </ProgressRing>
            <div className="hero-body">
              <div className="hero-count">
                <b>{totals.done}</b> of {totals.total} habits
              </div>
              <div className="hero-msg">{getMessage(totals.done, totals.total, isToday)}</div>
              <div className="hero-stats">
                <span>
                  <Flame size={16} className="flame" />
                  <b>{metrics.currentStreak}</b> day streak
                </span>
                <span>
                  <Trophy size={16} />
                  Best <b>{metrics.bestStreak}</b>
                </span>
              </div>
            </div>
          </div>

          <div className="day-strip" role="group" aria-label="Choose a day">
            {strip.map((d) => {
              const key = toDateKey(d);
              const t = metrics.totals([d]);
              return (
                <button
                  key={key}
                  type="button"
                  className={`day-pill ${key === selectedDateKey ? 'active' : ''}`}
                  aria-pressed={key === selectedDateKey}
                  aria-label={`${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${t.pct ?? 0}% done`}
                  onClick={() => onSelectDateKey(key)}
                >
                  <span className="day-name">{DAY_NAMES[d.getDay()]}</span>
                  <ProgressRing pct={t.pct ?? 0} size={36} stroke={3}>
                    {d.getDate()}
                  </ProgressRing>
                </button>
              );
            })}
          </div>

          <div className="section-head">
            <h2>
              {isToday
                ? "Today's habits"
                : `${DAY_NAMES[selected.getDay()]}, ${selected.getDate()} ${MONTHS[selected.getMonth()]}`}
            </h2>
            {isToday ? (
              <AddButton onClick={onOpenAddHabit} />
            ) : (
              <button type="button" className="btn" onClick={() => onSelectDateKey(todayKey)}>
                Back to today
              </button>
            )}
          </div>

          <ul className="habit-list">
            {habits.map((habit) => {
              const val = dayStore[selectedDateKey]?.[habit.id];
              const state = metrics.stateOf(habit, selected);
              const streak = metrics.habitStreak(habit);
              const hasNote = Boolean(dayNotes[selectedDateKey]?.[habit.id]);
              const isNumber = habit.kind !== 'standard';
              const logged = isNumber && val !== undefined && val !== DAY_SKIP;
              const status =
                state === 'skip'
                  ? 'Skipped'
                  : logged
                  ? `${formatHabitValue(habit, val)} logged`
                  : state === 'rest'
                  ? 'Day off · weekly goal on track'
                  : state === 'missed'
                  ? 'Missed'
                  : getFrequencyLabel(habit);
              return (
                <li key={habit.id} className={`habit-row ${state}`} style={habitColor(habit.color)}>
                  <button
                    type="button"
                    className="habit-row-main"
                    onClick={() => setEntryId(habit.id)}
                    aria-label={`${habit.name}, ${status}. Open options`}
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
                        {hasNote && <StickyNote size={13} aria-label="Has a note" />}
                        <span className="ellipsis">{status}</span>
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`check-btn ${state}`}
                    onClick={() => handleCheck(habit)}
                    aria-pressed={state === 'done'}
                    aria-label={`Mark ${habit.name} done`}
                  >
                    <span>
                      {state === 'done' ? (
                        <Check size={20} strokeWidth={3.25} />
                      ) : state === 'skip' ? (
                        <Minus size={18} strokeWidth={3} />
                      ) : state === 'missed' && logged ? (
                        <X size={18} strokeWidth={3} />
                      ) : getQuickAction(habit, val).type === 'open' ? (
                        <Plus size={18} strokeWidth={2.5} />
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {entryHabit && (
        <EntrySheet
          key={`${entryHabit.id}-${selectedDateKey}`}
          habit={entryHabit}
          dateKey={selectedDateKey}
          value={dayStore[selectedDateKey]?.[entryHabit.id]}
          note={dayNotes[selectedDateKey]?.[entryHabit.id] || ''}
          onSetValue={(v) => onSetDayValue(selectedDateKey, entryHabit.id, v)}
          onSetNote={(n) => onSetDayNote(selectedDateKey, entryHabit.id, n)}
          onClose={() => setEntryId(null)}
          onViewDetails={() => onSelectHabit(entryHabit.id)}
        />
      )}
    </section>
  );
}
