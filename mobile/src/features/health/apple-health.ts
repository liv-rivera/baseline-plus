import {
  AuthorizationRequestStatus,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryCategorySamples,
  queryQuantitySamples,
  queryStatisticsCollectionForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
  WorkoutActivityType,
  type WorkoutProxyTyped,
} from '@kingstinct/react-native-healthkit';

import { addDays } from '@/lib/dates';

import { deviceLabel, summarize, type HealthBatch, type Span } from './summarize';

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned';
const HRV = 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN';
const RESTING_HEART_RATE = 'HKQuantityTypeIdentifierRestingHeartRate';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
const MINDFUL = 'HKCategoryTypeIdentifierMindfulSession';
const HIGH_HEART_RATE = 'HKCategoryTypeIdentifierHighHeartRateEvent';

const HEART_RATE = 'HKQuantityTypeIdentifierHeartRate';
const DISTANCES = [
  'HKQuantityTypeIdentifierDistanceWalkingRunning',
  'HKQuantityTypeIdentifierDistanceCycling',
  'HKQuantityTypeIdentifierDistanceSwimming',
] as const;

const FIRST_TYPES = [
  STEPS,
  ENERGY,
  HRV,
  RESTING_HEART_RATE,
  SLEEP,
  MINDFUL,
  HIGH_HEART_RATE,
  'HKWorkoutTypeIdentifier',
] as const;
/** Read since workouts gained a heart rate and a distance. Someone who connected before that is asked once more. */
const ADDED_TYPES = [HEART_RATE, ...DISTANCES] as const;

// HKCategoryValueSleepAnalysis: asleep without a stage, core, deep and REM.
// In bed (0) and awake (2) don't count as sleep.
const ASLEEP = new Set<number>([1, 3, 4, 5]);

/** Whether this device has Apple Health at all. Android and the web preview don't. */
export const hasAppleHealth = () => isHealthDataAvailable();

/**
 * Shows Apple's permission sheet the first time. Apple never says which types were
 * turned off, so a refused type looks the same as one with no data.
 */
export const askForHealth = () =>
  requestAuthorization({ toRead: [...FIRST_TYPES, ...ADDED_TYPES] });

const neverAsked = async (toRead: readonly (typeof FIRST_TYPES | typeof ADDED_TYPES)[number][]) =>
  (await getRequestStatusForAuthorization({ toRead })) === AuthorizationRequestStatus.shouldRequest;

/**
 * Asks for the types added since this phone connected, and says whether it did. A phone that was
 * never asked for anything (the app was reinstalled) is left alone, so the sync turns off as before.
 */
export async function askForAddedHealth(): Promise<boolean> {
  if (!(await neverAsked(ADDED_TYPES)) || (await neverAsked(FIRST_TYPES))) return false;
  await askForHealth();
  return true;
}

/** A workout's average heart rate and distance. Either is left out when Health doesn't have it or won't say. */
async function effortOf(workout: WorkoutProxyTyped) {
  const heart = await workout.getStatistic(HEART_RATE, 'count/min').catch(() => undefined);
  let meters = workout.totalDistance?.quantity;
  for (const type of DISTANCES)
    meters ??= (await workout.getStatistic(type, 'm').catch(() => undefined))?.sumQuantity?.quantity;
  return { heartRate: heart?.averageQuantity?.quantity, meters };
}

type Sample = {
  startDate: Date;
  endDate: Date;
  sourceRevision: { source: { name: string }; productType?: string };
  device?: { model?: string };
};

const device = ({ sourceRevision, device: hardware }: Sample) =>
  deviceLabel(sourceRevision.source.name, sourceRevision.productType, hardware?.model);
const span = (sample: Sample): Span => ({
  start: sample.startDate,
  end: sample.endDate,
  device: device(sample),
});

const midnight = (day: string) => new Date(`${day}T00:00:00`);

/** Reads the days from `from` to `to`, both in the phone's own time zone. */
export async function readHealth(from: string, to: string): Promise<HealthBatch> {
  const start = midnight(from);
  const end = midnight(addDays(to, 1));
  const during = { filter: { date: { startDate: start, endDate: end } }, limit: 0 } as const;
  // The first night began the day before.
  const sleepFilter = { date: { startDate: midnight(addDays(from, -1)), endDate: end } };

  // Apple adds these up itself, counting a walk once when the iPhone and the Watch both saw it.
  const dailySums = async <T extends typeof STEPS | typeof ENERGY>(type: T, unit: 'count' | 'kcal') =>
    (
      await queryStatisticsCollectionForQuantity(type, ['cumulativeSum'], start, { day: 1 }, {
        filter: during.filter,
        unit,
      } as Parameters<typeof queryStatisticsCollectionForQuantity<T>>[4])
    ).flatMap(({ startDate, sumQuantity }) =>
      startDate && sumQuantity ? [{ start: startDate, value: sumQuantity.quantity }] : []
    );

  const [steps, energy, hrv, restingHeartRate, sleep, mindful, highHeartRate, workouts] =
    await Promise.all([
      dailySums(STEPS, 'count'),
      dailySums(ENERGY, 'kcal'),
      queryQuantitySamples(HRV, { ...during, unit: 'ms' }),
      queryQuantitySamples(RESTING_HEART_RATE, { ...during, unit: 'count/min' }),
      queryCategorySamples(SLEEP, { filter: sleepFilter, limit: 0 }),
      queryCategorySamples(MINDFUL, during),
      queryCategorySamples(HIGH_HEART_RATE, during),
      queryWorkoutSamples(during),
    ]);

  const reading = (sample: Sample & { quantity: number }) => ({
    start: sample.startDate,
    value: sample.quantity,
    device: device(sample),
  });
  return summarize(
    {
      steps,
      energy,
      asleep: sleep.filter(({ value }) => ASLEEP.has(value)).map(span),
      mindful: mindful.map(span),
      hrv: hrv.map(reading),
      restingHeartRate: restingHeartRate.map(reading),
      highHeartRate: highHeartRate.map(({ startDate }) => startDate),
      workouts: await Promise.all(
        workouts.map(async (workout) => ({
          ...span(workout),
          type: WorkoutActivityType[workout.workoutActivityType] ?? '',
          seconds: workout.duration.quantity,
          ...(await effortOf(workout)),
        }))
      ),
    },
    from,
    to
  );
}
