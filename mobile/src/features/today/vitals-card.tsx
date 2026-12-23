import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatMetric, READING_STATUS } from '@/lib/format';
import type { Metric, TodaySummary, VitalReading } from '@/lib/types';

import { VITALS } from './headline';

const METRICS: Record<(typeof VITALS)[number]['key'], Metric> = {
  hrv: 'hrv',
  restingHeartRate: 'resting_heart_rate',
  sleepMinutes: 'sleep_duration',
};

/** HRV, resting heart rate and sleep, each against the person's own usual range. */
export function VitalsCard({ vitals }: { vitals: TodaySummary['vitals'] }) {
  const router = useRouter();
  const shown = VITALS.filter(({ key }) => vitals[key]);
  if (!shown.length) return null;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Your body today
      </AppText>
      {shown.map(({ key, name }, index) => (
        <Row key={key} name={name} metric={METRICS[key]} reading={vitals[key]!} divided={index > 0} />
      ))}
      <Button variant="secondary" label="See them over time" onPress={() => router.navigate('/trends')} />
    </Card>
  );
}

function Row({
  name,
  metric,
  reading,
  divided,
}: {
  name: string;
  metric: Metric;
  reading: VitalReading;
  divided: boolean;
}) {
  const { value, status, low, high } = reading;
  const outside = status === 'above' || status === 'below';
  const range =
    low !== null && high !== null
      ? `Your usual: ${formatMetric(metric, low)} to ${formatMetric(metric, high)}`
      : null;
  return (
    <View
      accessible
      accessibilityLabel={[name, formatMetric(metric, value), READING_STATUS[status], range].filter(Boolean).join(', ')}
      style={[styles.row, divided && styles.divider]}>
      <View style={styles.line}>
        <AppText variant="label">{name}</AppText>
        <AppText variant="heading">{formatMetric(metric, value)}</AppText>
      </View>
      {low !== null && high !== null ? <RangeBar value={value} low={low} high={high} outside={outside} /> : null}
      <View style={styles.line}>
        <AppText variant="small" style={outside ? styles.outside : styles.usual}>
          {READING_STATUS[status]}
        </AppText>
        {range ? (
          <AppText variant="small" tone="muted">
            {range.replace('Your usual: ', 'Usual ')}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

/** The usual range is the shaded middle half of the bar; the dot is today. */
function RangeBar({ value, low, high, outside }: { value: number; low: number; high: number; outside: boolean }) {
  const span = high - low || 1;
  const share = Math.max(0.02, Math.min(0.98, 0.25 + ((value - low) / span) * 0.5));
  return (
    <View style={styles.bar}>
      <View style={styles.band} />
      <View style={[styles.dot, { left: `${share * 100}%` }, outside && styles.dotOutside]} />
    </View>
  );
}

const DOT = 14;

const styles = StyleSheet.create({
  row: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three,
  },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: Spacing.three,
  },
  usual: {
    color: Colors.good,
    fontWeight: '600',
  },
  outside: {
    color: Colors.steady,
    fontWeight: '600',
  },
  bar: {
    height: 8,
    marginVertical: Spacing.one,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  band: {
    position: 'absolute',
    left: '25%',
    width: '50%',
    height: '100%',
    borderRadius: Radius.pill,
    backgroundColor: '#bcd8c6',
  },
  dot: {
    position: 'absolute',
    top: (8 - DOT) / 2,
    width: DOT,
    height: DOT,
    marginLeft: -DOT / 2,
    borderRadius: DOT / 2,
    borderWidth: 2,
    borderColor: Colors.surface,
    backgroundColor: Colors.accent,
  },
  dotOutside: {
    backgroundColor: Colors.steady,
  },
});
