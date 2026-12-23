import { DEFAULT_HABITS, Habit } from '../data/habits';

export type WeekRecord = Record<string, number>;
export type HabitStore = Record<number, WeekRecord>;

const STORAGE_KEY = 'h26';
const HABITS_KEY = 'h26_habits';
const THEME_KEY = 'h26_theme';

export type ThemePreference = 'light' | 'dark';

export function loadHabits(prefix = ''): Habit[] {
  try {
    const raw = localStorage.getItem(prefix + HABITS_KEY);
    if (!raw) return DEFAULT_HABITS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_HABITS;
  } catch {
    return DEFAULT_HABITS;
  }
}

export function saveHabits(habits: Habit[], prefix = ''): void {
  try {
    localStorage.setItem(prefix + HABITS_KEY, JSON.stringify(habits));
  } catch {
    // Ignore storage errors
  }
}

export function loadHabitStore(prefix = ''): HabitStore {
  try {
    const raw = localStorage.getItem(prefix + STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveHabitStore(store: HabitStore, prefix = ''): void {
  try {
    localStorage.setItem(prefix + STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadThemePreference(): ThemePreference {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark') return val;
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveThemePreference(theme: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
