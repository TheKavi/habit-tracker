import { useEffect, useRef, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  Settings,
} from 'lucide-react';
import { DEFAULT_HABITS, Habit } from './data/habits';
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
import {
  extractDisplayUsername,
  fetchCloudHabits,
  supabase,
  supabaseLogout,
  upsertCloudHabits,
} from './utils/supabase';
import { DayView } from './components/DayView';
import { WeeksGrid } from './components/WeeksGrid';
import { MonthsTable } from './components/MonthsTable';
import { DataView } from './components/DataView';
import { AddHabitModal } from './components/AddHabitModal';
import { EditHabitModal } from './components/EditHabitModal';
import { HabitDetailView } from './components/HabitDetailView';
import { AuthScreen } from './components/AuthScreen';

type TabKey = 'day' | 'grid' | 'months' | 'data';

const TABS: Array<{ key: TabKey; label: string; icon: typeof CalendarDays }> = [
  { key: 'day', label: 'Day', icon: CalendarCheck2 },
  { key: 'grid', label: 'Weeks', icon: CalendarDays },
  { key: 'months', label: 'Months', icon: CalendarRange },
  { key: 'data', label: 'Settings', icon: Settings },
];

interface AuthUser {
  userId: string;
  username: string;
}

export function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const userPrefix = currentUser ? `sb_${currentUser.userId}_` : '';

  const [habits, setHabits] = useState<Habit[]>(DEFAULT_HABITS);
  const [store, setStore] = useState<HabitStore>({});
  const [dayStore, setDayStore] = useState<DayStore>({});
  const [dayNotes, setDayNotes] = useState<DayNotesStore>({});
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey(getTodayDate()));
  const [theme, setTheme] = useState<ThemePreference>(() => loadThemePreference());
  const [tab, setTab] = useState<TabKey>('day');
  const [addHabitOpen, setAddHabitOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [syncStatus, setSyncStatus] = useState<string>('Connected');

  const cloudReadyRef = useRef(false);
  const historyPushedRef = useRef(false);
  const habitsRef = useRef(habits);
  const storeRef = useRef(store);
  const dayStoreRef = useRef(dayStore);
  const dayNotesRef = useRef(dayNotes);
  habitsRef.current = habits;
  storeRef.current = store;
  dayStoreRef.current = dayStore;
  dayNotesRef.current = dayNotes;

  // Handle Android / browser Back button for Detail view and modals
  useEffect(() => {
    const hasOverlay = Boolean(selectedHabitId || addHabitOpen || editingHabit);
    if (hasOverlay && !historyPushedRef.current) {
      window.history.pushState({ habitLoopOverlay: true }, '');
      historyPushedRef.current = true;
    } else if (!hasOverlay && historyPushedRef.current) {
      historyPushedRef.current = false;
      if (window.history.state?.habitLoopOverlay) {
        window.history.back();
      }
    }
  }, [selectedHabitId, addHabitOpen, editingHabit]);

  useEffect(() => {
    const onPopState = () => {
      historyPushedRef.current = false;
      if (editingHabit) {
        setEditingHabit(null);
      } else if (addHabitOpen) {
        setAddHabitOpen(false);
      } else if (selectedHabitId) {
        setSelectedHabitId(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [editingHabit, addHabitOpen, selectedHabitId]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveThemePreference(theme);
  }, [theme]);

  // Listen to Supabase Auth session
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session?.user) {
        setCurrentUser({
          userId: data.session.user.id,
          username: extractDisplayUsername(data.session.user),
        });
      }
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        const uid = session.user.id;
        const uname = extractDisplayUsername(session.user);
        setCurrentUser((prev) =>
          prev && prev.userId === uid ? prev : { userId: uid, username: uname }
        );
      } else {
        setCurrentUser(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load local cache + sync from Supabase when user signs in
  useEffect(() => {
    if (!currentUser) {
      cloudReadyRef.current = false;
      return;
    }

    const prefix = `sb_${currentUser.userId}_`;
    const localHabits = loadHabits(prefix);
    const localStore = loadHabitStore(prefix);
    const localDays = loadDayStore(prefix);
    const localNotes = loadDayNotes(prefix);

    setHabits(localHabits);
    setStore(localStore);
    setDayStore(localDays);
    setDayNotes(localNotes);
    setSelectedHabitId(null);
    setTab('day');

    let active = true;
    const pullFromCloud = () => {
      fetchCloudHabits(currentUser.userId).then(({ data: cloud, error }) => {
        if (!active) return;
        if (error) {
          setSyncStatus(`Sync error: ${error}`);
          return;
        }
        if (cloud) {
          const nextHabits = cloud.habits.length > 0 ? cloud.habits : DEFAULT_HABITS;
          setHabits(nextHabits);
          setStore(cloud.week_store);
          setDayStore(cloud.day_store);
          setDayNotes(cloud.day_notes);
          saveHabits(nextHabits, prefix);
          saveHabitStore(cloud.week_store, prefix);
          saveDayStore(cloud.day_store, prefix);
          saveDayNotes(cloud.day_notes, prefix);
          setSyncStatus(`Synced at ${new Date().toLocaleTimeString()}`);
        } else if (!cloudReadyRef.current) {
          const legacyHabits = loadHabits('');
          const legacyStore = loadHabitStore('');
          const legacyDays = loadDayStore('');
          const legacyNotes = loadDayNotes('');
          const hasLegacy =
            Object.keys(legacyDays).length > 0 || Object.keys(legacyStore).length > 0;

          const seedHabits = hasLegacy ? legacyHabits : localHabits;
          const seedStore = hasLegacy ? legacyStore : localStore;
          const seedDays = hasLegacy ? legacyDays : localDays;
          const seedNotes = hasLegacy ? legacyNotes : localNotes;

          setHabits(seedHabits);
          setStore(seedStore);
          setDayStore(seedDays);
          setDayNotes(seedNotes);
          upsertCloudHabits(currentUser.userId, currentUser.username, {
            habits: seedHabits,
            week_store: seedStore,
            day_store: seedDays,
            day_notes: seedNotes,
          }).then((err) => {
            if (err) setSyncStatus(`Sync error: ${err}`);
            else setSyncStatus(`Synced at ${new Date().toLocaleTimeString()}`);
          });
        }
        cloudReadyRef.current = true;
      });
    };

    pullFromCloud();

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        pullFromCloud();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      active = false;
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [currentUser]);

  const syncToCloud = (
    nextHabits: Habit[],
    nextStore: HabitStore,
    nextDays: DayStore,
    nextNotes: DayNotesStore
  ) => {
    if (!currentUser || !cloudReadyRef.current) return;
    upsertCloudHabits(currentUser.userId, currentUser.username, {
      habits: nextHabits,
      week_store: nextStore,
      day_store: nextDays,
      day_notes: nextNotes,
    })
      .then((err) => {
        if (err) setSyncStatus(`Sync error: ${err}`);
        else setSyncStatus(`Synced at ${new Date().toLocaleTimeString()}`);
      })
      .catch(() => setSyncStatus('Offline (saved locally)'));
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSetDayValue = (dateKey: string, habitId: string, value: number | undefined) => {
    const prevDays = dayStoreRef.current;
    const nextDays: DayStore = { ...prevDays };
    const dayRec = { ...(nextDays[dateKey] || {}) };
    if (value === undefined || Number.isNaN(value)) {
      delete dayRec[habitId];
    } else {
      dayRec[habitId] = value;
    }
    nextDays[dateKey] = dayRec;
    dayStoreRef.current = nextDays;
    setDayStore(nextDays);
    saveDayStore(nextDays, userPrefix);

    const weekIdx = getWeekIndexForDate(fromDateKey(dateKey));
    const rolled = rollupWeekFromDays(weekIdx, nextDays, storeRef.current, habitsRef.current);
    storeRef.current = rolled;
    setStore(rolled);
    saveHabitStore(rolled, userPrefix);
    syncToCloud(habitsRef.current, rolled, nextDays, dayNotesRef.current);
  };

  const handleSetDayNote = (dateKey: string, habitId: string, note: string) => {
    const next: DayNotesStore = { ...dayNotesRef.current };
    const rec = { ...(next[dateKey] || {}) };
    if (!note.trim()) {
      delete rec[habitId];
    } else {
      rec[habitId] = note;
    }
    next[dateKey] = rec;
    dayNotesRef.current = next;
    setDayNotes(next);
    saveDayNotes(next, userPrefix);
    syncToCloud(habitsRef.current, storeRef.current, dayStoreRef.current, next);
  };

  const handleAddHabit = (newHabit: Habit) => {
    const next = [...habitsRef.current, newHabit];
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    syncToCloud(next, storeRef.current, dayStoreRef.current, dayNotesRef.current);
  };

  const handleUpdateHabit = (updated: Habit) => {
    const next = habitsRef.current.map((h) => (h.id === updated.id ? updated : h));
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    syncToCloud(next, storeRef.current, dayStoreRef.current, dayNotesRef.current);
  };

  const handleDeleteHabit = (habitId: string) => {
    const next = habitsRef.current.filter((h) => h.id !== habitId);
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    if (selectedHabitId === habitId) setSelectedHabitId(null);
    syncToCloud(next, storeRef.current, dayStoreRef.current, dayNotesRef.current);
  };

  const handleReorderHabits = (next: Habit[]) => {
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    syncToCloud(next, storeRef.current, dayStoreRef.current, dayNotesRef.current);
  };

  const selectedHabit = selectedHabitId ? habits.find((h) => h.id === selectedHabitId) : undefined;

  if (authLoading) {
    return (
      <div className="auth-shell">
        <div style={{ color: 'var(--dim)', fontWeight: 600 }}>Loading...</div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen onAuth={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="app-shell">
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
            dayNotes={dayNotes}
            onBack={() => setSelectedHabitId(null)}
            onEditHabit={() => setEditingHabit(selectedHabit)}
            onSetDayValue={handleSetDayValue}
            onSetDayNote={handleSetDayNote}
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
                onReorderHabits={handleReorderHabits}
                onOpenAddHabit={() => setAddHabitOpen(true)}
              />
            )}
            {tab === 'grid' && (
              <WeeksGrid
                habits={habits}
                store={store}
                dayStore={dayStore}
                onGoToDay={() => setTab('day')}
                onSelectHabit={(id) => setSelectedHabitId(id)}
                onOpenAddHabit={() => setAddHabitOpen(true)}
              />
            )}
            {tab === 'months' && (
              <MonthsTable
                habits={habits}
                store={store}
                dayStore={dayStore}
                onSelectHabit={(id) => setSelectedHabitId(id)}
                onOpenAddHabit={() => setAddHabitOpen(true)}
              />
            )}
            {tab === 'data' && (
              <DataView
                username={currentUser.username}
                syncStatus={syncStatus}
                theme={theme}
                onToggleTheme={toggleTheme}
                onOpenAddHabit={() => setAddHabitOpen(true)}
                onLogout={() => {
                  supabaseLogout().catch(() => {});
                  setCurrentUser(null);
                }}
              />
            )}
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
