import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import { shortDay } from '@/lib/dates';
import type { Insights, SessionOutcome } from '@/lib/types';

import { WebLink } from './web-link';

const NICE_GUIDANCE = 'https://www.nice.org.uk/guidance/ng206/chapter/Recommendations';
const LATEST = 10;

/** Past sessions by size, with how often symptoms went up, then the latest ones in turn. */
export function Sessions({ insights }: { insights: Insights }) {
  const { afterTraining, tracksCrashes, needs } = insights;
  const { groups, sessions, basis } = afterTraining;
  if (!sessions.length)
    return (
      <AppText tone="muted">
        Sessions show up here once you have check-ins from a few days before and the 2 days after them.
      </AppText>
    );
  return (
    <>
      <AppText variant="small" tone="muted">
        How often your symptoms went up within 2 days.
        {basis === 'effort' ? ' Harder means above your middle session by minutes × effort.' : ''} Soreness isn’t counted,
        because 2 or 3 days of it is normal.
      </AppText>
      {groups.length ? (
        <View style={styles.groups}>
          {groups.map(({ label, days, up }) => (
            <View key={label} accessible accessibilityLabel={`${label}: ${up} of ${days} days`} style={styles.group}>
              <View style={styles.line}>
                <AppText variant="label">{label}</AppText>
                <AppText variant="small" style={styles.number}>
                  {up} of {days} days
                </AppText>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(up / days) * 100}%` }]} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <AppText tone="muted">Groups by session size appear after {needs.sessionsPerGroup} sessions of each.</AppText>
      )}
      <AppText variant="small" tone="muted">
        {tracksCrashes
          ? 'This looks back. It isn’t a safe amount to aim for. If you have ME/CFS, or crashes after activity, NICE guidance is to stay within your energy limits.'
          : 'This looks back at what you’ve done. It isn’t a target, and a flare can start for reasons that have nothing to do with training.'}
      </AppText>
      {tracksCrashes ? <WebLink path={NICE_GUIDANCE} label="Read the NICE guidance" /> : null}
      <AppText variant="label" accessibilityRole="header" style={styles.latest}>
        Latest sessions
      </AppText>
      {sessions.slice(0, LATEST).map((session, index) => (
        <Session key={session.date} session={session} showEffort={basis === 'effort'} divided={index > 0} />
      ))}
    </>
  );
}

function Session({ session, showEffort, divided }: { session: SessionOutcome; showEffort: boolean; divided: boolean }) {
  const { date, name, minutes, effort, result, fields, settledAfter } = session;
  const up = result === 'up';
  const more = [
    fields.length ? `${fields.slice(0, 3).join(', ')}.` : '',
    settledAfter === null ? '' : `Back to usual after ${settledAfter} days.`,
  ].filter(Boolean);
  return (
    <View accessible style={[styles.session, divided && styles.divider]}>
      <View style={styles.line}>
        <AppText variant="label" style={styles.name}>
          {name}
        </AppText>
        <AppText variant="small" tone={up ? 'warn' : 'muted'} style={styles.result}>
          {up ? 'Symptoms went up' : 'No rise'}
        </AppText>
      </View>
      <AppText variant="small" tone="muted">
        {shortDay(date)} · {minutes} min{showEffort && effort !== null ? ` · effort ${effort}` : ''}
      </AppText>
      {up && more.length ? <AppText variant="small">{more.join(' ')}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: {
    gap: Spacing.three,
    marginVertical: Spacing.two,
  },
  group: {
    gap: 6,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  number: {
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 12,
    borderRadius: 4,
    backgroundColor: Colors.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.ink,
  },
  latest: {
    marginTop: Spacing.two,
  },
  session: {
    gap: Spacing.half,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three - Spacing.one,
  },
  name: {
    flex: 1,
  },
  result: {
    fontWeight: '600',
  },
});
