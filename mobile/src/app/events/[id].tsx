import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { Colors, Spacing } from '@/constants/theme';
import { clockTime, countdown, planLines } from '@/features/events/events';
import { EVENTS_PATH, useEvents } from '@/features/events/use-events';
import { Chips } from '@/features/settings/chips';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import { longDay } from '@/lib/dates';
import type { EventPlan, Events } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

type Changed = Events & { message: string };

/** One event's plan, laid out to be read at a glance on the day. */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const today = useLocalDay();
  const { data, error, load, set } = useEvents();
  const removal = useChange();
  const event = data?.events.find((one) => one.id === id);

  if (!data || !event)
    return (
      <Screen title="Event" underBar>
        {data ? <AppText>This event has been deleted.</AppText> : <Loading error={error} onRetry={load} />}
      </Screen>
    );

  const remove = async () => {
    let left: Events | null = null;
    const deleted = await removal.run(async () => {
      left = await api<Changed>(`${EVENTS_PATH}/${id}`, { method: 'DELETE' });
      return null;
    });
    if (!deleted || !left) return;
    router.back();
    set(left);
  };
  const askToRemove = () =>
    Alert.alert(`Delete ${event.name}?`, "Its plan goes too. This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ]);

  const written = data.parts.filter((part) => event.plan[part.id]);
  const day = written.filter((part) => part.group === 'day');
  const out = written.filter((part) => part.group === 'out');
  const where = [event.startTime ? `Starts at ${clockTime(event.startTime)}` : null, event.place || null];

  return (
    <Screen
      title={event.name}
      subtitle={[longDay(event.date), countdown(event.date, today)].filter(Boolean).join(' · ')}
      underBar>
      {where.some(Boolean) ? <AppText tone="muted">{where.filter(Boolean).join(' · ')}</AppText> : null}
      {error ? (
        <AppText variant="small" tone="muted">
          No connection right now. This is the copy on your phone.
        </AppText>
      ) : null}

      {written.length ? null : (
        <Card>
          <AppText>There&apos;s no plan here yet. Add the parts you need.</AppText>
        </Card>
      )}
      {day.length ? (
        <Card style={styles.parts}>
          {day.map((part) => (
            <Part key={part.id} title={part.title} text={event.plan[part.id]} />
          ))}
        </Card>
      ) : null}
      {out.length ? (
        <Card tone="soft" style={styles.parts}>
          <AppText variant="eyebrow" tone="accent">
            Your way out
          </AppText>
          {out.map((part) => (
            <Part key={part.id} title={part.title} text={event.plan[part.id]} />
          ))}
        </Card>
      ) : null}
      <AppText variant="small" tone="muted">
        {data.safetyNote}
      </AppText>

      <Review key={`${event.outcome}|${event.nextTime}`} event={event} data={data} over={event.date <= today} onSaved={set} />

      <Button
        variant="secondary"
        label="Change the plan"
        onPress={() => router.push({ pathname: '/events/edit', params: { id } })}
      />
      <Button
        variant="secondary"
        label="Use it for another event"
        onPress={() => router.push({ pathname: '/events/edit', params: { from: id } })}
      />
      <TextLink
        tone="warn"
        label={removal.busy ? 'Deleting…' : 'Delete event'}
        disabled={removal.busy}
        onPress={askToRemove}
        style={styles.remove}
      />
      <NoticeText notice={removal.notice} />
    </Screen>
  );
}

function Part({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.part}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {planLines(text).map((line, index) => (
        <View key={index} style={styles.line}>
          <AppText aria-hidden style={styles.dot}>
            •
          </AppText>
          <AppText style={styles.lineText}>{line}</AppText>
        </View>
      ))}
    </View>
  );
}

const SAT_OUT = 'sat_out';

/** Before the day there's one answer to give: sitting it out. From the day itself there are all four. */
function Review({
  event,
  data,
  over,
  onSaved,
}: {
  event: EventPlan;
  data: Events;
  over: boolean;
  onSaved: (events: Events) => void;
}) {
  const [nextTime, setNextTime] = useState(event.nextTime);
  const { busy, notice, run } = useChange();
  const save = (outcome: string | null) => {
    if (busy) return;
    Keyboard.dismiss();
    void run(async () => {
      onSaved(await api<Changed>(`${EVENTS_PATH}/${event.id}/review`, { method: 'PUT', body: { outcome, nextTime } }));
      return null;
    });
  };
  const picked = data.outcomes.find(({ id }) => id === event.outcome);
  const options = over
    ? data.outcomes
    : data.outcomes
        .filter(({ id }) => id === SAT_OUT || id === event.outcome)
        .map((option) => (option.id === SAT_OUT ? { ...option, label: "I'm sitting this one out" } : option));

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {over ? 'How did it go?' : 'Changed your mind?'}
      </AppText>
      <AppText tone="muted">
        {picked ? picked.reply : over ? 'Any of these is a good answer.' : 'You can drop out at any point, for any reason.'}
      </AppText>
      <Chips
        single
        name={over ? 'How did it go?' : 'Changed your mind?'}
        options={options}
        picked={event.outcome ? [event.outcome] : []}
        onChange={([outcome = null]: (string | null)[]) => save(outcome)}
      />
      {over || event.nextTime ? (
        <>
          <TextField
            label="For next time"
            value={nextTime}
            onChangeText={setNextTime}
            maxLength={data.limits.nextTime}
            multiline
            placeholder="What helped, and what you'd change"
          />
          {nextTime.trim() !== event.nextTime ? (
            <Button
              variant="secondary"
              label={busy ? 'Saving…' : 'Save note'}
              disabled={busy}
              onPress={() => save(event.outcome)}
            />
          ) : null}
        </>
      ) : null}
      <NoticeText notice={notice} />
    </Card>
  );
}

const styles = StyleSheet.create({
  parts: {
    gap: Spacing.three,
  },
  part: {
    gap: Spacing.one,
  },
  line: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  lineText: {
    flex: 1,
  },
  dot: {
    color: Colors.accent,
  },
  remove: {
    alignSelf: 'center',
    paddingVertical: Spacing.two,
  },
});
