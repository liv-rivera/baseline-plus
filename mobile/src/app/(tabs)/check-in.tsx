import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { Questions } from '@/features/check-in/questions';
import { KEPT_ON_PHONE } from '@/features/check-in/outbox-provider';
import type { SaveStatus } from '@/features/check-in/saver';
import { useCheckIn } from '@/features/check-in/use-check-in';
import { PatternsCard } from '@/features/progress/patterns-card';
import { useProgress } from '@/features/progress/use-progress';
import { useReminderTaps } from '@/features/reminder/reminder-provider';
import { addDays, dayName, longDay } from '@/lib/dates';
import type { CheckInProgress } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

/** Quick taps in a row ask for the payoff once. */
const SETTLE_MS = 1000;

export default function CheckInScreen() {
  const today = useLocalDay();
  // How many days back, so an app left open overnight moves on with the calendar.
  const [back, setBack] = useState(0);
  const date = addDays(today, -back);
  // The reminder is about today, whichever day was left open here.
  const taps = useReminderTaps();
  const [seenTaps, setSeenTaps] = useState(taps);
  if (taps !== seenTaps) {
    setSeenTaps(taps);
    setBack(0);
  }
  return <Day key={date} date={date} today={today} onMove={(days) => setBack((n) => Math.max(0, n - days))} />;
}

function Day({ date, today, onMove }: { date: string; today: string; onMove: (days: number) => void }) {
  const { loaded, error, offline, status, load } = useCheckIn(date);
  const [refreshing, setRefreshing] = useState(false);
  const pull = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };
  const { progress, load: loadProgress } = useProgress(date);
  useEffect(() => {
    if (status.state !== 'saved') return;
    const timer = setTimeout(() => void loadProgress(), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [status, loadProgress]);
  const router = useRouter();
  return (
    <Screen
      title="Check-in"
      subtitle={longDay(date)}
      banner={
        status.state === 'error' ? (
          <Problem message={status.message} onRetry={() => void loaded?.saver.flush()} />
        ) : null
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={Colors.accent} />}>
      <View style={styles.days}>
        <Arrow label="Previous day" symbol="‹" onPress={() => onMove(-1)} />
        <AppText variant="label" style={styles.day}>
          {dayName(date, today)}
        </AppText>
        <Arrow label="Next day" symbol="›" disabled={date === today} onPress={() => onMove(1)} />
      </View>
      {loaded ? (
        <>
          {error ? (
            <AppText tone="warn" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <Status state={status.state} offline={offline} />
          <Questions key={loaded.version} {...loaded} />
          {loaded.settings.fields.length ? null : (
            <Card>
              <AppText>There are no questions on your check-in. Add the ones that matter to you.</AppText>
            </Card>
          )}
          {progress ? <Payoff progress={progress} isToday={date === today} /> : null}
          <Button variant="secondary" label="Choose questions" onPress={() => router.push('/check-in-questions')} />
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}

/** What the check-in gives back, at the end of the questions so nothing moves while answering. */
function Payoff({ progress, isToday }: { progress: CheckInProgress; isToday: boolean }) {
  const { note, checkIns } = progress;
  return (
    <>
      {note ? (
        <Card tone="soft" accessibilityLiveRegion="polite">
          <AppText variant="heading">
            {/* The line compares with the days before, which reads oddly when filling in an old day. */}
            {isToday ? note.text : `Added. That's ${checkIns} ${checkIns === 1 ? 'check-in' : 'check-ins'} so far.`}
          </AppText>
        </Card>
      ) : null}
      <PatternsCard progress={progress} />
    </>
  );
}

function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.problem}>
      <AppText tone="warn" accessibilityRole="alert">
        Not saved yet. {message}
      </AppText>
      <Button variant="secondary" label="Try again" onPress={onRetry} />
    </View>
  );
}

function Status({ state, offline }: { state: SaveStatus['state']; offline: boolean }) {
  return (
    <AppText variant="small" tone="muted" accessibilityLiveRegion="polite" style={styles.status}>
      {state === 'saving'
        ? 'Saving…'
        : state === 'saved'
          ? 'Saved'
          : state === 'waiting'
            ? KEPT_ON_PHONE
            : offline
              ? "No connection right now. Answers are kept on this phone until there is."
              : 'Answers save as you tap. Skip anything you like.'}
    </AppText>
  );
}

function Arrow({
  label,
  symbol,
  disabled = false,
  onPress,
}: {
  label: string;
  symbol: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, (pressed || disabled) && styles.faded]}>
      <AppText variant="heading">{symbol}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  days: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  day: {
    textAlign: 'center',
  },
  arrow: {
    width: 56,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faded: {
    opacity: 0.35,
  },
  status: {
    textAlign: 'center',
  },
  problem: {
    gap: Spacing.two,
    padding: Spacing.three,
    marginHorizontal: Spacing.three,
    borderRadius: Radius.small,
    backgroundColor: Colors.warnSoft,
  },
});
