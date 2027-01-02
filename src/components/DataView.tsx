import { useState } from 'react';
import {
  CheckSquare,
  Cloud,
  CloudOff,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Unlink,
} from 'lucide-react';
import { Habit } from '../data/habits';
import { MsTodoTask, getMsClientId, saveMsClientId } from '../utils/microsoftTodo';
import { ThemePreference } from '../utils/storage';
import { ConfirmSheet, PageHeader } from './ui';

interface DataViewProps {
  username: string;
  syncStatus: string;
  theme: ThemePreference;
  habits: Habit[];
  habitCount: number;
  bestStreak: number;
  totalDone: number;
  msConnected: boolean;
  msAccountName: string;
  msSyncStatus: string;
  msTasks: MsTodoTask[];
  onConnectMsTodo: (clientId: string) => void;
  onSyncMsTodo: () => void;
  onDisconnectMsTodo: () => void;
  onLinkHabitTodo: (habitId: string, todoTitle: string) => void;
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
  habits,
  habitCount,
  bestStreak,
  totalDone,
  msConnected,
  msAccountName,
  msSyncStatus,
  msTasks,
  onConnectMsTodo,
  onSyncMsTodo,
  onDisconnectMsTodo,
  onLinkHabitTodo,
  onSetTheme,
  onOpenAddHabit,
  onLogout,
}: DataViewProps) {
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [msClientId, setMsClientId] = useState<string>(() => getMsClientId());
  const [showMsGuide, setShowMsGuide] = useState(false);
  const hasSyncProblem = /error|offline/i.test(syncStatus);
  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const uniqueTaskTitles = Array.from(new Set(msTasks.map((t) => t.title)));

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

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h2 className="card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckSquare size={18} style={{ color: 'var(--acc)' }} />
              Microsoft To Do Sync
            </h2>
            {msConnected && (
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--acc)' }}>
                {msAccountName || 'Connected'}
              </span>
            )}
          </div>

          <p className="note" style={{ margin: '6px 0 10px' }}>
            Link your habits to your Microsoft To Do task names so Make.com (or Microsoft Graph) can auto-tick them here.
          </p>

          <div className="ms-todo-map" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--dim)', textTransform: 'uppercase' }}>
              Link Habits to Microsoft To Do Tasks
            </div>
            {habits.map((h) => (
              <div key={h.id} className="ms-todo-row">
                <span className="ms-todo-habit">
                  {h.emoji} {h.name}
                </span>
                <input
                  type="text"
                  list="ms-todo-titles"
                  className="ms-todo-input"
                  placeholder={h.name}
                  value={h.todoTitle || ''}
                  onChange={(e) => onLinkHabitTodo(h.id, e.target.value)}
                />
              </div>
            ))}
          </div>

          {!msConnected ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label className="field">
                <span>Azure Application (Client) ID</span>
                <input
                  type="text"
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  value={msClientId}
                  onChange={(e) => {
                    setMsClientId(e.target.value);
                    saveMsClientId(e.target.value);
                  }}
                />
              </label>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onConnectMsTodo(msClientId)}
                >
                  <CheckSquare size={16} /> Connect Microsoft To Do
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowMsGuide((v) => !v)}
                >
                  {showMsGuide ? 'Hide setup guide' : 'How to get Client ID'}
                </button>
              </div>

              {showMsGuide && (
                <div className="ms-todo-guide">
                  <ol style={{ margin: 0, paddingLeft: 18 }}>
                    <li>Open <b>portal.azure.com</b> → <b>App registrations</b> → <b>New registration</b>.</li>
                    <li>Select <b>Personal Microsoft accounts only</b> (or Multitenant + Personal).</li>
                    <li>
                      Set Redirect URI type to <b>Single-page application (SPA)</b> and paste:{' '}
                      <code>{redirectUri}</code>
                    </li>
                    <li>
                      Under <b>API permissions</b>, add <b>Microsoft Graph → Delegated → Tasks.ReadWrite</b>, then copy the <b>Application (client) ID</b> above.
                    </li>
                  </ol>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={onSyncMsTodo}>
                  <RefreshCw size={15} /> Sync Now
                </button>
                <button type="button" className="btn" onClick={onDisconnectMsTodo}>
                  <Unlink size={15} /> Disconnect
                </button>
              </div>

              {msSyncStatus && (
                <div style={{ fontSize: 12, color: msSyncStatus.startsWith('Error') ? 'var(--bad-ink)' : 'var(--dim)' }}>
                  {msSyncStatus}
                </div>
              )}

              <datalist id="ms-todo-titles">
                {uniqueTaskTitles.map((title) => (
                  <option key={title} value={title} />
                ))}
              </datalist>
            </div>
          )}

          {!msConnected && msSyncStatus && (
            <div style={{ fontSize: 12, marginTop: 8, color: 'var(--bad-ink)' }}>{msSyncStatus}</div>
          )}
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
