import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Keyboard, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { EventDay } from '@/features/events/event-day';
import { useEvents, EVENTS_PATH } from '@/features/events/use-events';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import { addDays, shortDay } from '@/lib/dates';
import type { EventDetails, EventPlan, Events } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

/** Writes a plan: a new one, an existing one (`id`), or a new one that starts as a copy (`from`). */
export default function EditEventScreen() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const { data, error, load, set } = useEvents();
  const title = id ? 'Change the plan' : 'Plan an event';
  const event = data?.events.find((one) => one.id === (id ?? from));

  if (!data || (id && !event))
    return (
      <Screen title={title} underBar>
        {data ? <AppText>This event has been deleted.</AppText> : <Loading error={error} onRetry={load} />}
      </Screen>
    );
  return (
    <Screen title={title} underBar>
      <Form data={data} id={id} start={event} onSaved={set} />
    </Screen>
  );
}

function Form({
  data: { events, parts, limits, safetyNote },
  id,
  start,
  onSaved,
}: {
  data: Events;
  id?: string;
  start?: EventPlan;
  onSaved: (events: Events) => void;
}) {
  const router = useRouter();
  const today = useLocalDay();
  // A copy keeps the plan and the place. The name and day are new.
  const [first] = useState<EventDetails>(() => ({
    name: id && start ? start.name : '',
    date: id && start ? start.date : addDays(today, 7),
    startTime: id && start ? start.startTime : null,
    place: start?.place ?? '',
    plan: start?.plan ?? {},
  }));
  const [event, setEvent] = useState(first);
  const [copiedFrom, setCopiedFrom] = useState(id ? undefined : start);
  const [leaving, setLeaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const { busy, notice, run } = useChange();
  const change = (part: Partial<EventDetails>) => setEvent((now) => ({ ...now, ...part }));

  /** Fills in what's still empty, so nothing already written is lost. */
  const copy = (from: EventPlan) => {
    setCopiedFrom(from);
    const written = Object.entries(event.plan).filter(([, text]) => text.trim());
    change({ place: event.place.trim() ? event.place : from.place, plan: { ...from.plan, ...Object.fromEntries(written) } });
  };
  const earlier = id || copiedFrom ? [] : events.filter(({ plan }) => Object.keys(plan).length).reverse().slice(0, 3);

  const unsaved = !leaving && savedId === null && JSON.stringify(event) !== JSON.stringify(first);
  usePreventRemove(unsaved, ({ repeat }) =>
    Alert.alert('Leave without saving?', "What you've written here will be lost.", [
      { text: 'Keep writing', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ])
  );
  // Leaves one render after saving, once the question above no longer applies.
  useEffect(() => {
    if (!savedId) return;
    if (id) router.back();
    else router.replace({ pathname: '/events/[id]', params: { id: savedId } });
  }, [id, router, savedId]);

  const save = () => {
    Keyboard.dismiss();
    void run(async () => {
      if (!event.name.trim()) return { ok: false, text: 'Give the event a name.' };
      const saved = await api<Events & { id: string }>(id ? `${EVENTS_PATH}/${id}` : EVENTS_PATH, {
        method: id ? 'PUT' : 'POST',
        body: event,
      });
      onSaved(saved);
      setSavedId(saved.id);
      return null;
    });
  };

  const box = (part: Events['parts'][number]) => (
    <Card key={part.id}>
      <TextField
        label={part.title}
        hint={part.hint}
        value={event.plan[part.id] ?? ''}
        onChangeText={(text) => change({ plan: { ...event.plan, [part.id]: text } })}
        maxLength={limits.part}
        multiline
        placeholder={part.example}
        style={styles.box}
      />
    </Card>
  );

  return (
    <>
      {earlier.length ? (
        <>
          <AppText variant="label">Start from an earlier plan</AppText>
          <LinkList
            rows={earlier.map((one) => ({
              id: one.id,
              label: one.name,
              detail: shortDay(one.date),
              onPress: () => copy(one),
            }))}
          />
        </>
      ) : null}
      {copiedFrom?.nextTime ? (
        <Card tone="soft">
          <AppText variant="label">Your note from {copiedFrom.name}</AppText>
          <AppText>{copiedFrom.nextTime}</AppText>
        </Card>
      ) : null}
      <Card>
        <TextField
          label="Event"
          value={event.name}
          onChangeText={(name) => change({ name })}
          maxLength={limits.name}
          placeholder="Harbour 10K"
        />
        <EventDay date={event.date} startTime={event.startTime} onChange={change} />
        <TextField
          label="Where"
          value={event.place}
          onChangeText={(place) => change({ place })}
          maxLength={limits.place}
          placeholder="Start and finish"
        />
      </Card>
      <AppText tone="muted">Skip anything you don&apos;t need. Put each point on its own line.</AppText>
      {parts.filter(({ group }) => group === 'day').map(box)}
      <AppText variant="heading" accessibilityRole="header">
        Your way out
      </AppText>
      <AppText tone="muted">Doing less or stopping is part of the plan. Deciding how now makes it easier then.</AppText>
      {parts.filter(({ group }) => group === 'out').map(box)}
      <AppText variant="small" tone="muted">
        {safetyNote}
      </AppText>
      <NoticeText notice={notice} />
      <Button label={busy ? 'Saving…' : 'Save plan'} disabled={busy} onPress={save} />
    </>
  );
}

const styles = StyleSheet.create({
  /** Room for a few points, so it reads as a list from the start. */
  box: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
});
