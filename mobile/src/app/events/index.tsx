import { useRouter } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { countdown, splitEvents } from '@/features/events/events';
import { useEvents } from '@/features/events/use-events';
import { shortDay } from '@/lib/dates';
import type { EventPlan } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

export default function EventsScreen() {
  const router = useRouter();
  const today = useLocalDay();
  const { data, error, load } = useEvents();
  if (!data)
    return (
      <Screen title="Events" underBar>
        <Loading error={error} onRetry={load} />
      </Screen>
    );

  const { ahead, past } = splitEvents(data.events, today);
  const outcome = (event: EventPlan) => data.outcomes.find(({ id }) => id === event.outcome)?.label;
  const rows = (events: EventPlan[]) =>
    events.map((event) => ({
      id: event.id,
      label: event.name,
      detail: [shortDay(event.date), outcome(event) ?? countdown(event.date, today)].filter(Boolean).join(' · '),
      onPress: () => router.push({ pathname: '/events/[id]', params: { id: event.id } }),
    }));

  return (
    <Screen title="Events" underBar>
      <AppText tone="muted">
        A plan for a race, a long ride or any big day: heat, salt, medication, rest stops and an easy way out.
      </AppText>
      {ahead.length ? (
        <LinkList rows={rows(ahead)} />
      ) : (
        <Card>
          <AppText variant="heading">Nothing coming up</AppText>
          <AppText tone="muted">
            Plan one while you feel well, so there&apos;s less to work out on the day. Fill in the parts you need and
            skip the rest.
          </AppText>
        </Card>
      )}
      <Button label="Plan an event" onPress={() => router.push('/events/edit')} />
      {past.length ? (
        <>
          <AppText variant="heading" accessibilityRole="header">
            Past events
          </AppText>
          <LinkList rows={rows(past)} />
        </>
      ) : null}
    </Screen>
  );
}
