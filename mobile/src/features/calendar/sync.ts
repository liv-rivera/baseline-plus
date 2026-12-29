import { useCallback, useState } from 'react';

import { weekPath } from '@/features/week/use-week';
import { mondayOf } from '@/features/week/week';
import { api, ApiError } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { localDay } from '@/lib/dates';
import type { WeekPlan } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

import { readNote, writeNote, type CalendarNote } from './calendar-note';
import { readCalendar } from './calendar-workouts';
import { mayRead, phoneCalendars, phoneEvents, type PhoneCalendar } from './phone-calendar';

/** What the server was last sent, so an unchanged calendar isn't sent again. */
let lastSent: string | null = null;
/** One sync at a time, so an older reading never lands on top of a newer one. */
let queue: Promise<unknown> = Promise.resolve();

/** The picked calendars that are still there. iOS can give a calendar a new id, so its name counts too. */
export const stillThere = (picked: CalendarNote['calendars'], all: PhoneCalendar[]) =>
  all.filter(
    ({ id, name }) =>
      picked.some((one) => one.id === id) ||
      picked.some((one) => one.name === name && !all.some((other) => other.id === one.id))
  );

/** `plan` is null when nothing changed. `unknown` counts the titles that don't say what kind of workout they are. */
type Synced = { plan: WeekPlan | null; unknown: number };
const NOTHING: Synced = { plan: null, unknown: 0 };

async function send(userId: string, monday: string): Promise<Synced> {
  const note = await readNote(userId);
  if (!note || !(await mayRead())) return NOTHING;
  // Without its calendar, the plan stays as it is. An empty answer would clear it.
  const calendars = stillThere(note.calendars, await phoneCalendars());
  if (!calendars.length) return NOTHING;
  const today = localDay();
  const events = await phoneEvents(calendars.map(({ id }) => id), today);
  const { workouts, unknown } = readCalendar(events, note.kinds, today);
  const body = { today, workouts };
  const sending = `${userId} ${JSON.stringify(body)}`;
  if (sending === lastSent) return { plan: null, unknown: unknown.length };
  try {
    const plan = await api<WeekPlan>(weekPath(monday, '/calendar'), { method: 'POST', body });
    lastSent = sending;
    return { plan, unknown: unknown.length };
  } catch (error) {
    // Turned off somewhere else, such as by "Delete all data" on the website.
    if (error instanceof ApiError && error.status === 409) await writeNote(userId, null);
    throw error;
  }
}

/** Brings the calendar into the plan, which starts from `monday`. */
function syncCalendar(userId: string, monday: string): Promise<Synced> {
  const next = queue.then(() => send(userId, monday));
  queue = next.catch(() => {});
  return next;
}

/** Turns it on, or saves a new choice, and brings the workouts in. */
export async function startCalendar(userId: string, note: CalendarNote) {
  await api(weekPath(mondayOf(localDay()), '/calendar'), { method: 'PUT' });
  await writeNote(userId, note);
  lastSent = null;
  await syncCalendar(userId, mondayOf(localDay()));
}

export async function stopCalendar(userId: string) {
  await api(weekPath(localDay(), '/calendar'), { method: 'DELETE' });
  await forgetCalendar(userId);
}

/** For when the server has already let go of it. */
export async function forgetCalendar(userId: string) {
  await writeNote(userId, null);
  lastSent = null;
}

/**
 * Keeps the plan in step each time the screen shows, and says how many titles need an answer.
 * Problems show on the calendar screen, not here.
 */
export function useCalendarSync(monday: string, onPlan: (plan: WeekPlan) => void) {
  const userId = authClient.useSession().data?.user.id;
  const [unknown, setUnknown] = useState(0);
  useLoadOnShow(
    useCallback(async () => {
      if (!userId) return;
      const synced = await syncCalendar(userId, monday).catch(() => null);
      if (!synced) return;
      setUnknown(synced.unknown);
      if (synced.plan) onPlan(synced.plan);
    }, [userId, monday, onPlan])
  );
  return unknown;
}
