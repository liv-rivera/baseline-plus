import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Colors, TrendColors } from '@/constants/theme';
import { HistoryChart } from '@/features/details/history-chart';
import { median } from '@/features/details/metrics';
import { monthDay, shortDay } from '@/lib/dates';
import { formatMetric, READING_STATUS } from '@/lib/format';
import type { Metric } from '@/lib/types';

import { statusOf, trend, usualOn, type Reading } from './trends';

type Props = {
  metric: Metric;
  name: string;
  steps: readonly number[];
  all: Reading[];
  window: { from: string; to: string };
  /** The day picked on any of the charts, or null before the first touch. */
  picked: string | null;
  onPick: (date: string) => void;
};

/** One reading over time, against the person's own usual range on each day. */
export function TrendCard({ metric, name, steps, all, window, picked, onPick }: Props) {
  const { days, usual } = trend(all, window);
  const middle = median(days.map((d) => d.value));
  if (middle === null)
    return (
      <Card>
        <Title>{name}</Title>
        <AppText tone="muted">
          {metric === 'sleep_duration'
            ? 'No sleep in this range. It comes from Apple Health, Garmin or Oura.'
            : 'Nothing recorded in this range.'}
        </AppText>
      </Card>
    );
  const date = picked ?? days[days.length - 1].date;
  return (
    <Card>
      <Title>{name}</Title>
      <DayReading metric={metric} all={all} date={date} />
      <HistoryChart
        days={days.map((d) => ({ date: d.date, total: d.value }))}
        usual={usual}
        fitSteps={steps}
        from={window.from}
        to={window.to}
        color={TrendColors[metric]}
        inMinutes={metric === 'sleep_duration'}
        selected={date}
        onSelect={onPick}
        accessibilityLabel={`${name} from ${monthDay(window.from)} to ${monthDay(window.to)}. Each day is listed below.`}
      />
      <AppText variant="small" tone="muted">
        Your middle day was {formatMetric(metric, middle)}, from {days.length} {days.length === 1 ? 'day' : 'days'}.
      </AppText>
    </Card>
  );
}

function Title({ children }: { children: string }) {
  return (
    <AppText variant="heading" accessibilityRole="header">
      {children}
    </AppText>
  );
}

function DayReading({ metric, all, date }: { metric: Metric; all: Reading[]; date: string }) {
  const value = all.find((d) => d.date === date)?.value;
  const usual = usualOn(all, date);
  const status = value === undefined ? null : statusOf(value, usual);
  const outside = status === 'above' || status === 'below';
  return (
    <View accessibilityLiveRegion="polite">
      <AppText variant="small" tone="muted">
        {shortDay(date)}
      </AppText>
      <AppText variant="heading" tone={value === undefined ? 'muted' : 'ink'} style={styles.value}>
        {value === undefined ? 'No reading' : formatMetric(metric, value)}
      </AppText>
      {/* Both lines keep their place on days without a reading, so the chart doesn't jump under a finger. */}
      <AppText
        variant="small"
        tone="muted"
        style={status === null || status === 'unknown' ? null : outside ? styles.outside : styles.usual}>
        {status ? READING_STATUS[status] : ' '}
      </AppText>
      <AppText variant="small" tone="muted">
        {usual ? `Usual ${formatMetric(metric, usual.low)} to ${formatMetric(metric, usual.high)}` : ' '}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  value: {
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
  usual: {
    color: Colors.good,
    fontWeight: '600',
  },
  outside: {
    color: Colors.steady,
    fontWeight: '600',
  },
});
