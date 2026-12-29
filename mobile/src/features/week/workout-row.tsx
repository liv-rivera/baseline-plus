import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { shortDay } from '@/lib/dates';
import type { Lighter, PlannedWorkout } from '@/lib/types';

import { asItIs, isRest, workoutTitle } from './week';

type Props = {
  date: string;
  today: string;
  /** Missing on a day with nothing planned. */
  workout?: PlannedWorkout;
  /** What it would become, shown in place of what it is. */
  lighter?: Lighter;
  /** Only the first of several on one day says which day it is. */
  showDay?: boolean;
  divider?: boolean;
  onPress?: () => void;
};

/** One workout, or a day without one. */
export function WorkoutRow({ date, today, workout, lighter, showDay = true, divider, onPress }: Props) {
  const [weekday] = shortDay(date).split(',');
  const isToday = date === today;
  const now = lighter ?? (workout ? asItIs(workout) : null);
  const changed = workout && (lighter ?? workout.lighter);
  const tag = workout?.done ? 'Done' : changed ? 'Lighter' : isToday ? 'Today' : null;
  const planned = workout ? `${workoutTitle(workout)}, ${workout.minutes} min` : null;
  const detail = now && !isRest(now) ? `${changed ? 'Up to ' : ''}${now.minutes} min` : null;
  const spoken = [
    isToday ? `Today, ${shortDay(date)}` : shortDay(date),
    now?.title ?? 'Nothing planned',
    detail,
    changed ? `Instead of ${planned}` : null,
    workout?.done ? 'Done' : null,
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={spoken.join('. ')}
      accessibilityHint={onPress ? (workout ? 'Opens this workout' : 'Adds a workout') : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}>
      <View style={styles.day}>
        {showDay ? (
          <>
            <AppText variant="small" tone={isToday ? 'highlight' : 'muted'} maxFontSizeMultiplier={1.4} style={styles.bold}>
              {weekday}
            </AppText>
            <AppText variant="label" tone={isToday ? 'highlight' : 'ink'} maxFontSizeMultiplier={1.4}>
              {Number(date.slice(8))}
            </AppText>
          </>
        ) : null}
      </View>
      <View
        style={[styles.dot, { backgroundColor: workout && now && !isRest(now) ? Colors.sport[dotFor(workout)] : Colors.lineStrong }]}
      />
      <View style={styles.text}>
        {changed ? (
          <AppText variant="small" tone="muted" style={styles.before}>
            {planned}
          </AppText>
        ) : null}
        {now ? <AppText variant="label">{now.title}</AppText> : <AppText tone="muted">Nothing planned</AppText>}
        {detail ? (
          <AppText variant="small" tone="muted">
            {detail}
          </AppText>
        ) : null}
      </View>
      {tag ? (
        <View style={styles.tag}>
          <AppText variant="small" tone="accent" style={styles.bold}>
            {tag}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const dotFor = ({ activity }: PlannedWorkout) => (activity === 'walk' ? 'other' : activity);

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two + Spacing.half,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  pressed: {
    opacity: 0.6,
  },
  day: {
    minWidth: 36,
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
  },
  text: {
    flex: 1,
  },
  before: {
    textDecorationLine: 'line-through',
  },
  bold: {
    fontWeight: '600',
  },
  tag: {
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentSoft,
  },
});
