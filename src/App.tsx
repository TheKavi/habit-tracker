import { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  Database,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
import { Habit } from './data/habits';
import {
  getTodayDate,
  getWeekIndexForDate,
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
import { DataView } from './components/DataView';
import { AddHabitModal } from './components/AddHabitModal';
import { EditHabitModal } from './components/EditHabitModal';
import { HabitDetailView } from './components/HabitDetailView';

type TabKey = 'day' | 'grid' | 'months' | 'data';

const TABS: Array<{ key: TabKey; label: string; icon: typeof CalendarDays }> = [
  { key: 'day', label: 'Day', icon: CalendarCheck2 },
  { key: 'grid', label: 'Weeks', icon: CalendarDays },
  { key: 'months', label: 'Months', icon: CalendarRange },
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
  const [addHabitOpen, setAddHabitOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveThemePreference(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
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

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <h1>Habit Tracker</h1>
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
            className="btn btn-icon"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark mode' : 'Switch to Light mode'}
            aria-label={theme === 'light' ? 'Switch to Dark mode' : 'Switch to Light mode'}
          >
            {theme === 'light' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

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
            onSetDayValue={handleSetDayValue}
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
