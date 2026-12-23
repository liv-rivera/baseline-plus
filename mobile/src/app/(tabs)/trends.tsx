import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Colors, Spacing } from '@/constants/theme';
import { METRIC_KEYS, METRICS } from '@/features/details/metrics';
import { RANGES } from '@/features/details/ranges';
import { TrendCard } from '@/features/trends/trend-card';
import { TrendDays } from '@/features/trends/trend-days';
import { readings, TRENDS, trendWindow } from '@/features/trends/trends';
import type { Records } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

/** HRV, resting heart rate and sleep over time. Touching one chart reads the same day on all three. */
export default function TrendsScreen() {
  const { data, error, load } = useCached<Records>('/api/metrics');
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };
  return (
    <Screen
      title="Trends"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.accent} />}>
      {data ? (
        <>
          {error ? (
            <AppText tone="warn" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <Readings records={data} />
          <DailyTotals />
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}

function Readings({ records }: { records: Records }) {
  const [range, setRange] = useState<number>(42);
  const [picked, setPicked] = useState<string | null>(null);
  const all = readings(records);
  const window = trendWindow(all, range);
  if (!window)
    return (
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          No readings yet
        </AppText>
        <AppText tone="muted">
          HRV, resting heart rate and sleep show up here once your health data is in. Connect Apple Health on Today, or
          Garmin and Oura on the website.
        </AppText>
      </Card>
    );
  const shown = picked && picked >= window.from && picked <= window.to ? picked : null;
  return (
    <>
      <Segmented label="Range" options={RANGES} value={range} onChange={setRange} />
      <AppText variant="small" tone="muted">
        Touch a chart to read a day on all of them. The shaded band is what was usual for you at the time: the middle 80%
        of the 28 days before. It starts once 14 of them have a reading.
      </AppText>
      {TRENDS.map((item) => (
        <TrendCard
          key={item.metric}
          {...item}
          all={all[item.metric]}
          window={window}
          picked={shown}
          onPick={setPicked}
        />
      ))}
      <TrendDays key={range} all={all} window={window} />
    </>
  );
}

/** The other things with a history. Their pages also open from Today. */
function DailyTotals() {
  const router = useRouter();
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Daily totals
      </AppText>
      {METRIC_KEYS.map((metric, index) => (
        <Pressable
          key={metric}
          accessibilityRole="button"
          accessibilityHint="Opens its history"
          onPress={() => router.push({ pathname: '/details/[metric]', params: { metric } })}
          style={({ pressed }) => [styles.link, index > 0 && styles.divider, pressed && styles.pressed]}>
          <AppText variant="label">{METRICS[metric].label}</AppText>
          <AppText tone="muted" aria-hidden>
            ›
          </AppText>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: Spacing.three,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  pressed: {
    opacity: 0.6,
  },
});
