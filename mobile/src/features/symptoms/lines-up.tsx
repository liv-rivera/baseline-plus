import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import type { Insights } from '@/lib/types';

import { signed } from './symptom-rows';
import { WebLink } from './web-link';

/** Where symptoms move together with sleep, HRV or resting heart rate. */
export function LinesUp({ insights: { linesUp, needs, evidence } }: { insights: Insights }) {
  if (linesUp.status === 'collecting')
    return (
      <AppText tone="muted">
        Comparisons start after {needs.checkInDays} days of check-ins. You have {linesUp.days} so far.
      </AppText>
    );
  if (!linesUp.insights.length)
    return (
      <AppText tone="muted">
        Nothing stands out across {linesUp.days} days of check-ins. Your symptoms didn’t clearly move with sleep, HRV or
        resting heart rate.
      </AppText>
    );
  return (
    <>
      {linesUp.insights.map(({ factor, field, text, groups }, index) => {
        const widest = Math.max(...groups.map((g) => Math.abs(g.average)));
        return (
          <View key={factor + field} style={[styles.finding, index > 0 && styles.divider]}>
            <AppText>{text}</AppText>
            {groups.map(({ label, average, days }) => (
              <View key={label} accessible style={styles.group}>
                <AppText variant="small" tone="muted">
                  {label} ({days} days)
                </AppText>
                <View style={styles.line}>
                  <View style={styles.space}>
                    {/* Hollow for down, so direction doesn't rest on the sign alone. */}
                    <View
                      style={[
                        styles.bar,
                        average < 0 && styles.down,
                        { width: `${widest ? (Math.abs(average) / widest) * 100 : 0}%` },
                      ]}
                    />
                  </View>
                  <AppText variant="small" style={styles.value}>
                    {signed(average)}
                  </AppText>
                </View>
              </View>
            ))}
          </View>
        );
      })}
      <AppText variant="small" tone="muted">
        From your last 90 days, and checked against luck. This shows what happened together, not what caused it. A flare
        can change your symptoms, sleep and training all at once.
      </AppText>
      {evidence.linesUp[0] ? <WebLink path={evidence.linesUp[0].link} label="The research behind this" /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  finding: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three,
  },
  group: {
    gap: Spacing.half,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  space: {
    flex: 1,
  },
  bar: {
    minWidth: 2,
    height: 10,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    borderWidth: 2,
    borderColor: Colors.accent,
    backgroundColor: Colors.accent,
  },
  down: {
    backgroundColor: 'transparent',
  },
  value: {
    width: 36,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
