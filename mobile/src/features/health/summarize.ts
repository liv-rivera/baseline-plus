import { addDays, localDay } from '../../lib/dates.ts';

// Turns samples read from Apple Health into the days the server saves. It follows the same
// rules as the website's import of an Apple Health export (src/lib/appleHealth/collector.ts),
// so a day comes out the same whichever way it arrives.

export type HealthDay = {
  date: string;
  steps: number | null;
  moveCalories: number | null;
  restMinutes: number | null;
  breatheMinutes: number | null;
};
export type HealthVitals = {
  date: string;
  hrv: number | null;
  restingHeartRate: number | null;
  highHeartRateAlerts?: number;
};
export type HealthWorkout = {
  date: string;
  startedAt: string;
  name: string;
  minutes: number;
  distanceMeters?: number;
  averageHeartRate?: number;
};
export type HealthBatch = { days: HealthDay[]; vitals: HealthVitals[]; workouts: HealthWorkout[] };

/** `device` groups records by what made them, so two copies of one night aren't added together. */
export type Span = { start: Date; end: Date; device: string };
export type Reading = { start: Date; value: number; device: string };
export type DayTotal = { start: Date; value: number };
/** `type` is Apple's name for the activity, such as "traditionalStrengthTraining". */
export type Workout = Span & {
  type: string;
  seconds: number;
  meters?: number;
  /** Average for the workout, in bpm. */
  heartRate?: number;
};

export type HealthSamples = {
  steps: DayTotal[];
  energy: DayTotal[];
  /** Only the stages spent asleep. */
  asleep: Span[];
  mindful: Span[];
  hrv: Reading[];
  restingHeartRate: Reading[];
  highHeartRate: Date[];
  workouts: Workout[];
};

export const WATCH = 'Apple Watch';
export const IPHONE = 'iPhone';

const NIGHT_GAP_MS = 4 * 60 * 60 * 1000;
const MAX_MINUTES = 1440;
const MAX_INTEGER = 2147483647;
// Readings outside these are sensor glitches, not physiology.
const HRV_RANGE = [1, 300] as const;
const RESTING_HR_RANGE = [20, 250] as const;
const WORKOUT_HR_RANGE = [30, 250] as const;
const WORKOUT_DISTANCE_RANGE = [1, 1_000_000] as const;

export function deviceLabel(source: string, productType = '', model = ''): string {
  if (/watch/i.test(`${productType} ${model}`) || /apple\s*watch/i.test(source)) return WATCH;
  if (/iphone/i.test(`${productType} ${model} ${source}`)) return IPHONE;
  return source.trim() || 'Unknown source';
}

/** The first day of a range that ends on `today` and has `days` days in it. */
export const firstDay = (today: string, days: number) => addDays(today, 1 - days);

/** The Watch if it recorded anything, then the iPhone, then whichever app recorded the most. */
function preferred(amounts: Map<string, number>): string {
  for (const label of [WATCH, IPHONE]) if (amounts.has(label)) return label;
  return [...amounts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

type Interval = { start: number; end: number };

/** Joins overlapping spans, so time covered twice is counted once. */
function mergeSpans(spans: Span[]): Interval[] {
  const merged: Interval[] = [];
  const sorted = spans
    .map(({ start, end }) => ({ start: start.getTime(), end: end.getTime() }))
    .filter(({ start, end }) => end >= start)
    .sort((a, b) => a.start - b.start);
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end);
    else merged.push(span);
  }
  return merged;
}

const minutesIn = (intervals: Interval[]) =>
  intervals.reduce((sum, { start, end }) => sum + (end - start) / 60_000, 0);

const wholeMinutes = (minutes: number) => Math.min(Math.round(minutes), MAX_MINUTES);

/** Minutes asleep by the day the person woke up. */
function sleepByDay(asleep: Span[]): Map<string, number> {
  const byDay = new Map<string, Map<string, number>>();
  const addNight = (device: string, night: Interval[]) => {
    const date = localDay(new Date(night[night.length - 1].end));
    const devices = byDay.get(date) ?? new Map<string, number>();
    devices.set(device, (devices.get(device) ?? 0) + minutesIn(night));
    byDay.set(date, devices);
  };
  for (const [device, spans] of groupBy(asleep, (span) => span.device)) {
    let night: Interval[] = [];
    for (const interval of mergeSpans(spans)) {
      if (night.length && interval.start - night[night.length - 1].end > NIGHT_GAP_MS) {
        addNight(device, night);
        night = [];
      }
      night.push(interval);
    }
    if (night.length) addNight(device, night);
  }
  return new Map([...byDay].map(([date, devices]) => [date, devices.get(preferred(devices))!]));
}

/** The mean of each day's readings from the preferred device, to one decimal place. */
function meanByDay(readings: Reading[], [min, max]: readonly [number, number]) {
  const usable = readings.filter(({ value }) => value >= min && value <= max);
  return [...groupBy(usable, ({ start }) => localDay(start))].map(([date, day]) => {
    const devices = groupBy(day, ({ device }) => device);
    const pick = preferred(new Map([...devices].map(([label, list]) => [label, list.length])));
    const values = devices.get(pick)!.map(({ value }) => value);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return [date, Math.round(mean * 10) / 10] as const;
  });
}

const WORKOUT_NAMES: Record<string, string> = {
  running: 'Run',
  cycling: 'Ride',
  swimming: 'Swim',
  mindAndBody: 'Mind and body',
  highIntensityIntervalTraining: 'HIIT',
  traditionalStrengthTraining: 'Strength training',
  functionalStrengthTraining: 'Functional strength',
};

/** A plain name for a workout type: "Run", "Yoga", "Stair climbing". */
export function workoutName(type: string): string {
  if (WORKOUT_NAMES[type]) return WORKOUT_NAMES[type];
  const words = type.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : 'Workout';
}

const within = (value: number | undefined, [min, max]: readonly [number, number]): value is number =>
  value !== undefined && value >= min && value <= max;

/** Another app often saves a copy of the Watch's session. Keeps one of each overlapping pair. */
function distinctWorkouts(workouts: Workout[]): HealthWorkout[] {
  const rank = (workout: Workout) => (workout.device === WATCH ? 0 : 1);
  const length = (workout: Workout) => workout.end.getTime() - workout.start.getTime();
  const kept: Workout[] = [];
  for (const workout of [...workouts].sort(
    (a, b) => rank(a) - rank(b) || a.start.getTime() - b.start.getTime()
  )) {
    const isCopy = kept.some((other) => {
      const overlap =
        Math.min(workout.end.getTime(), other.end.getTime()) -
        Math.max(workout.start.getTime(), other.start.getTime());
      return overlap > 0.5 * Math.min(length(workout), length(other));
    });
    if (!isCopy && length(workout) > 0) kept.push(workout);
  }
  return kept
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map(({ start, end, type, seconds, meters, heartRate }) => ({
      date: localDay(start),
      // The export file has whole seconds. Matching it keeps an imported workout from being saved twice.
      startedAt: new Date(Math.floor(start.getTime() / 1000) * 1000).toISOString(),
      name: workoutName(type),
      // Time spent paused is already left out of `seconds`.
      minutes: Math.round((seconds > 0 ? seconds : (end.getTime() - start.getTime()) / 1000) / 60),
      ...(within(meters, WORKOUT_DISTANCE_RANGE) && { distanceMeters: Math.round(meters) }),
      ...(within(heartRate, WORKOUT_HR_RANGE) && { averageHeartRate: Math.round(heartRate * 10) / 10 }),
    }))
    .filter(({ minutes }) => minutes >= 1 && minutes <= MAX_MINUTES);
}

/** The days from `from` to `to`. Samples from before `from` only complete its first night. */
export function summarize(samples: HealthSamples, from: string, to: string): HealthBatch {
  const inRange = ({ date }: { date: string }) => date >= from && date <= to;

  const days = new Map<string, HealthDay>();
  const setTotal = (date: string, key: Exclude<keyof HealthDay, 'date'>, value: number) => {
    const day = days.get(date) ?? {
      date,
      steps: null,
      moveCalories: null,
      restMinutes: null,
      breatheMinutes: null,
    };
    day[key] = value;
    days.set(date, day);
  };
  for (const { start, value } of samples.steps)
    setTotal(localDay(start), 'steps', Math.min(Math.round(value), MAX_INTEGER));
  for (const { start, value } of samples.energy)
    setTotal(localDay(start), 'moveCalories', Math.min(Math.round(value), MAX_INTEGER));
  for (const [date, minutes] of sleepByDay(samples.asleep))
    setTotal(date, 'restMinutes', wholeMinutes(minutes));
  for (const [date, spans] of groupBy(samples.mindful, ({ start }) => localDay(start)))
    setTotal(date, 'breatheMinutes', wholeMinutes(minutesIn(mergeSpans(spans))));

  const vitals = new Map<string, HealthVitals>();
  const addVitals = (date: string, values: Partial<HealthVitals>) =>
    vitals.set(date, {
      ...(vitals.get(date) ?? { date, hrv: null, restingHeartRate: null }),
      ...values,
    });
  for (const [date, hrv] of meanByDay(samples.hrv, HRV_RANGE)) addVitals(date, { hrv });
  for (const [date, restingHeartRate] of meanByDay(samples.restingHeartRate, RESTING_HR_RANGE))
    addVitals(date, { restingHeartRate });
  for (const [date, alerts] of groupBy(samples.highHeartRate, localDay))
    addVitals(date, { highHeartRateAlerts: alerts.length });

  const sorted = <T extends { date: string }>(items: Iterable<T>) =>
    [...items].filter(inRange).sort((a, b) => a.date.localeCompare(b.date));
  // One request can't hold the same workout twice.
  const workouts = new Map(
    distinctWorkouts(samples.workouts).map((item) => [`${item.startedAt}|${item.name}`, item])
  );
  return {
    days: sorted(days.values()),
    vitals: sorted(vitals.values()),
    workouts: sorted(workouts.values()),
  };
}
