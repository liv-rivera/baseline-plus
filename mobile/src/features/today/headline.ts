import { shortDay } from '../../lib/dates.ts';
import type { TodaySummary, VitalReading } from '../../lib/types.ts';

export type Headline = { tone: 'good' | 'steady' | 'low' | 'none'; title: string; detail: string };

export const VITALS = [
  { key: 'hrv', name: 'HRV' },
  { key: 'restingHeartRate', name: 'Resting heart rate' },
  { key: 'sleepMinutes', name: 'Sleep' },
] as const;

const listed = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

const sentence = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}.`;

/** "HRV" keeps its capitals mid-sentence, the others don't. */
const midSentence = (name: string) => (name === 'HRV' ? name : name.toLowerCase());

/**
 * The line at the top of Today. The server's line wins when it has something to say:
 * a readiness score, or symptoms that are up. Apple Health has no readiness score, so
 * without one this says how the day's readings compare with the person's own usual range.
 * It states what was measured and never what to do about it.
 */
export function todayHeadline({ readiness, vitals, latestMetricsDate }: Pick<TodaySummary, 'readiness' | 'vitals' | 'latestMetricsDate'>): Headline {
  if (readiness.tone !== 'none')
    return { tone: readiness.tone, title: readiness.headline, detail: readiness.detail };

  const readings = VITALS.flatMap(({ key, name }) => {
    const reading: VitalReading | null = vitals[key];
    return reading ? [{ name: midSentence(name), status: reading.status }] : [];
  });
  if (!readings.length)
    return {
      tone: 'none',
      title: 'No readings yet today',
      detail: latestMetricsDate
        ? `Your newest data is from ${shortDay(latestMetricsDate)}.`
        : 'HRV, resting heart rate and sleep show up here once your health data is in.',
    };

  const outside = readings.filter((r) => r.status === 'above' || r.status === 'below');
  if (outside.length)
    return {
      tone: 'steady',
      title: outside.length === 1 ? 'One reading is unusual' : `${outside.length === 2 ? 'Two' : 'Three'} readings are unusual`,
      detail: sentence(
        listed(
          (['below', 'above'] as const).flatMap((status) => {
            const names = outside.filter((r) => r.status === status).map((r) => r.name);
            if (!names.length) return [];
            const verb = names.length === 1 ? 'is' : 'are';
            return [`${listed(names)} ${verb} ${status === 'above' ? 'higher' : 'lower'} than usual`];
          })
        )
      ),
    };

  const usual = readings.filter((r) => r.status === 'usual');
  if (usual.length)
    return {
      tone: 'good',
      title: 'In your usual range',
      detail: sentence(
        `${listed(usual.map((r) => r.name))} ${usual.length === 1 ? 'is' : 'are'} where ${usual.length === 1 ? 'it' : 'they'} normally ${usual.length === 1 ? 'sits' : 'sit'} for you`
      ),
    };
  return {
    tone: 'none',
    title: 'Learning your usual range',
    detail: 'It takes 14 days of readings before a day can be compared with your usual.',
  };
}
