import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { Questions } from '@/features/check-in/questions';
import type { SaveStatus } from '@/features/check-in/saver';
import { useCheckIn } from '@/features/check-in/use-check-in';
import { addDays, dayName, longDay } from '@/lib/dates';
import { useLocalDay } from '@/lib/use-local-day';

export default function CheckInScreen() {
  const today = useLocalDay();
  // How many days back, so an app left open overnight moves on with the calendar.
  const [back, setBack] = useState(0);
  const date = addDays(today, -back);
  return <Day key={date} date={date} today={today} onMove={(days) => setBack((n) => Math.max(0, n - days))} />;
}

function Day({ date, today, onMove }: { date: string; today: string; onMove: (days: number) => void }) {
  const { loaded, error, status, load } = useCheckIn(date);
  // Leaving the day would drop an answer that couldn't be saved.
  const stuck = status.state === 'error';
  return (
    <Screen
      title="Check-in"
      subtitle={longDay(date)}
      banner={
        stuck ? (
          <Problem message={status.message} onRetry={() => void loaded?.saver.flush()} />
        ) : null
      }>
      <View style={styles.days}>
        <Arrow label="Previous day" symbol="‹" disabled={stuck} onPress={() => onMove(-1)} />
        <AppText variant="label" style={styles.day}>
          {dayName(date, today)}
        </AppText>
        <Arrow label="Next day" symbol="›" disabled={stuck || date === today} onPress={() => onMove(1)} />
      </View>
      {loaded ? (
        <>
          <Status state={status.state} />
          <Questions key={loaded.version} {...loaded} />
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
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

function Status({ state }: { state: SaveStatus['state'] }) {
  return (
    <AppText variant="small" tone="muted" accessibilityLiveRegion="polite" style={styles.status}>
      {state === 'saving'
        ? 'Saving…'
        : state === 'saved'
          ? 'Saved'
          : 'Answers save as you tap. Skip anything you like.'}
    </AppText>
  );
}

function Arrow({
  label,
  symbol,
  disabled,
  onPress,
}: {
  label: string;
  symbol: string;
  disabled: boolean;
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
