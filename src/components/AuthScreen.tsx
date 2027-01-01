import { useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { supabaseLogin, supabaseRegister } from '../utils/supabase';

interface AuthScreenProps {
  onAuth: (user: { userId: string; username: string }) => void;
}

export function AuthScreen({ onAuth }: AuthScreenProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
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
          ? await supabaseRegister(username, password)
          : await supabaseLogin(username, password);
      if (res.ok) {
        onAuth({ userId: res.userId, username: res.username });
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
          <img src="./app-icon.png" alt="" width={64} height={64} />
          <h1>Habit Loop</h1>
          <p>
            {mode === 'register'
              ? 'Create your account once to sync your habits across devices.'
              : 'Log in to access your synced habits.'}
          </p>
        </div>

        <div className="segmented" role="group" aria-label="Account">
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            aria-pressed={mode === 'register'}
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
            aria-pressed={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Login
          </button>
        </div>

        <form onSubmit={handleSubmit} className="sheet-form">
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
              placeholder="Min 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </label>

          {error && <div className="status-msg error">{error}</div>}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
          >
            {busy ? (
              'Please wait...'
            ) : mode === 'register' ? (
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
