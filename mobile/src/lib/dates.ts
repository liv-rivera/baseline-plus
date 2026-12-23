/** YYYY-MM-DD in the phone's own time zone (toISOString would give the UTC date). */
export function localDay(now = new Date()): string {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

// Noon UTC keeps the calendar date fixed whatever the time zone or clock change.
const atNoon = (day: string) => new Date(`${day}T12:00:00Z`);

export function addDays(day: string, amount: number): string {
  const date = atNoon(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  atNoon(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });

/** "Monday, December 21" */
export const longDay = (day: string) =>
  format(day, { weekday: 'long', month: 'long', day: 'numeric' });

/** "Mon, Dec 21" */
export const shortDay = (day: string) =>
  format(day, { weekday: 'short', month: 'short', day: 'numeric' });

/** "Dec 21" */
export const monthDay = (day: string) => format(day, { month: 'short', day: 'numeric' });

/** "Today", "Yesterday" or the date. */
export function dayName(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return shortDay(day);
}
