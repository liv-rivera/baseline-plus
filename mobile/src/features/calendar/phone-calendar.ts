import { EntityTypes, getCalendarPermissions, getCalendars, listEvents, requestCalendarPermissions } from 'expo-calendar';
import { Platform } from 'react-native';

import { addDays } from '@/lib/dates';

import { DAYS_READ, type CalendarEvent } from './calendar-workouts';

/** Only the iPhone app reads calendars. */
export const hasCalendars = Platform.OS === 'ios';

export type PhoneCalendar = { id: string; name: string; account: string };

export const mayRead = async () => hasCalendars && (await getCalendarPermissions()).granted;

/** Shows Apple's question the first time. After a no, only the Settings app can change it. */
export const askToRead = async () => (await requestCalendarPermissions()).granted;

export async function phoneCalendars(): Promise<PhoneCalendar[]> {
  const calendars = await getCalendars(EntityTypes.EVENT);
  return calendars
    .filter(({ type }) => type !== 'birthdays')
    .map(({ id, title, source }) => ({ id, name: title, account: source?.name ?? '' }));
}

/** Every entry in those calendars from the start of `today`. */
export async function phoneEvents(ids: string[], today: string): Promise<CalendarEvent[]> {
  if (!ids.length) return [];
  const midnight = (day: string) => new Date(`${day}T00:00:00`);
  const events = await listEvents(ids, midnight(today), midnight(addDays(today, DAYS_READ)));
  return events
    .filter(({ status }) => status !== 'canceled')
    .map((event) => ({
      id: event.id,
      title: event.title,
      start: new Date(event.startDate),
      end: new Date(event.endDate),
      allDay: event.allDay,
      occurrence:
        (event.recurrenceRule || event.isDetached) && event.originalStartDate
          ? new Date(event.originalStartDate).toISOString()
          : null,
    }));
}
