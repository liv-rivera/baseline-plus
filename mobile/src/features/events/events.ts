import { addDays } from '../../lib/dates.ts';
import type { EventPlan } from '../../lib/types.ts';

/** How long before an event it shows on Today. */
export const SOON_DAYS = 7;

const DAY_MS = 86_400_000;
const daysUntil = (date: string, today: string) => Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);

/** "Today", "Tomorrow", "In 5 days", or nothing once it's past. */
export function countdown(date: string, today: string): string | null {
  const days = daysUntil(date, today);
  if (days < 0) return null;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/** What's still to come, soonest first, and what's over, latest first. */
export function splitEvents(events: EventPlan[], today: string) {
  return {
    ahead: events.filter(({ date }) => date >= today),
    past: events.filter(({ date }) => date < today).reverse(),
  };
}

/** The event to show on Today. One that's been answered, such as "Sat it out", leaves it alone. */
export const nextEvent = (events: EventPlan[], today: string): EventPlan | null =>
  events.find(({ date, outcome }) => outcome === null && date >= today && date <= addDays(today, SOON_DAYS)) ?? null;

/** Each line someone wrote is a point of its own. */
export const planLines = (text: string | undefined) =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** "8:30 AM" from "08:30". */
export function clockTime(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
