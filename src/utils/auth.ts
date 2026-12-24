const USERS_KEY = 'h26_users';
const SESSION_KEY = 'h26_session';

interface StoredUser {
  username: string;
  passwordHash: string;
  createdAt: number;
}

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for non-secure contexts
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function loadUsers(): Record<string, StoredUser> {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveUsers(users: Record<string, StoredUser>): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage errors
  }
}

export function getUserPrefix(username: string): string {
  return `u_${username.trim().toLowerCase()}_`;
}

export function getCurrentUser(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function logoutUser(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function hasAnyRegisteredUser(): boolean {
  return Object.keys(loadUsers()).length > 0;
}

export function listRegisteredUsers(): Array<{ username: string; createdAt: number }> {
  const users = loadUsers();
  return Object.values(users)
    .map((u) => ({ username: u.username, createdAt: u.createdAt }))
    .sort((a, b) => a.createdAt - b.createdAt);
}

function migrateLegacyDataIfFirstUser(prefix: string): void {
  const keys = ['h26', 'h26_days', 'h26_day_notes', 'h26_habits'];
  for (const k of keys) {
    const legacy = localStorage.getItem(k);
    if (legacy && !localStorage.getItem(prefix + k)) {
      localStorage.setItem(prefix + k, legacy);
    }
  }
}

export async function registerUser(
  username: string,
  password: string
): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
  const clean = username.trim();
  if (clean.length < 2) {
    return { ok: false, error: 'Username must be at least 2 characters.' };
  }
  if (password.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }

  const users = loadUsers();
  const key = clean.toLowerCase();
  if (users[key]) {
    return { ok: false, error: 'That username is already registered. Please log in.' };
  }

  const isFirst = Object.keys(users).length === 0;
  const passwordHash = await hashPassword(password);
  users[key] = { username: clean, passwordHash, createdAt: Date.now() };
  saveUsers(users);

  if (isFirst) {
    migrateLegacyDataIfFirstUser(getUserPrefix(clean));
  }

  localStorage.setItem(SESSION_KEY, clean);
  return { ok: true, username: clean };
}

export async function loginUser(
  username: string,
  password: string
): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
  const clean = username.trim();
  const users = loadUsers();
  const user = users[clean.toLowerCase()];
  if (!user) {
    return { ok: false, error: 'Username not found. Please register first.' };
  }

  const passwordHash = await hashPassword(password);
  if (user.passwordHash !== passwordHash) {
    return { ok: false, error: 'Incorrect password.' };
  }

  localStorage.setItem(SESSION_KEY, user.username);
  return { ok: true, username: user.username };
}
