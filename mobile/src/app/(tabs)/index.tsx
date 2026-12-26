import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Colors, Spacing } from '@/constants/theme';
import { KEPT_ON_PHONE, useOutboxState } from '@/features/check-in/outbox-provider';
import { MetricCards } from '@/features/details/metric-cards';
import { ConnectOuraCard } from '@/features/devices/connect-oura-card';
import { useDeviceSync } from '@/features/devices/use-device-sync';
import { EventCard } from '@/features/events/event-card';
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

  // So do new days from Oura or Garmin.
  const reload = useCallback(() => {
    void load();
    void loadProgress();
  }, [load, loadProgress]);
  useDeviceSync(reload);

  // So does a check-in that had to wait for a connection.
  const { waiting, delivered } = useOutboxState();
  const shownDelivery = useRef(delivered);
  useEffect(() => {
    if (delivered === shownDelivery.current) return;
    shownDelivery.current = delivered;
    void load();
    void loadProgress();
  }, [delivered, load, loadProgress]);
  const unsent = waiting.includes(date);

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
            <CheckInCard summary={summary} note={progress?.note?.text ?? null} unsent={unsent} />
            <EventCard today={date} />
            <SwapsLink />
            {summary.latestMetricsDate ? <MetricCards metrics={summary.metrics} /> : null}
            {/* "Nothing stands out" is worth saying after a check-in, but not every time the app opens. */}
            {progress && (progress.patterns.status === 'collecting' || progress.patterns.found.length) ? (
              <PatternsCard progress={progress} />
            ) : null}
            <ConnectHealthCard />
            <ConnectOuraCard onSynced={reload} />
            <VitalsCard vitals={summary.vitals} />
          </OpeningRise>
        </>
      ) : (
        <>
          <Loading error={error} onRetry={load} />
          {error ? (
            <>
              <EventCard today={date} />
              <OfflineCheckIn unsent={unsent} />
              <SwapsLink />
            </>
          ) : null}
        </>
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
  unsent,
}: {
  summary: TodaySummary;
  note: string | null;
  /** Some of today's answers are still on this phone. */
  unsent: boolean;
}) {
  const question = prompts.find((prompt) => !checkIn?.answers[prompt.fieldId]);
  const started = checkIn !== null || unsent;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {started ? 'Your check-in' : 'How are you today?'}
      </AppText>
      {checkIn ? <AppText>{checkIn.summary ?? 'Notes saved.'}</AppText> : null}
      {unsent ? <AppText tone="muted">{KEPT_ON_PHONE}</AppText> : null}
      {started ? null : (
        <AppText tone="muted">A few taps. Answer what you like and skip the rest.</AppText>
      )}
      {checkIn && note ? <AppText tone="accent">{note}</AppText> : null}
      {question && !unsent ? <AppText tone="muted">{question.text}</AppText> : null}
      <CheckInButton started={started} />
    </Card>
  );
}

/** When Today can't load, checking in still works. */
function OfflineCheckIn({ unsent }: { unsent: boolean }) {
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {unsent ? 'Your check-in' : 'You can still check in'}
      </AppText>
      <AppText tone="muted">
        {unsent ? KEPT_ON_PHONE : 'Your answers are kept on this phone and sent once there is a connection.'}
      </AppText>
      <CheckInButton started={unsent} />
    </Card>
  );
}

function CheckInButton({ started }: { started: boolean }) {
  const router = useRouter();
  return (
    <View style={styles.action}>
      <Button
        variant={started ? 'secondary' : 'primary'}
        label={started ? 'Change or add to it' : 'Check in'}
        onPress={() => router.navigate('/check-in')}
      />
    </View>
  );
}

/** Works without a connection, so it's there when Today can't load too. */
function SwapsLink() {
  const router = useRouter();
  return (
    <LinkList
      rows={[
        {
          label: 'Not up to your workout?',
          detail: 'Find a gentler version for today',
          onPress: () => router.push('/workout-swaps'),
        },
      ]}
    />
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
});
