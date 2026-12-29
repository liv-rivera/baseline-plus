import type { CheckInProgress, Connections, TodaySummary } from '@/lib/types';

/**
 * Whether the account is empty: no health data, no check-ins and nothing connected. Only then
 * does Today bring up connecting a device. Anything that hasn't loaded yet counts as no.
 */
export function nothingYet(
  summary: Pick<TodaySummary, 'latestMetricsDate' | 'vitals' | 'checkIn'> | null,
  progress: Pick<CheckInProgress, 'checkIns'> | null,
  connections: Connections | null,
  /** Null on a device without Apple Health. */
  healthPhase: 'idle' | 'off' | 'on' | null
): boolean {
  if (!summary || !progress || !connections) return false;
  const { hrv, restingHeartRate, sleepMinutes } = summary.vitals;
  return (
    !summary.latestMetricsDate &&
    !hrv &&
    !restingHeartRate &&
    !sleepMinutes &&
    !summary.checkIn &&
    progress.checkIns === 0 &&
    connections.connections.length === 0 &&
    (healthPhase === null || healthPhase === 'off')
  );
}
