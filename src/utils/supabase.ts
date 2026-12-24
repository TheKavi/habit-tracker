import { createClient } from '@supabase/supabase-js';
import { Habit } from '../data/habits';
import { DayNotesStore, DayStore } from './dayStorage';
import { HabitStore } from './storage';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://ztrzosqdhxjpenhaipkr.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_aBLeVyGMXyr1Cyk6UGb4vA_BpQEoZ35';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export interface CloudHabitData {
  habits: Habit[];
  week_store: HabitStore;
  day_store: DayStore;
  day_notes: DayNotesStore;
}

export function toSupabaseEmail(usernameOrEmail: string): string {
  const trimmed = usernameOrEmail.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  const safe = trimmed.replace(/[^a-z0-9._-]/g, '');
  return `${safe || 'user'}@habits.local`;
}

export function extractDisplayUsername(user: {
  email?: string;
  user_metadata?: Record<string, unknown>;
}): string {
  const metaName = user.user_metadata?.username;
  if (typeof metaName === 'string' && metaName.trim()) {
    return metaName.trim();
  }
  if (user.email) {
    return user.email.replace(/@habits\.local$/i, '');
  }
  return 'User';
}

export async function supabaseRegister(
  username: string,
  password: string
): Promise<{ ok: true; userId: string; username: string } | { ok: false; error: string }> {
  const clean = username.trim();
  if (clean.length < 2) {
    return { ok: false, error: 'Username must be at least 2 characters.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }

  const email = toSupabaseEmail(clean);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username: clean } },
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data.user) {
    return { ok: false, error: 'Registration failed. Please try again.' };
  }
  if (!data.session) {
    return {
      ok: false,
      error:
        'Please turn OFF "Confirm email" in Supabase → Authentication → Providers → Email, then try again.',
    };
  }

  return { ok: true, userId: data.user.id, username: clean };
}

export async function supabaseLogin(
  username: string,
  password: string
): Promise<{ ok: true; userId: string; username: string } | { ok: false; error: string }> {
  const clean = username.trim();
  if (!clean || !password) {
    return { ok: false, error: 'Enter your username and password.' };
  }

  const email = toSupabaseEmail(clean);
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data.user) {
    return { ok: false, error: 'Login failed.' };
  }

  return {
    ok: true,
    userId: data.user.id,
    username: extractDisplayUsername(data.user),
  };
}

export async function supabaseLogout(): Promise<void> {
  await supabase.auth.signOut();
}

export async function fetchCloudHabits(
  userId: string
): Promise<{ data: CloudHabitData | null; error: string | null }> {
  const { data, error } = await supabase
    .from('user_habits')
    .select('habits, week_store, day_store, day_notes')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: null, error: null };
  return {
    data: {
      habits: Array.isArray(data.habits) ? (data.habits as Habit[]) : [],
      week_store: (data.week_store as HabitStore) || {},
      day_store: (data.day_store as DayStore) || {},
      day_notes: (data.day_notes as DayNotesStore) || {},
    },
    error: null,
  };
}

export async function upsertCloudHabits(
  userId: string,
  username: string,
  payload: CloudHabitData
): Promise<string | null> {
  const { error } = await supabase.from('user_habits').upsert(
    {
      user_id: userId,
      username,
      habits: payload.habits,
      week_store: payload.week_store,
      day_store: payload.day_store,
      day_notes: payload.day_notes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  return error ? error.message : null;
}
