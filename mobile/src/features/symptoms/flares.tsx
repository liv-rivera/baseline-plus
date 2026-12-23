import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import { monthDay } from '@/lib/dates';
import type { Flare, Flares as FlareResult, Insights } from '@/lib/types';

import { WebLink } from './web-link';

const LATEST = 5;
/** Enough finished flares for "they've usually lasted" to mean something. */
const MIN_FOR_USUAL = 3;
const dayCount = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** Whether a flare is going on, the past ones, and whether anything reliably came before them. */
export function Flares({ result, insights }: { result: FlareResult; insights: Insights }) {
  const { asOf, tracksCrashes, needs, evidence } = insights;
  if (result.status === 'collecting')
    return (
      <AppText tone="muted">
        This starts once a symptom has {needs.usualDays} answers to compare with, or when you mark a flare in your
        check-in.
      </AppText>
    );
  const { flares, usualLength, earlySigns } = result;
  const current = flares.find((f) => f.ongoing);
  const past = flares.filter((f) => !f.ongoing);
  return (
    <>
      {current ? (
        <>
          <AppText variant="label">
            {current.marked ? 'In a flare' : 'Harder than usual'} since {monthDay(current.start)}
          </AppText>
          {current.fields.length ? <AppText>{current.fields.slice(0, 3).join(', ')} changed most.</AppText> : null}
          {usualLength !== null && past.length >= MIN_FOR_USUAL ? (
            <AppText>Your past flares lasted about {dayCount(Math.round(usualLength))}.</AppText>
          ) : null}
        </>
      ) : asOf ? (
        <AppText variant="label">No flare as of {monthDay(asOf)}</AppText>
      ) : null}
      {past.slice(0, LATEST).map((flare, index) => (
        <Past key={flare.start} flare={flare} showTraining={!tracksCrashes} divided={index > 0} />
      ))}
      <View style={earlySigns.status === 'tested' && earlySigns.now ? styles.signs : null}>
        <AppText variant="small">{earlySigns.text}</AppText>
      </View>
      <AppText variant="small" tone="muted">
        A flare here is one you marked, or a run of days that were clearly worse than your own usual.
        {tracksCrashes
          ? ' If you have ME/CFS, or crashes after activity, NICE guidance is to stay within your energy limits.'
          : ''}
      </AppText>
      {evidence.flares?.[0] ? <WebLink path={evidence.flares[0].link} label="The research behind this" /> : null}
    </>
  );
}

function Past({ flare, showTraining, divided }: { flare: Flare; showTraining: boolean; divided: boolean }) {
  const { start, end, days, marked, fields, trainedDays } = flare;
  const more = [
    `${dayCount(days)}, ${marked ? 'marked by you' : 'found from your scores'}.`,
    fields.length ? `${fields.slice(0, 3).join(', ')} changed most.` : '',
    showTraining && trainedDays > 0 ? `You trained on ${trainedDays} of them.` : '',
  ].filter(Boolean);
  return (
    <View accessible style={[styles.flare, divided && styles.divider]}>
      <AppText variant="label">{start === end ? monthDay(start) : `${monthDay(start)} to ${monthDay(end)}`}</AppText>
      <AppText variant="small" tone="muted">
        {more.join(' ')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flare: {
    gap: Spacing.half,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three - Spacing.one,
  },
  signs: {
    padding: Spacing.three,
    borderRadius: 8,
    backgroundColor: Colors.surfaceMuted,
  },
});
