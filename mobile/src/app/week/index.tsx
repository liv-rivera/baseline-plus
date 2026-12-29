import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextLink } from '@/components/text-link';
import { Spacing } from '@/constants/theme';
import { hasCalendars } from '@/features/calendar/phone-calendar';
import { useCalendarSync } from '@/features/calendar/sync';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { useWeek, weekPath } from '@/features/week/use-week';
import { daysFrom, mondayOf, stillToDo, weekLabel } from '@/features/week/week';
import { WorkoutRow } from '@/features/week/workout-row';
import { api } from '@/lib/api';
import { addDays } from '@/lib/dates';
import type { WeekPlan } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

export default function WeekScreen() {
  const today = useLocalDay();
  const [weeksOn, setWeeksOn] = useState(0);
  const monday = addDays(mondayOf(today), weeksOn * 7);
  return (
    <Screen title="Your week" subtitle={weekLabel(monday)} underBar>
      <Week key={monday} monday={monday} today={today} />
      <View style={styles.links}>
        <TextLink label="‹ Week before" onPress={() => setWeeksOn(weeksOn - 1)} />
        {weeksOn ? <TextLink label="This week" onPress={() => setWeeksOn(0)} /> : null}
        <TextLink label="Next week ›" onPress={() => setWeeksOn(weeksOn + 1)} />
      </View>
    </Screen>
  );
}

function Week({ monday, today }: { monday: string; today: string }) {
  const router = useRouter();
  const { data, error, load, set } = useWeek(monday);
  const { busy, notice, run } = useChange();
  const unknown = useCalendarSync(monday, set);
  if (!data) return <Loading error={error} onRetry={load} />;

  const days = daysFrom(monday);
  const workouts = data.workouts.filter(({ date }) => date <= days[6]);
  const left = days.includes(today) ? stillToDo(workouts, today) : [];
  const add = (date: string) => router.push({ pathname: '/week/workout', params: { monday, date } });
  const copy = () =>
    void run(async () => {
      const copied = await api<WeekPlan & { message: string }>(weekPath(monday, '/copy'), { method: 'POST' });
      set(copied);
      return copied.message;
    });

  return (
    <>
      {error ? (
        <AppText tone="warn" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      {workouts.length ? null : (
        <AppText tone="muted">
          Put in the week you&apos;d like to have. On a rough day, you can swap to something lighter from here.
        </AppText>
      )}
      <Card style={styles.list}>
        {days.flatMap((date, dayIndex) => {
          const planned = workouts.filter((workout) => workout.date === date);
          if (!planned.length)
            return [<WorkoutRow key={date} date={date} today={today} divider={dayIndex > 0} onPress={() => add(date)} />];
          return planned.map((workout, index) => (
            <WorkoutRow
              key={workout.id}
              date={date}
              today={today}
              workout={workout}
              showDay={index === 0}
              divider={dayIndex + index > 0}
              onPress={() => router.push({ pathname: '/week/workout', params: { monday, id: workout.id } })}
            />
          ));
        })}
      </Card>
      <NoticeText notice={notice} />
      {left.length ? (
        <Button label="Not up to today's workout?" onPress={() => router.push('/week/rough')} />
      ) : null}
      <Button
        variant="secondary"
        label="Add a workout"
        onPress={() => add(days.includes(today) ? today : monday)}
      />
      {workouts.length ? null : (
        <Button variant="secondary" label={busy ? 'Copying…' : 'Copy the week before'} disabled={busy} onPress={copy} />
      )}
      {unknown ? (
        <AppText tone="muted">
          {unknown === 1 ? "One calendar entry isn't" : `${unknown} calendar entries aren't`} in your week, because the title
          doesn&apos;t say what kind of workout it is.
        </AppText>
      ) : null}
      {hasCalendars ? (
        <TextLink
          label={unknown || workouts.some(({ calendar }) => calendar) ? 'Change calendars' : 'Bring in a calendar'}
          onPress={() => router.push('/week/calendar')}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: Spacing.one,
    gap: 0,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
});
