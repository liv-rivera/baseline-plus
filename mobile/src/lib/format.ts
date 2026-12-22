import type { Metric } from './types.ts';

export const formatNumber = (value: number | null) => (value === null ? '–' : value.toLocaleString('en-US'));

/** "7 h 25 min" */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export const METRIC_NAMES: Record<Metric, string> = {
  hrv: 'HRV',
  resting_heart_rate: 'resting heart rate',
  sleep_duration: 'sleep',
};

export function formatMetric(metric: Metric, value: number): string {
  if (metric === 'hrv') return `${Math.round(value)} ms`;
  if (metric === 'resting_heart_rate') return `${Math.round(value)} bpm`;
  return formatDuration(value);
}
