import DateTimePicker from '@react-native-community/datetimepicker';
import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import { localDay } from '@/lib/dates';

type Props = {
  date: string;
  startTime: string | null;
  onChange: (change: { date: string } | { startTime: string | null }) => void;
};

const FIRST_GUESS = '09:00';

const two = (value: number) => String(value).padStart(2, '0');
/** Midday, so no clock change can move it to another day. */
const asDate = (day: string) => new Date(`${day}T12:00:00`);
const asTime = (time: string) => new Date(`2027-01-01T${time}:00`);

/** The day of an event, and its start time when there is one. */
export function EventDay({ date, startTime, onChange }: Props) {
  return (
    <>
      <View style={styles.row}>
        <AppText variant="label">Day</AppText>
        <DateTimePicker
          accessibilityLabel="Day of the event"
          mode="date"
          display="compact"
          value={asDate(date)}
          accentColor={Colors.accent}
          themeVariant="light"
          onValueChange={(_, picked) => onChange({ date: localDay(picked) })}
        />
      </View>
      <View style={styles.row}>
        <AppText variant="label" style={styles.grow}>
          Start time
        </AppText>
        {startTime ? (
          <DateTimePicker
            accessibilityLabel="Start time"
            mode="time"
            display="compact"
            value={asTime(startTime)}
            accentColor={Colors.accent}
            themeVariant="light"
            onValueChange={(_, picked) =>
              onChange({ startTime: `${two(picked.getHours())}:${two(picked.getMinutes())}` })
            }
          />
        ) : null}
        <Switch
          accessibilityLabel="Set a start time"
          value={startTime !== null}
          onValueChange={(on) => onChange({ startTime: on ? FIRST_GUESS : null })}
          trackColor={{ true: Colors.accent }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  grow: {
    flex: 1,
  },
});
