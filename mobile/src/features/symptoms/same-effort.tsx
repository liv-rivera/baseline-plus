import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import { monthDay } from '@/lib/dates';
import type { Insights, SameEffort as SameEffortResult } from '@/lib/types';

import { WebLink } from './web-link';

const SHOWN = 5;

/** Workouts in a flare next to the person's own at a similar pace on other days, by heart rate. */
export function SameEffort({ result, insights }: { result: SameEffortResult; insights: Insights }) {
  if (!result.groups.length)
    return (
      <AppText tone="muted">
        Nothing to compare. This looks at runs, rides, walks and swims from Apple Health that have a distance and a
        heart rate, if you happened to do some in a flare. It can stay empty.
      </AppText>
    );
  const link = insights.evidence.sameEffort?.[0]?.link;
  return (
    <>
      {result.groups.map((group) => (
        <Group key={group.label} group={group} />
      ))}
      <AppText variant="small" tone="muted">
        Each one is compared with your own of a similar pace and length within two months, outside a flare. Heat, hills
        and medication change heart rate too, so this shows what was different, not why.
        {insights.tracksCrashes
          ? ' If you have ME/CFS, or crashes after activity, NICE guidance is to stay within your energy limits.'
          : ''}
      </AppText>
      {link ? <WebLink path={link} label="The research behind this" /> : null}
    </>
  );
}

function Group({ group: { label, text, flares, workouts } }: { group: SameEffortResult['groups'][number] }) {
  return (
    <View style={styles.group}>
      <AppText variant="label" accessibilityRole="header">
        {label}
      </AppText>
      <AppText>{text}</AppText>
      <AppText variant="small" tone="muted">
        Based on {workouts.length} {label.toLowerCase()} in {flares} flares.
        {workouts.length > SHOWN ? ` The latest ${SHOWN}:` : ''}
      </AppText>
      {workouts.slice(0, SHOWN).map(({ date, name, minutes, heartRate, usual, similar }, index) => (
        <View key={`${date} ${index}`} accessible style={[styles.workout, index > 0 && styles.divider]}>
          <AppText variant="label">
            {name}: {Math.round(heartRate)} bpm
          </AppText>
          <AppText variant="small" tone="muted">
            {monthDay(date)}, {minutes} min. {Math.round(usual)} bpm over {similar} similar ones.
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.one,
  },
  workout: {
    gap: Spacing.half,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
});
