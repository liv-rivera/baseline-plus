import { addDays } from '../../lib/dates.ts';
import type { Metric, Records, VitalReading } from '../../lib/types.ts';

export type Reading = { date: string; value: number };
export type Usual = { date: string; low: number; high: number };

/** The readings on Trends, with the step sizes their charts can use. */
export const TRENDS: { metric: Metric; name: string; steps: readonly number[] }[] = [
  { metric: 'hrv', name: 'HRV', steps: [5, 10, 20, 25, 50, 100] },
  { metric: 'resting_heart_rate', name: 'Resting heart rate', steps: [5, 10, 20, 25, 50] },
  { metric: 'sleep_duration', name: 'Sleep', steps: [30, 60, 120, 180, 240, 360] },
];

// Only these know when someone was asleep. Rest typed in by hand or from a CSV file isn't
// sleep. A Strava day can only have sleep that one of the others filled in.
// 'demo' is the sample account, whose made-up rest is sleep.
const SLEEP_SOURCES = ['apple_health', 'garmin', 'oura', 'strava', 'demo'];

// The server's rule for "usual" on Today and in check-in questions (PROMPT_RULES in
// src/lib/checkInPrompts.ts). trends.test.ts checks that the two agree.
const USUAL = { windowDays: 28, minDays: 14, low: 0.1, high: 0.9 };

/** Every reading there is, oldest first. */
export function readings({ metrics, vitals }: Pick<Records, 'metrics' | 'vitals'>): Record<Metric, Reading[]> {
  const collect = <T extends { date: string }>(days: T[], read: (day: T) => number | null) =>
    days
      .flatMap((day) => {
        const value = read(day);
        return value === null ? [] : [{ date: day.date, value }];
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  return {
    hrv: collect(vitals, (day) => day.hrv),
    resting_heart_rate: collect(vitals, (day) => day.restingHeartRate),
    sleep_duration: collect(metrics, (day) =>
      SLEEP_SOURCES.includes(day.source ?? '') ? day.restMinutes : null
    ),
  };
}

function percentile(sorted: number[], share: number): number {
  const at = (sorted.length - 1) * share;
  const lower = Math.floor(at);
  return sorted[lower] + (sorted[Math.ceil(at)] - sorted[lower]) * (at - lower);
}

/** The middle 80% of the 28 days before `date`, or null with fewer than 14 readings in them. */
export function usualOn(days: Reading[], date: string): Usual | null {
  const from = addDays(date, -USUAL.windowDays);
  const before = days
    .filter((d) => d.date >= from && d.date < date)
    .map((d) => d.value)
    .sort((a, b) => a - b);
  if (before.length < USUAL.minDays) return null;
  return { date, low: percentile(before, USUAL.low), high: percentile(before, USUAL.high) };
}

export function statusOf(value: number, usual: Usual | null): VitalReading['status'] {
  if (!usual) return 'unknown';
  return value < usual.low ? 'below' : value > usual.high ? 'above' : 'usual';
}

/** The last `days` days up to the newest reading of any kind, so every chart covers the same dates. */
export function trendWindow(all: Record<Metric, Reading[]>, days: number): { from: string; to: string } | null {
  const to = Object.values(all).reduce((newest, list) => {
    const last = list[list.length - 1]?.date ?? '';
    return last > newest ? last : newest;
  }, '');
  return to ? { from: addDays(to, 1 - days), to } : null;
}

/** What one chart shows: the readings in the window, and the usual range on each of its days. */
export function trend(all: Reading[], { from, to }: { from: string; to: string }): { days: Reading[]; usual: Usual[] } {
  const usual: Usual[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const range = usualOn(all, date);
    if (range) usual.push(range);
  }
  return { days: all.filter((d) => d.date >= from && d.date <= to), usual };
}
