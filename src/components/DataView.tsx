import { ArrowDown, ArrowUp, LogOut, Moon, Plus, Sun, User } from 'lucide-react';
import { Habit } from '../data/habits';
import { ThemePreference } from '../utils/storage';

interface DataViewProps {
  username: string;
  habits: Habit[];
  theme: ThemePreference;
  onToggleTheme: () => void;
  onOpenAddHabit: () => void;
  onReorderHabits: (nextHabits: Habit[]) => void;
  onLogout: () => void;
}

export function DataView({
  username,
  habits,
  theme,
  onToggleTheme,
  onOpenAddHabit,
  onReorderHabits,
  onLogout,
}: DataViewProps) {
  const moveHabit = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= habits.length) return;
    const next = [...habits];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onReorderHabits(next);
  };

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
              <div style={{ fontSize: 12, color: 'var(--dim)' }}>
                Signed in · cloud sync active via Supabase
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

      <div className="panel-card" style={{ gridColumn: '1 / -1' }}>
        <h2>Arrange Habit Rows</h2>
        <p className="note" style={{ margin: 0 }}>
          Tap the arrows to move habits up or down across Day, Weeks, and Months.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {habits.map((h, idx) => (
            <div
              key={h.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid var(--line)',
                borderLeft: `4px solid ${h.color}`,
                background: 'var(--card-alt)',
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 15 }}>
                {h.emoji} {h.name}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{ width: 34, height: 34 }}
                  disabled={idx === 0}
                  onClick={() => moveHabit(idx, -1)}
                  aria-label={`Move ${h.name} up`}
                  title="Move up"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{ width: 34, height: 34 }}
                  disabled={idx === habits.length - 1}
                  onClick={() => moveHabit(idx, 1)}
                  aria-label={`Move ${h.name} down`}
                  title="Move down"
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
