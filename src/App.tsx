import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChartNoAxesColumn,
  House,
  ListChecks,
  UserRound,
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
  PendingChanges,
  PendingEdit,
  addPending,
  confirmPending,
  hasPending,
  loadPending,
  mergePending,
  savePending,
} from './utils/pendingSync';
import {
  CloudHabitData,
  extractDisplayUsername,
  fetchCloudHabits,
  supabase,
  supabaseLogout,
  upsertCloudHabits,
} from './utils/supabase';
import {
  MsTodoTask,
  disconnectMsTodo,
  fetchMsTodoTasks,
  getValidMsToken,
  handleMsAuthCallback,
  isMsTaskCompletedToday,
  loadMsToken,
  startMsLogin,
} from './utils/microsoftTodo';
import { DayView } from './components/DayView';
import { WeeksGrid } from './components/WeeksGrid';
import { MonthsTable } from './components/MonthsTable';
import { DataView } from './components/DataView';
import { AddHabitModal } from './components/AddHabitModal';
import { EditHabitModal } from './components/EditHabitModal';
import { HabitDetailView } from './components/HabitDetailView';
import { AuthScreen } from './components/AuthScreen';
import { HomeView } from './components/HomeView';
import { HabitsMode, HabitsView } from './components/HabitsView';
import { StatsMode, StatsView } from './components/StatsView';
import { buildMetrics } from './utils/metrics';
import { useBackClose } from './utils/useBackClose';

type TabKey = 'home' | 'habits' | 'stats' | 'profile';

const TABS: Array<{ key: TabKey; label: string; icon: typeof House }> = [
  { key: 'home', label: 'Home', icon: House },
  { key: 'habits', label: 'Habits', icon: ListChecks },
  { key: 'stats', label: 'Statistics', icon: ChartNoAxesColumn },
  { key: 'profile', label: 'Profile', icon: UserRound },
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
  const [todayKey, setTodayKey] = useState<string>(() => toDateKey(getTodayDate()));
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [theme, setTheme] = useState<ThemePreference>(() => loadThemePreference());
  const [tab, setTab] = useState<TabKey>('home');
  const [habitsMode, setHabitsMode] = useState<HabitsMode>('list');
  const [statsMode, setStatsMode] = useState<StatsMode>('week');
  const [addHabitOpen, setAddHabitOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [syncStatus, setSyncStatus] = useState<string>('Connected');
  const [msConnected, setMsConnected] = useState<boolean>(() => Boolean(loadMsToken()));
  const [msAccountName, setMsAccountName] = useState<string>(() => loadMsToken()?.accountName || '');
  const [msSyncStatus, setMsSyncStatus] = useState<string>('');
  const [msTasks, setMsTasks] = useState<MsTodoTask[]>([]);

  const pendingRef = useRef<PendingChanges>(loadPending(''));
  const syncRef = useRef<(pull: boolean) => void>(() => {});
  const listScrollRef = useRef(0);
  const habitsRef = useRef(habits);
  const storeRef = useRef(store);
  const dayStoreRef = useRef(dayStore);
  const dayNotesRef = useRef(dayNotes);
  habitsRef.current = habits;
  storeRef.current = store;
  dayStoreRef.current = dayStore;
  dayNotesRef.current = dayNotes;

  const metrics = useMemo(
    () => buildMetrics(habits, dayStore, todayKey),
    [habits, dayStore, todayKey]
  );

  // Back button: detail page first, then back to Home. Sheets register themselves on top.
  useBackClose(Boolean(currentUser) && tab !== 'home', () => setTab('home'));
  useBackClose(selectedHabitId !== null, () => setSelectedHabitId(null));

  // Open details at the top, and return to where the list was.
  useLayoutEffect(() => {
    window.scrollTo(0, selectedHabitId ? 0 : listScrollRef.current);
  }, [selectedHabitId]);

  // The app can stay open past midnight, so move on to the new day.
  useEffect(() => {
    const checkDay = () => {
      const key = toDateKey(getTodayDate());
      if (key === todayKey) return;
      setTodayKey(key);
      setSelectedDateKey((prev) => (prev === todayKey ? key : prev));
    };
    const timer = window.setInterval(checkDay, 60000);
    document.addEventListener('visibilitychange', checkDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDay);
    };
  }, [todayKey]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#000000' : '#f4f6f6');
    saveThemePreference(theme);
  }, [theme]);

  // Listen to Supabase Auth session & Microsoft OAuth callback
  useEffect(() => {
    let mounted = true;

    handleMsAuthCallback().then((res) => {
      if (!mounted) return;
      if (res.connected) {
        const tok = loadMsToken();
        setMsConnected(true);
        setMsAccountName(tok?.accountName || '');
        setMsSyncStatus('Connected');
        setTab('profile');
      } else if (res.error) {
        setMsSyncStatus(`Error: ${res.error}`);
      }
    });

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
    if (!currentUser) return;

    const { userId, username } = currentUser;
    const prefix = `sb_${userId}_`;

    const adopt = (next: CloudHabitData) => {
      habitsRef.current = next.habits;
      storeRef.current = next.week_store;
      dayStoreRef.current = next.day_store;
      dayNotesRef.current = next.day_notes;
      setHabits(next.habits);
      setStore(next.week_store);
      setDayStore(next.day_store);
      setDayNotes(next.day_notes);
    };
    const current = (): CloudHabitData => ({
      habits: habitsRef.current,
      week_store: storeRef.current,
      day_store: dayStoreRef.current,
      day_notes: dayNotesRef.current,
    });

    adopt({
      habits: loadHabits(prefix),
      week_store: loadHabitStore(prefix),
      day_store: loadDayStore(prefix),
      day_notes: loadDayNotes(prefix),
    });
    pendingRef.current = loadPending(prefix);
    setSelectedHabitId(null);
    setTab('home');

    let active = true;
    let busy = false;
    let again = false;
    let pullAgain = false;
    // False until we have seen the cloud copy, and after any failure: another device may
    // have changed it meanwhile, so the next upload has to merge first.
    let upToDate = false;

    // One request at a time, so uploads cannot overtake each other and a slow download
    // cannot undo a newer edit.
    const sync = async (pull: boolean): Promise<void> => {
      again = true;
      pullAgain = pullAgain || pull;
      if (busy) return;
      busy = true;
      try {
        while (again) {
          const needPull = pullAgain || !upToDate;
          again = false;
          pullAgain = false;
          let isNewAccount = false;

          if (needPull) {
            const { data: cloud, error } = await fetchCloudHabits(userId);
            if (!active) return;
            if (error) throw new Error(error);
            if (cloud) {
              const merged = mergePending(cloud, current(), pendingRef.current);
              adopt(merged);
              saveHabits(merged.habits, prefix);
              saveHabitStore(merged.week_store, prefix);
              saveDayStore(merged.day_store, prefix);
              saveDayNotes(merged.day_notes, prefix);
            }
            isNewAccount = !cloud;
          }

          if (isNewAccount || hasPending(pendingRef.current)) {
            const uploadedRev = pendingRef.current.rev;
            const error = await upsertCloudHabits(userId, username, current());
            if (!active) return;
            if (error) throw new Error(error);
            pendingRef.current = confirmPending(pendingRef.current, uploadedRev);
            savePending(pendingRef.current, prefix);
          }
          upToDate = true;
        }
        setSyncStatus(`Synced at ${new Date().toLocaleTimeString()}`);
      } catch (err) {
        if (!active) return;
        upToDate = false;
        const message = err instanceof Error ? err.message : String(err);
        setSyncStatus(
          !navigator.onLine || /fetch|network/i.test(message)
            ? 'Offline (saved locally)'
            : `Sync error: ${message}`
        );
      } finally {
        busy = false;
      }
      // The connection came back, or the app was reopened, while that attempt was failing.
      if (pullAgain) void sync(true);
    };
    syncRef.current = (pull) => void sync(pull);

    void sync(true);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') void sync(true);
    };
    const onOnline = () => void sync(true);
    window.addEventListener('focus', onFocusOrVisible);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      active = false;
      syncRef.current = () => {};
      window.removeEventListener('focus', onFocusOrVisible);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [currentUser]);

  /** Call after an edit is saved locally: remembers it until the cloud confirms it. */
  const queueSync = (edit: PendingEdit) => {
    pendingRef.current = addPending(pendingRef.current, edit);
    savePending(pendingRef.current, userPrefix);
    syncRef.current(false);
  };

  const openHabit = (id: string) => {
    listScrollRef.current = window.scrollY;
    setSelectedHabitId(id);
  };

  const goToTab = (key: TabKey) => {
    listScrollRef.current = 0;
    setSelectedHabitId(null);
    setTab(key);
    window.scrollTo(0, 0);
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
    queueSync({ kind: 'days', dateKey, habitId });
  };

  const syncMicrosoftTodo = async () => {
    try {
      const token = await getValidMsToken();
      if (!token) return;
      setMsSyncStatus('Syncing...');
      const tasks = await fetchMsTodoTasks(token);
      setMsTasks(tasks);

      const curTodayKey = toDateKey(getTodayDate());
      let syncedCount = 0;

      for (const habit of habitsRef.current) {
        const link = habit.todoTitle?.trim().toLowerCase();
        if (!link) continue;
        const matched = tasks.find((t) => {
          const tLower = t.title.trim().toLowerCase();
          return (
            (tLower === link || tLower.includes(link) || link.includes(tLower)) &&
            isMsTaskCompletedToday(t, curTodayKey)
          );
        });
        if (matched && dayStoreRef.current[curTodayKey]?.[habit.id] === undefined) {
          handleSetDayValue(curTodayKey, habit.id, 1);
          syncedCount++;
        }
      }

      setMsSyncStatus(
        syncedCount > 0
          ? `Synced ${syncedCount} habit${syncedCount > 1 ? 's' : ''} from To Do`
          : `Synced (${tasks.length} tasks)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setMsSyncStatus(`Error: ${msg}`);
    }
  };

  useEffect(() => {
    if (!currentUser || !msConnected) return;
    syncMicrosoftTodo();
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        syncMicrosoftTodo();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, msConnected]);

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
    queueSync({ kind: 'notes', dateKey, habitId });
  };

  const handleAddHabit = (newHabit: Habit) => {
    const next = [...habitsRef.current, newHabit];
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    queueSync({ kind: 'habits', habitId: newHabit.id });
  };

  const handleUpdateHabit = (updated: Habit) => {
    const next = habitsRef.current.map((h) => (h.id === updated.id ? updated : h));
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    queueSync({ kind: 'habits', habitId: updated.id });
  };

  const handleDeleteHabit = (habitId: string) => {
    const next = habitsRef.current.filter((h) => h.id !== habitId);
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    if (selectedHabitId === habitId) setSelectedHabitId(null);
    queueSync({ kind: 'habits', habitId });
  };

  const handleReorderHabits = (next: Habit[]) => {
    habitsRef.current = next;
    setHabits(next);
    saveHabits(next, userPrefix);
    queueSync({ kind: 'order' });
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

  const openAddHabit = () => setAddHabitOpen(true);
  const openDailyLog = () => {
    setHabitsMode('grid');
    goToTab('habits');
  };

  return (
    <div className="app-shell">
      <main key={selectedHabit ? selectedHabit.id : tab} className="page">
        {selectedHabit ? (
          <HabitDetailView
            habit={selectedHabit}
            metrics={metrics}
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
            {tab === 'home' && (
              <HomeView
                username={currentUser.username}
                habits={habits}
                metrics={metrics}
                dayStore={dayStore}
                dayNotes={dayNotes}
                selectedDateKey={selectedDateKey}
                onSelectDateKey={setSelectedDateKey}
                onSetDayValue={handleSetDayValue}
                onSetDayNote={handleSetDayNote}
                onSelectHabit={openHabit}
                onOpenAddHabit={openAddHabit}
              />
            )}
            {tab === 'habits' && (
              <HabitsView
                habits={habits}
                metrics={metrics}
                mode={habitsMode}
                onModeChange={setHabitsMode}
                grid={
                  <DayView
                    habits={habits}
                    dayStore={dayStore}
                    dayNotes={dayNotes}
                    onSetDayValue={handleSetDayValue}
                    onSetDayNote={handleSetDayNote}
                    onSelectHabit={openHabit}
                    onReorderHabits={handleReorderHabits}
                  />
                }
                onSelectHabit={openHabit}
                onEditHabit={setEditingHabit}
                onDeleteHabit={handleDeleteHabit}
                onReorderHabits={handleReorderHabits}
                onOpenAddHabit={openAddHabit}
              />
            )}
            {tab === 'stats' && (
              <StatsView
                habits={habits}
                metrics={metrics}
                mode={statsMode}
                onModeChange={setStatsMode}
                weeksTable={
                  <WeeksGrid
                    habits={habits}
                    store={store}
                    dayStore={dayStore}
                    onGoToDay={openDailyLog}
                    onSelectHabit={openHabit}
                  />
                }
                monthsTable={
                  <MonthsTable
                    habits={habits}
                    store={store}
                    dayStore={dayStore}
                    onSelectHabit={openHabit}
                  />
                }
                onSelectHabit={openHabit}
                onOpenDay={(key) => {
                  setSelectedDateKey(key);
                  goToTab('home');
                }}
                onOpenAddHabit={openAddHabit}
              />
            )}
            {tab === 'profile' && (
              <DataView
                username={currentUser.username}
                syncStatus={syncStatus}
                theme={theme}
                habits={habits}
                habitCount={habits.length}
                bestStreak={metrics.bestStreak}
                totalDone={metrics.totalDone}
                msConnected={msConnected}
                msAccountName={msAccountName}
                msSyncStatus={msSyncStatus}
                msTasks={msTasks}
                onConnectMsTodo={async (clientId) => {
                  try {
                    await startMsLogin(clientId);
                  } catch (err) {
                    setMsSyncStatus(err instanceof Error ? err.message : 'Login failed');
                  }
                }}
                onSyncMsTodo={syncMicrosoftTodo}
                onDisconnectMsTodo={() => {
                  disconnectMsTodo();
                  setMsConnected(false);
                  setMsAccountName('');
                  setMsTasks([]);
                  setMsSyncStatus('Disconnected');
                }}
                onLinkHabitTodo={(habitId, todoTitle) => {
                  const target = habitsRef.current.find((h) => h.id === habitId);
                  if (!target) return;
                  handleUpdateHabit({
                    ...target,
                    todoTitle: todoTitle.trim() || undefined,
                  });
                }}
                onSetTheme={setTheme}
                onOpenAddHabit={openAddHabit}
                onLogout={() => {
                  supabaseLogout().catch(() => {});
                  setCurrentUser(null);
                }}
              />
            )}
          </>
        )}
      </main>

      <nav className="app-nav" aria-label="Main navigation">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => goToTab(key)}
          >
            <span className="nav-icon">
              <Icon size={22} />
            </span>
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
