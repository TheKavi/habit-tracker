import { LogOut, Moon, Plus, Sun, User } from 'lucide-react';
import { ThemePreference } from '../utils/storage';

interface DataViewProps {
  username: string;
  syncStatus: string;
  theme: ThemePreference;
  onToggleTheme: () => void;
  onOpenAddHabit: () => void;
  onLogout: () => void;
}

export function DataView({
  username,
  syncStatus,
  theme,
  onToggleTheme,
  onOpenAddHabit,
  onLogout,
}: DataViewProps) {
  return (
    <section aria-label="Settings" className="data-grid">
      <div className="panel-card" style={{ gridColumn: '1 / -1' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <User size={20} style={{ color: 'var(--acc)' }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{username}</div>
              <div style={{ fontSize: 12, color: syncStatus.startsWith('Sync error') ? 'var(--bad-ink)' : 'var(--dim)' }}>
                Supabase · {syncStatus}
              </div>
            </div>
          </div>
          <button type="button" className="btn" onClick={onLogout}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      </div>

      <div className="panel-card">
        <h2>{theme === 'light' ? <Sun size={18} /> : <Moon size={18} />} Theme</h2>
        <p className="note" style={{ margin: 0 }}>
          Switch between Light mode and Pure Black Dark mode.
        </p>
        <button type="button" className="btn" onClick={onToggleTheme}>
          {theme === 'light' ? (
            <>
              <Moon size={16} /> Switch to Dark Mode
            </>
          ) : (
            <>
              <Sun size={16} /> Switch to Light Mode
            </>
          )}
        </button>
      </div>

      <div className="panel-card">
        <h2>
          <Plus size={18} /> Add Habit
        </h2>
        <p className="note" style={{ margin: 0 }}>
          Add a new Yes/No or Measurable habit to your tracker.
        </p>
        <button type="button" className="btn btn-primary" onClick={onOpenAddHabit}>
          <Plus size={16} /> Add New Habit
        </button>
      </div>
    </section>
  );
}
