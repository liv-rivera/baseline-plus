import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Colors, Spacing } from '@/constants/theme';
import { ConnectHealthCard } from '@/features/health/health-card';
import { useHealth } from '@/features/health/health-provider';
import { OpeningCard, OpeningRise } from '@/features/opening/opening';
import { PatternsCard } from '@/features/progress/patterns-card';
import { useProgress } from '@/features/progress/use-progress';
import { todayHeadline } from '@/features/today/headline';
import { ScoreRing } from '@/features/today/score-ring';
import { useToday } from '@/features/today/use-today';
import { VitalsCard } from '@/features/today/vitals-card';
import { longDay } from '@/lib/dates';
import { formatDuration, formatNumber } from '@/lib/format';
import type { TodaySummary } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

export default function TodayScreen() {
  const date = useLocalDay();
  const { summary, error, load } = useToday(date);
  const { progress, load: loadProgress } = useProgress(date);
  const [refreshing, setRefreshing] = useState(false);
  const { sync, state: health } = useHealth();
  const refresh = async () => {
    setRefreshing(true);
    await sync?.sync({ force: true });
    await Promise.all([load(), loadProgress()]);
    setRefreshing(false);
  };
  // New numbers from Apple Health show up as soon as they're saved.
  const lastSyncedAt = health?.lastSyncedAt ?? null;
  const shownSync = useRef(lastSyncedAt);
  useEffect(() => {
    if (lastSyncedAt === shownSync.current) return;
    shownSync.current = lastSyncedAt;
    void load();
    void loadProgress();
  }, [lastSyncedAt, load, loadProgress]);

  return (
    <Screen
      title="Today"
      subtitle={longDay(date)}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.accent} />
      }>
      {summary ? (
        <>
          {error ? (
            <AppText tone="warn" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <OpeningCard>
            <Hero summary={summary} />
          </OpeningCard>
          <OpeningRise style={styles.rest}>
            <CheckInCard summary={summary} note={progress?.note?.text ?? null} />
            {/* "Nothing stands out" is worth saying after a check-in, but not every time the app opens. */}
            {progress && (progress.patterns.status === 'collecting' || progress.patterns.found.length) ? (
              <PatternsCard progress={progress} />
            ) : null}
            <ConnectHealthCard />
            <VitalsCard vitals={summary.vitals} />
            <Totals metrics={summary.metrics} />
          </OpeningRise>
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}

function Hero({ summary }: { summary: TodaySummary }) {
  const { title, detail } = todayHeadline(summary);
  const { score } = summary.readiness;
  return (
    <Card tone="brand" style={styles.hero}>
      <View style={styles.heroText}>
        <AppText variant="title" tone="brandInk">
          {title}
        </AppText>
        <AppText tone="brandInk" style={styles.dim}>
          {detail}
        </AppText>
      </View>
      {score !== null ? <ScoreRing score={score} /> : null}
    </Card>
  );
}

function CheckInCard({
  summary: { checkIn, prompts },
  note,
}: {
  summary: TodaySummary;
  note: string | null;
}) {
  const router = useRouter();
  const question = prompts.find((prompt) => !checkIn?.answers[prompt.fieldId]);
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {checkIn ? 'Your check-in' : 'How are you today?'}
      </AppText>
      {checkIn ? (
        <AppText>{checkIn.summary ?? 'Notes saved.'}</AppText>
      ) : (
        <AppText tone="muted">A few taps. Answer what you like and skip the rest.</AppText>
      )}
      {checkIn && note ? <AppText tone="accent">{note}</AppText> : null}
      {question ? <AppText tone="muted">{question.text}</AppText> : null}
      <View style={styles.action}>
        <Button
          variant={checkIn ? 'secondary' : 'primary'}
          label={checkIn ? 'Change or add to it' : 'Check in'}
          onPress={() => router.navigate('/check-in')}
        />
      </View>
    </Card>
  );
}

function Totals({ metrics }: { metrics: TodaySummary['metrics'] }) {
  if (!metrics) return null;
  const totals = [
    { label: 'Steps', value: metrics.steps === null ? null : formatNumber(metrics.steps) },
    { label: 'Move', value: metrics.moveCalories === null ? null : `${formatNumber(metrics.moveCalories)} kcal` },
    { label: 'Breathwork', value: metrics.breatheMinutes ? formatDuration(metrics.breatheMinutes) : null },
  ].filter((total) => total.value !== null);
  if (!totals.length) return null;
  return (
    <View style={styles.totals}>
      {totals.map(({ label, value }) => (
        <Card key={label} style={styles.total}>
          <AppText variant="small" tone="muted">
            {label}
          </AppText>
          <AppText variant="heading">{value}</AppText>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rest: {
    gap: Spacing.three,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  heroText: {
    flex: 1,
    gap: Spacing.two,
  },
  dim: {
    opacity: 0.85,
  },
  action: {
    marginTop: Spacing.two,
  },
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  total: {
    flexGrow: 1,
    flexBasis: 100,
    gap: Spacing.one,
  },
});
