import { useRouter } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { shortDay } from '@/lib/dates';

import { clockTime, countdown, nextEvent } from './events';
import { useEvents } from './use-events';

/** The next event on Today, from a week before. Its plan opens without a connection too. */
export function EventCard({ today }: { today: string }) {
  const router = useRouter();
  const { data } = useEvents();
  const event = data ? nextEvent(data.events, today) : null;
  if (!event) return null;
  const details = [shortDay(event.date), event.startTime && clockTime(event.startTime), event.place];
  return (
    <Card>
      <AppText variant="eyebrow" tone="highlight">
        {countdown(event.date, today)}
      </AppText>
      <AppText variant="heading" accessibilityRole="header">
        {event.name}
      </AppText>
      <AppText tone="muted">{details.filter(Boolean).join(' · ')}</AppText>
      <Button
        variant="secondary"
        label="Open your plan"
        onPress={() => router.push({ pathname: '/events/[id]', params: { id: event.id } })}
      />
    </Card>
  );
}
