import DateTimePicker from '@react-native-community/datetimepicker';
import { Linking, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';
import { dayName, localDay } from '@/lib/dates';
import type { CheckInSettings } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

import type { Clock, Reminder } from './reminder';
import { useReminder } from './reminder-provider';

/** The same starting times as the website's reminder. */
const START = { morning: { hour: 9, minute: 0 }, evening: { hour: 20, minute: 0 } } as const;

const asDate = ({ hour, minute }: Clock) => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
};

const nextLine = (next: Reminder) => {
  const today = localDay();
  const name = dayName(next.day, today);
  const day = name === 'Today' ? 'today' : 'tomorrow';
  const time = asDate(next).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `Next one ${day} at ${time}, unless you've checked in by then.`;
};

/** The daily reminder's switch and time, on More. */
export function ReminderCard() {
  const { reminder, state } = useReminder();
  const { data: settings } = useCached<CheckInSettings>('/api/check-ins/settings');
  if (!reminder || !state || state.phase === 'idle') return null;
  const { phase, time, next, error } = state;
  const on = phase !== 'off';
  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          Daily reminder
        </AppText>
        <Switch
          accessibilityLabel="Daily reminder"
          value={on}
          onValueChange={(value) =>
            void (value ? reminder.turnOn(START[settings?.checkInTime ?? 'evening']) : reminder.turnOff())
          }
          trackColor={{ true: Colors.accent }}
        />
      </View>
      {phase === 'off' ? (
        <AppText tone="muted">
          One notification a day to fill in your check-in, at a time you pick. It skips days you&apos;ve
          already checked in.
        </AppText>
      ) : null}
      {phase === 'on' && time ? (
        <>
          <View style={styles.row}>
            <AppText>Time</AppText>
            <DateTimePicker
              accessibilityLabel="Reminder time"
              mode="time"
              display="compact"
              value={asDate(time)}
              accentColor={Colors.accent}
              themeVariant="light"
              onValueChange={(_, date) =>
                void reminder.setTime({ hour: date.getHours(), minute: date.getMinutes() })
              }
            />
          </View>
          {next ? <AppText tone="muted">{nextLine(next)}</AppText> : null}
        </>
      ) : null}
      {phase === 'blocked' ? (
        <>
          <AppText>
            Notifications are turned off for Baseline+ on this iPhone. Allow them in Settings and the
            reminder starts by itself.
          </AppText>
          <View style={styles.action}>
            <Button variant="secondary" label="Open Settings" onPress={() => void Linking.openSettings()} />
          </View>
        </>
      ) : null}
      {error ? (
        <AppText tone="warn" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  title: {
    flexShrink: 1,
  },
  action: {
    marginTop: Spacing.two,
  },
});
