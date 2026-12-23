import { addDays } from '../../lib/dates.ts';
import { formatDuration, formatNumber } from '../../lib/format.ts';
import type { DayRecord } from '../../lib/types.ts';

export const METRIC_KEYS = ['steps', 'move', 'rest', 'breathwork'] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

export type DetailEntry = { id: string; name: string; detail: string; value: number };
export type DetailDay = { date: string; total: number; entries: DetailEntry[] };

type TotalKey = 'steps' | 'moveCalories' | 'restMinutes' | 'breatheMinutes';

type Metric = {
  label: string;
  title: string;
  description: string;
  entries: string;
  total: TotalKey;
  /** Minutes get a scale in hours once there are enough of them. */
  minutes: boolean;
  format: (value: number) => string;
  parts: (day: DayRecord) => DetailEntry[];
};

const minutes = (value: number) => `${value} min`;

/** The same four pages the website has behind its metric cards. */
export const METRICS: Record<MetricKey, Metric> = {
  steps: {
    label: 'Steps',
    title: 'Steps',
    description: 'Your steps each day, and the walks and runs they came from.',
    entries: 'Step activities',
    total: 'steps',
    minutes: false,
    format: formatNumber,
    parts: (day) =>
      day.stepActivities.map((a) => ({ id: a.id, name: a.name, detail: minutes(a.durationMinutes), value: a.steps })),
  },
  move: {
    label: 'Move',
    title: 'Move calories',
    description: 'Calories from activity each day, and what they came from.',
    entries: 'Activities',
    total: 'moveCalories',
    minutes: false,
    format: (value) => `${formatNumber(value)} kcal`,
    parts: (day) =>
      day.activities.map((a) => ({ id: a.id, name: a.name, detail: minutes(a.durationMinutes), value: a.calories })),
  },
  rest: {
    label: 'Rest',
    title: 'Rest',
    description: 'Rest and sleep each day, broken down by period.',
    entries: 'Rest periods',
    total: 'restMinutes',
    minutes: true,
    format: formatDuration,
    parts: (day) =>
      day.restPeriods.map((p) => ({ id: p.id, name: p.name, detail: '', value: p.durationMinutes })),
  },
  breathwork: {
    label: 'Breathwork',
    title: 'Breathwork',
    description: 'Breathwork each day, broken down by session.',
    entries: 'Breathwork sessions',
    total: 'breatheMinutes',
    minutes: true,
    format: formatDuration,
    parts: (day) =>
      day.breathworkSessions.map((s) => ({ id: s.id, name: s.name, detail: '', value: s.durationMinutes })),
  },
};

export const isMetricKey = (value: unknown): value is MetricKey => METRIC_KEYS.includes(value as MetricKey);

/** The last `days` days up to the newest record, oldest first, without the ones this metric is missing from. */
export function detailDays(records: DayRecord[], key: MetricKey, days: number): { from: string; to: string; days: DetailDay[] } | null {
  const to = records.reduce((newest, r) => (r.date > newest ? r.date : newest), '');
  if (!to) return null;
  const from = addDays(to, -(days - 1));
  const { total, parts } = METRICS[key];
  return {
    from,
    to,
    days: records
      .flatMap((record) => {
        const value = record[total];
        if (value === null || record.date < from) return [];
        const entries = parts(record);
        return [
          {
            date: record.date,
            total: value,
            entries:
              record.source === 'import'
                ? entries.map((entry) => ({ ...entry, detail: 'Breakdown not included in CSV' }))
                : entries,
          },
        ];
      })
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
