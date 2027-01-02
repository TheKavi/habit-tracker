import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface Habit {
  id: string;
  name: string;
  kind: 'standard' | 'sc' | 'yt' | 'measurable';
  todoTitle?: string;
}

type DayStore = Record<string, Record<string, number>>;
type HabitStore = Record<number, Record<string, number>>;

const DAY_SKIP = -1;

function getLocalDateKey(timeZone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2027';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function getWeekIndexForDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const base = new Date(2025, 11, 28);
  const diffDays = Math.round((target.getTime() - base.getTime()) / 86400000);
  return Math.floor(diffDays / 7);
}

function getWeekStart(weekIdx: number): Date {
  return new Date(2025, 11, 28 + 7 * weekIdx);
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function rollupWeekFromDays(
  weekIdx: number,
  dayStore: DayStore,
  prevStore: HabitStore,
  habits: Habit[]
): HabitStore {
  const start = getWeekStart(weekIdx);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    keys.push(toDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
  }

  const nextStore: HabitStore = { ...prevStore };
  const weekRec: Record<string, number> = { ...(nextStore[weekIdx] || {}) };

  for (const habit of habits) {
    let anyLogged = false;
    let sum = 0;
    let cleanDays = 0;
    let slipTimes = 0;

    for (const k of keys) {
      const val = dayStore[k]?.[habit.id];
      if (val === undefined) continue;
      anyLogged = true;
      if (val === DAY_SKIP) continue;

      if (habit.kind === 'sc') {
        slipTimes += val;
        if (val === 0) cleanDays++;
      } else if (habit.kind === 'yt' || habit.kind === 'measurable') {
        sum += val;
      } else {
        sum += val === 1 ? 1 : 0;
      }
    }

    if (anyLogged) {
      if (habit.kind === 'sc') {
        weekRec[habit.id] = cleanDays;
        weekRec.sct = slipTimes;
      } else {
        weekRec[habit.id] = Math.round(sum * 100) / 100;
      }
    } else {
      delete weekRec[habit.id];
      if (habit.kind === 'sc') delete weekRec.sct;
    }
  }

  nextStore[weekIdx] = weekRec;
  return nextStore;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-webhook-secret',
      },
    });
  }

  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (secret && req.headers.get('x-webhook-secret') !== secret) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      username?: string;
      taskTitle?: string;
      dateKey?: string;
      timeZone?: string;
    };

    const username = body.username?.trim();
    const taskTitle = body.taskTitle?.trim();
    if (!username || !taskTitle) {
      return Response.json(
        { error: 'Missing username or taskTitle' },
        { status: 400 }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const { data: row, error: fetchErr } = await supabase
      .from('user_habits')
      .select('user_id, username, habits, week_store, day_store')
      .ilike('username', username)
      .maybeSingle();

    if (fetchErr || !row) {
      return Response.json(
        { error: fetchErr?.message || `User "${username}" not found` },
        { status: 404 }
      );
    }

    const habits = (Array.isArray(row.habits) ? row.habits : []) as Habit[];
    const titleLower = taskTitle.toLowerCase();

    const matchedHabit = habits.find((h) => {
      const target = (h.todoTitle || h.name).trim().toLowerCase();
      return (
        target === titleLower ||
        titleLower.includes(target) ||
        target.includes(titleLower)
      );
    });

    if (!matchedHabit) {
      return Response.json({
        ok: true,
        skipped: true,
        reason: `No habit matched "${taskTitle}"`,
      });
    }

    const dateKey = body.dateKey || getLocalDateKey(body.timeZone || 'Asia/Kolkata');
    const dayStore = ((row.day_store as DayStore) || {});
    const nextDays: DayStore = {
      ...dayStore,
      [dateKey]: {
        ...(dayStore[dateKey] || {}),
        [matchedHabit.id]: 1,
      },
    };

    const weekIdx = getWeekIndexForDateKey(dateKey);
    const nextStore = rollupWeekFromDays(
      weekIdx,
      nextDays,
      (row.week_store as HabitStore) || {},
      habits
    );

    const { error: updateErr } = await supabase
      .from('user_habits')
      .update({
        day_store: nextDays,
        week_store: nextStore,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', row.user_id);

    if (updateErr) {
      return Response.json({ error: updateErr.message }, { status: 500 });
    }

    return Response.json({
      ok: true,
      habitId: matchedHabit.id,
      habitName: matchedHabit.name,
      dateKey,
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Invalid request' },
      { status: 400 }
    );
  }
});
