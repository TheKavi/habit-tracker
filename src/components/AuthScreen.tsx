import { useState } from 'react';
import { Lock, LogIn, UserPlus } from 'lucide-react';
import { hasAnyRegisteredUser, loginUser, registerUser } from '../utils/auth';

interface AuthScreenProps {
  onAuth: (username: string) => void;
}

export function AuthScreen({ onAuth }: AuthScreenProps) {
  const [mode, setMode] = useState<'register' | 'login'>(() =>
    hasAnyRegisteredUser() ? 'login' : 'register'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'register'
          ? await registerUser(username, password)
          : await loginUser(username, password);
      if (res.ok) {
        onAuth(res.username);
      } else {
        setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-head">
          <Lock size={26} style={{ color: 'var(--acc)' }} />
          <h1>Habit Tracker</h1>
          <p>
            {mode === 'register'
              ? 'Create your account once to save your habits.'
              : 'Log in to access your habits.'}
          </p>
        </div>

        <div className="seg-toggle" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            style={{ padding: '8px 0' }}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register
          </button>
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            style={{ padding: '8px 0' }}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Login
          </button>
        </div>

        <form onSubmit={handleSubmit} className="add-habit-form">
          <label className="field">
            <span>Username</span>
            <input
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </label>

          {error && <div className="status-msg error">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={busy} style={{ marginTop: 4, padding: '11px 14px' }}>
            {mode === 'register' ? (
              <>
                <UserPlus size={16} /> Register &amp; Continue
              </>
            ) : (
              <>
                <LogIn size={16} /> Login
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
