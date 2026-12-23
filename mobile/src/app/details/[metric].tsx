import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Colors, MetricColors, Spacing } from '@/constants/theme';
import { HistoryChart } from '@/features/details/history-chart';
import { detailDays, isMetricKey, median, METRIC_KEYS, METRICS, type DetailDay, type MetricKey } from '@/features/details/metrics';
import { monthDay, shortDay } from '@/lib/dates';
import type { Records } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

const RANGES = [
  { value: 14, label: '2 weeks' },
  { value: 42, label: '6 weeks' },
  { value: 90, label: '3 months' },
] as const;

const METRIC_OPTIONS = METRIC_KEYS.map((value) => ({ value, label: METRICS[value].label }));

/** Days listed before "Show more days". */
const PAGE = 14;

export default function DetailsScreen() {
  const params = useLocalSearchParams<{ metric: string }>();
  const metric = isMetricKey(params.metric) ? params.metric : 'steps';
  const router = useRouter();
  const [range, setRange] = useState<number>(42);
  const { data, error, load } = useCached<Records>('/api/metrics');
  const { title, description } = METRICS[metric];

  return (
    <Screen title={title} underBar>
      <AppText tone="muted">{description}</AppText>
      <Segmented
        label="Metric"
        options={METRIC_OPTIONS}
        value={metric}
        onChange={(next) => router.setParams({ metric: next })}
      />
      {data ? (
        <>
          {error ? (
            <AppText tone="warn" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <History key={`${metric}-${range}`} metric={metric} range={range} onRange={setRange} records={data.metrics} />
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}

function History({
  metric,
  range,
  onRange,
  records,
}: {
  metric: MetricKey;
  range: number;
  onRange: (days: number) => void;
  records: Records['metrics'];
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const { title, format, minutes } = METRICS[metric];
  const window = detailDays(records, metric, range);
  const days = window?.days ?? [];
  const day = days.find((d) => d.date === picked) ?? days[days.length - 1];
  const middle = median(days.map((d) => d.total));

  return (
    <>
      <Card>
        <Segmented label="Range" options={RANGES} value={range} onChange={onRange} />
        {window && day && middle !== null ? (
          <>
            <View style={styles.reading} accessibilityLiveRegion="polite">
              <AppText variant="small" tone="muted">
                {shortDay(day.date)}
              </AppText>
              <AppText variant="heading" style={styles.value}>
                {format(day.total)}
              </AppText>
            </View>
            <HistoryChart
              days={days}
              from={window.from}
              to={window.to}
              color={MetricColors[metric].main}
              inMinutes={minutes}
              selected={day.date}
              onSelect={setPicked}
              accessibilityLabel={`${title} from ${monthDay(window.from)} to ${monthDay(window.to)}. Each day is listed below.`}
            />
            <AppText variant="small" tone="muted">
              Your middle day was {format(Math.round(middle))}, from {days.length} recorded{' '}
              {days.length === 1 ? 'day' : 'days'}. Touch the chart to read a day.
            </AppText>
          </>
        ) : (
          <AppText tone="muted">Nothing recorded in this range.</AppText>
        )}
      </Card>
      {days.length ? <DayList metric={metric} days={days} /> : null}
    </>
  );
}

/** Every day in the range, newest first, with what made up its total. */
function DayList({ metric, days }: { metric: MetricKey; days: DetailDay[] }) {
  const [shown, setShown] = useState(PAGE);
  const { entries, format } = METRICS[metric];
  const newestFirst = [...days].reverse();
  const count = days.reduce((sum, day) => sum + day.entries.length, 0);
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {count ? entries : 'Day by day'}
      </AppText>
      {count ? null : (
        <AppText variant="small" tone="muted">
          These days came as totals, without a breakdown.
        </AppText>
      )}
      {newestFirst.slice(0, shown).map((day, index) => (
        <View key={day.date} style={[styles.day, index > 0 && styles.divider]}>
          <Row name={shortDay(day.date)} value={format(day.total)} strong />
          {day.entries.map((entry) => (
            <Row key={entry.id} name={entry.name} detail={entry.detail} value={format(entry.value)} />
          ))}
        </View>
      ))}
      {newestFirst.length > shown ? (
        <Button variant="secondary" label="Show more days" onPress={() => setShown(shown + PAGE)} />
      ) : null}
    </Card>
  );
}

function Row({ name, detail, value, strong }: { name: string; detail?: string; value: string; strong?: boolean }) {
  return (
    <View accessible style={styles.row}>
      <View style={styles.name}>
        <AppText variant={strong ? 'label' : 'small'}>{name}</AppText>
        {detail ? (
          <AppText variant="small" tone="muted">
            {detail}
          </AppText>
        ) : null}
      </View>
      <AppText variant={strong ? 'label' : 'small'} style={styles.number}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  reading: {
    marginTop: Spacing.two,
  },
  value: {
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
  day: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  name: {
    flex: 1,
  },
  number: {
    fontVariant: ['tabular-nums'],
  },
});
