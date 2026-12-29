import { useRouter } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';

import { useCalendarSync } from '@/features/calendar/sync';

import { useWeek } from './use-week';
import { asItIs, mondayOf, stillToDo } from './week';

const SWAPS = { label: 'Not up to your workout?', detail: 'Find a gentler version for today' };

/** Today's planned workouts. Without any, or without a connection, gentler versions are still a tap away. */
export function WeekCard({ today }: { today: string }) {
  const router = useRouter();
  const { data, set } = useWeek(mondayOf(today));
  useCalendarSync(mondayOf(today), set);
  const left = data ? stillToDo(data.workouts, today) : [];
  if (!left.length)
    return (
      <LinkList
        rows={[
          { label: 'Your week', detail: 'Plan your workouts, and lighten them on a rough day', onPress: () => router.push('/week') },
          { ...SWAPS, onPress: () => router.push('/workout-swaps') },
        ]}
      />
    );
  return (
    <Card>
      <AppText variant="eyebrow" tone="highlight">
        Planned for today
      </AppText>
      {left.map((workout) => {
        const { title, minutes } = asItIs(workout);
        return (
          <AppText key={workout.id} variant="heading">
            {title}, {workout.lighter ? 'up to ' : ''}
            {minutes} min
          </AppText>
        );
      })}
      <Button variant="secondary" label="Not up to it?" onPress={() => router.push('/week/rough')} />
      <Button variant="secondary" label="Open your week" onPress={() => router.push('/week')} />
    </Card>
  );
}
