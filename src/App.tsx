import { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  Database,
  Monitor,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
import { Habit, getWeeklyStatus } from './data/habits';
import {
  getCurrentWeekIndex,
  getTodayDate,
  getWeekIndexForDate,
  getWeekRangeText,
} from './utils/dates';
import {
  DayNotesStore,
  DayStore,
  fromDateKey,
  loadDayNotes,
  loadDayStore,
  rollupWeekFromDays,
  saveDayNotes,
  saveDayStore,
  toDateKey,
} from './utils/dayStorage';
import {
  HabitStore,
  ThemePreference,
  loadHabitStore,
  loadHabits,
  loadThemePreference,
  saveHabitStore,
  saveHabits,
  saveThemePreference,
} from './utils/storage';
import { DayView } from './components/DayView';
import { WeeksGrid } from './components/WeeksGrid';
import { MonthsTable } from './components/MonthsTable';
import { InsightsView } from './components/InsightsView';
import { DataView } from './components/DataView';
import { AddHabitModal } from './components/AddHabitModal';
import { EditHabitModal } from './components/EditHabitModal';
import { HabitDetailView } from './components/HabitDetailView';

type TabKey = 'day' | 'grid' | 'months' | 'insights' | 'data';

const TABS: Array<{ key: TabKey; label: string; icon: typeof CalendarDays }> = [
  { key: 'day', label: 'Day', icon: CalendarCheck2 },
  { key: 'grid', label: 'Weeks', icon: CalendarDays },
  { key: 'months', label: 'Months', icon: CalendarRange },
  { key: 'insights', label: 'Insights', icon: BarChart3 },
  { key: 'data', label: 'Data', icon: Database },
];

export function App() {
  const [habits, setHabits] = useState<Habit[]>(() => loadHabits());
  const [store, setStore] = useState<HabitStore>(() => loadHabitStore());
  const [dayStore, setDayStore] = useState<DayStore>(() => loadDayStore());
  const [dayNotes, setDayNotes] = useState<DayNotesStore>(() => loadDayNotes());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey(getTodayDate()));
  const [theme, setTheme] = useState<ThemePreference>(() => loadThemePreference());
  const [tab, setTab] = useState<TabKey>('day');
  const [showAllWeeks, setShowAllWeeks] = useState(false);
  const [addHabitOpen, setAddHabitOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
    saveThemePreference(theme);
  }, [theme]);

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  };

  const handleSetDayValue = (dateKey: string, habitId: string, value: number | undefined) => {
    setDayStore((prevDays) => {
      const nextDays: DayStore = { ...prevDays };
      const dayRec = { ...(nextDays[dateKey] || {}) };
      if (value === undefined || Number.isNaN(value)) {
        delete dayRec[habitId];
      } else {
        dayRec[habitId] = value;
      }
      nextDays[dateKey] = dayRec;
      saveDayStore(nextDays);

      const weekIdx = getWeekIndexForDate(fromDateKey(dateKey));
      setStore((prevStore) => {
        const rolled = rollupWeekFromDays(weekIdx, nextDays, prevStore, habits);
        saveHabitStore(rolled);
        return rolled;
      });

      return nextDays;
    });
  };

  const handleSetDayNote = (dateKey: string, habitId: string, note: string) => {
    setDayNotes((prev) => {
      const next: DayNotesStore = { ...prev };
      const rec = { ...(next[dateKey] || {}) };
      if (!note.trim()) {
        delete rec[habitId];
      } else {
        rec[habitId] = note;
      }
      next[dateKey] = rec;
      saveDayNotes(next);
      return next;
    });
  };

  const handleAddHabit = (newHabit: Habit) => {
    setHabits((prev) => {
      const next = [...prev, newHabit];
      saveHabits(next);
      return next;
    });
  };

  const handleUpdateHabit = (updated: Habit) => {
    setHabits((prev) => {
      const next = prev.map((h) => (h.id === updated.id ? updated : h));
      saveHabits(next);
      return next;
    });
  };

  const handleDeleteHabit = (habitId: string) => {
    setHabits((prev) => {
      const next = prev.filter((h) => h.id !== habitId);
      saveHabits(next);
      return next;
    });
  };

  const selectedHabit = selectedHabitId ? habits.find((h) => h.id === selectedHabitId) : undefined;

  const handleReplaceStore = (next: HabitStore) => {
    setStore(next);
    saveHabitStore(next);
  };

  const curWeek = getCurrentWeekIndex();
  const curRecord = store[curWeek] || {};
  const curGoalsMet = habits.filter((h) => getWeeklyStatus(h, curRecord[h.id]) === 'ok').length;
  const curLogged = habits.filter((h) => curRecord[h.id] !== undefined).length;

  let activeWeeksCount = 0;
  for (let w = 0; w <= curWeek; w++) {
    const rec = store[w];
    if (rec && habits.some((h) => rec[h.id] !== undefined)) {
      activeWeeksCount++;
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <h1>2026 Habit Tracker</h1>
          <span className="brand-subtitle">
            Week {curWeek + 1} · {getWeekRangeText(curWeek)}
          </span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setAddHabitOpen(true)}
            title="Add new habit"
            aria-label="Add new habit"
          >
            <Plus size={19} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setSelectedHabitId(null);
              setTab('day');
            }}
          >
            <CalendarCheck2 size={16} /> Log Today
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={cycleTheme}
            title={`Theme: ${theme}`}
            aria-label={`Switch theme (currently ${theme})`}
          >
            {theme === 'light' ? (
              <Sun size={17} />
            ) : theme === 'dark' ? (
              <Moon size={17} />
            ) : (
              <Monitor size={17} />
            )}
          </button>
        </div>
      </header>

      <div className="summary-strip">
        <div className="stat-pill">
          <div className="label">This Week Goals</div>
          <div className="value">
            {curGoalsMet} / {habits.length}
          </div>
        </div>
        <div className="stat-pill">
          <div className="label">Logged This Week</div>
          <div className="value">
            {curLogged} / {habits.length}
          </div>
        </div>
        <div className="stat-pill">
          <div className="label">Weeks Tracked</div>
          <div className="value">
            {activeWeeksCount} / {curWeek + 1}
          </div>
        </div>
      </div>

      <nav className="desktop-tabs" aria-label="Main navigation">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            onClick={() => {
              setSelectedHabitId(null);
              setTab(key);
            }}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>

      <main>
        {selectedHabit ? (
          <HabitDetailView
            habit={selectedHabit}
            habitStore={store}
            dayStore={dayStore}
            onBack={() => setSelectedHabitId(null)}
            onEditHabit={() => setEditingHabit(selectedHabit)}
            onDeleteHabit={handleDeleteHabit}
          />
        ) : (
          <>
            {tab === 'day' && (
              <DayView
                habits={habits}
                selectedDateKey={selectedDateKey}
                onSelectDateKey={setSelectedDateKey}
                dayStore={dayStore}
                dayNotes={dayNotes}
                habitStore={store}
                onSetDayValue={handleSetDayValue}
                onSetDayNote={handleSetDayNote}
                onSelectHabit={(id) => setSelectedHabitId(id)}
              />
            )}
            {tab === 'grid' && (
              <WeeksGrid
                habits={habits}
                store={store}
                showAllWeeks={showAllWeeks}
                onToggleShowAll={() => setShowAllWeeks((v) => !v)}
                onGoToDay={() => setTab('day')}
                onSelectHabit={(id) => setSelectedHabitId(id)}
              />
            )}
            {tab === 'months' && (
              <MonthsTable
                habits={habits}
                store={store}
                onSelectHabit={(id) => setSelectedHabitId(id)}
              />
            )}
            {tab === 'insights' && (
              <InsightsView
                habits={habits}
                store={store}
                onSelectHabit={(id) => setSelectedHabitId(id)}
              />
            )}
            {tab === 'data' && <DataView store={store} onReplaceStore={handleReplaceStore} />}
          </>
        )}
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            onClick={() => {
              setSelectedHabitId(null);
              setTab(key);
              window.scrollTo(0, 0);
            }}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <AddHabitModal
        open={addHabitOpen}
        onClose={() => setAddHabitOpen(false)}
        onAddHabit={handleAddHabit}
      />

      <EditHabitModal
        habit={editingHabit}
        onClose={() => setEditingHabit(null)}
        onSave={handleUpdateHabit}
      />
    </div>
  );
}

export default App;
