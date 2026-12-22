import type { CheckInProgress, Patterns } from '../../lib/types.ts';

const checkIns = (n: number) => `${n} more ${n === 1 ? 'check-in' : 'check-ins'}`;
const SOURCES = 'sleep or heart readings, from Apple Health, Garmin or Oura';

/** What the patterns card says before there is a pattern to show. */
export function patternsText({ note, patterns }: Pick<CheckInProgress, 'note' | 'patterns'>): {
  title: string;
  detail: string;
  hint: string | null;
} {
  const { status, days, needsDays, windowDays, dateCounts, readingDays, needsReadingDays } = patterns;
  if (status === 'collecting')
    return {
      title: `${checkIns(Math.max(1, needsDays - days))} until we can look for patterns`,
      detail: `${days} of ${needsDays} days, counted over the last ${windowDays}. They don't have to be in a row.`,
      hint:
        note && !dateCounts
          ? 'This check-in joins the count once you answer a 1 to 5 question, like Energy.'
          : readingDays === 0
            ? `Patterns compare how you feel with ${SOURCES}. None are in yet.`
            : null,
    };
  if (readingDays < needsReadingDays)
    return {
      title: 'You have enough check-ins',
      detail: `Patterns also need ${needsReadingDays} days with ${SOURCES}. You have ${readingDays} so far.`,
      hint: null,
    };
  return {
    title: 'No clear patterns yet',
    detail: `We compared ${days} days with your sleep and heart readings, and nothing stands out. We look again after every check-in.`,
    hint: null,
  };
}

/** A name for each pattern that stays the same while its numbers move. */
export const patternKeys = (found: Patterns['found']) => found.map((p) => `${p.factor}:${p.field}`);

const KEEP = 30;

/** Which patterns this phone hasn't shown before, and the list to remember next. */
export function compareWithSeen(keys: string[], seen: string[]) {
  return {
    fresh: keys.filter((key) => !seen.includes(key)),
    remember: [...new Set([...keys, ...seen])].slice(0, KEEP),
  };
}
