import { useState } from 'react';
import { Cloud, CloudOff, LogOut, Moon, Plus, Sun } from 'lucide-react';
import { ThemePreference } from '../utils/storage';
import { ConfirmSheet, PageHeader } from './ui';

interface DataViewProps {
  username: string;
  syncStatus: string;
  theme: ThemePreference;
  habitCount: number;
  bestStreak: number;
  totalDone: number;
  onSetTheme: (theme: ThemePreference) => void;
  onOpenAddHabit: () => void;
  onLogout: () => void;
}

const THEMES = [
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
] as const;

export function DataView({
  username,
  syncStatus,
  theme,
  habitCount,
  bestStreak,
  totalDone,
  onSetTheme,
  onOpenAddHabit,
  onLogout,
}: DataViewProps) {
  const [confirmLogout, setConfirmLogout] = useState(false);
  const hasSyncProblem = /error|offline/i.test(syncStatus);

  return (
    <section aria-label="Profile and settings">
      <PageHeader title="Profile" />
      <div className="stack">
        <div className="card profile-card">
          <span className="avatar" aria-hidden="true">
            {username.charAt(0).toUpperCase()}
          </span>
          <div className="profile-text">
            <b className="ellipsis">{username}</b>
            <span className={hasSyncProblem ? 'sync-bad' : ''}>
              {hasSyncProblem ? <CloudOff size={15} /> : <Cloud size={15} />}
              {syncStatus}
            </span>
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <b>{habitCount}</b>
            <span>Habits</span>
          </div>
          <div className="stat-tile">
            <b>{bestStreak}d</b>
            <span>Best streak</span>
          </div>
          <div className="stat-tile">
            <b>{totalDone}</b>
            <span>Check-ins</span>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Appearance</h2>
          <div className="segmented" role="group" aria-label="Theme">
            {THEMES.map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                className={theme === key ? 'active' : ''}
                aria-pressed={theme === key}
                onClick={() => onSetTheme(key)}
              >
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="card menu-list">
          <button type="button" onClick={onOpenAddHabit}>
            <Plus size={20} /> Add a new habit
          </button>
          <button type="button" className="danger" onClick={() => setConfirmLogout(true)}>
            <LogOut size={20} /> Log out
          </button>
        </div>
      </div>

      <ConfirmSheet
        open={confirmLogout}
        title="Log out?"
        text="Log in again with the same username to get your synced habits back."
        confirmLabel="Log out"
        onConfirm={onLogout}
        onClose={() => setConfirmLogout(false)}
      />
    </section>
  );
}
