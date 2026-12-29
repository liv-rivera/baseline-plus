import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextLink } from '@/components/text-link';
import { Colors, Spacing } from '@/constants/theme';
import { readNote, withKind } from '@/features/calendar/calendar-note';
import {
  looksLikeFitness,
  readCalendar,
  titleKey,
  USUAL_MINUTES,
  type CalendarEvent,
  type Kind,
  type Kinds,
} from '@/features/calendar/calendar-workouts';
import {
  askToRead,
  hasCalendars,
  mayRead,
  phoneCalendars,
  phoneEvents,
  type PhoneCalendar,
} from '@/features/calendar/phone-calendar';
import { startCalendar, stillThere, stopCalendar } from '@/features/calendar/sync';
import { Chips } from '@/features/settings/chips';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { ACTIVITIES } from '@/features/swaps/swaps';
import { authClient } from '@/lib/auth';
import { forgetAnswers } from '@/lib/use-cached';
import { useLoadOnShow } from '@/lib/use-load-on-show';
import { useLocalDay } from '@/lib/use-local-day';

const TITLE = 'Use the plan you already have';
const KINDS = [...ACTIVITIES, { id: 'skip', label: 'Not a workout' }];

type Found = { calendars: PhoneCalendar[]; events: Record<string, CalendarEvent[]> };

export default function CalendarScreen() {
  const userId = authClient.useSession().data?.user.id;
  if (!hasCalendars || !userId)
    return (
      <Screen title={TITLE} underBar>
        <AppText>Calendars can be read in the iPhone app.</AppText>
      </Screen>
    );
  return <Calendars userId={userId} />;
}

function Calendars({ userId }: { userId: string }) {
  const router = useRouter();
  const today = useLocalDay();
  /** Whether the calendars can be read. Null until we know. */
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [refused, setRefused] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [connected, setConnected] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [kinds, setKinds] = useState<Kinds>({});
  /** The titles asked about stay on the screen after they're answered. */
  const [asked, setAsked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { busy, notice, run } = useChange();

  const load = useCallback(async () => {
    try {
      const may = await mayRead();
      setAllowed(may);
      if (!may) return;
      const [calendars, note] = await Promise.all([phoneCalendars(), readNote(userId)]);
      const events = await Promise.all(calendars.map(({ id }) => phoneEvents([id], today)));
      setFound({ calendars, events: Object.fromEntries(calendars.map(({ id }, n) => [id, events[n]])) });
      setConnected(note !== null);
      setKinds((now) => ({ ...note?.kinds, ...now }));
      const first = note
        ? stillThere(note.calendars, calendars)
        : calendars.filter(({ name }) => looksLikeFitness(name));
      setPicked((now) => now ?? first.map(({ id }) => id));
      setError(null);
    } catch {
      setError("Your calendars couldn't be read.");
    }
  }, [userId, today]);
  useLoadOnShow(load);

  if (allowed === false)
    return (
      <Screen title={TITLE} underBar>
        <AppText>
          If your workouts are already in a calendar on this iPhone, they can fill in your week by themselves.
        </AppText>
        <AppText tone="muted">
          Your iPhone will ask for full access, because Apple has no smaller choice for reading. Baseline+ only uses the
          calendars you choose, and never changes them.
        </AppText>
        {refused ? (
          <>
            <AppText tone="warn" accessibilityRole="alert">
              Calendar access is off. You can turn it on in the Settings app, under Baseline+ &gt; Calendars.
            </AppText>
            <Button label="Open Settings" onPress={() => void Linking.openSettings()} />
          </>
        ) : (
          <Button
            label="Choose a calendar"
            onPress={() =>
              void askToRead().then((granted) => {
                setRefused(!granted);
                if (granted) void load();
              })
            }
          />
        )}
        <Button variant="secondary" label="Type my week in instead" onPress={() => router.back()} />
      </Screen>
    );
  if (!found || !picked)
    return (
      <Screen title={TITLE} underBar>
        <Loading error={error} onRetry={load} />
      </Screen>
    );

  const events = picked.flatMap((id) => found.events[id] ?? []);
  const { workouts, unknown } = readCalendar(events, kinds, today);
  const questions = [...new Set([...asked, ...unknown])].filter(
    (title) => unknown.includes(title) || kinds[titleKey(title)]
  );
  const answer = (title: string, kind: Kind | null) => {
    setAsked(questions);
    setKinds(withKind(kinds, title, kind));
  };
  const save = () =>
    void run(async () => {
      const calendars = found.calendars.filter(({ id }) => picked.includes(id)).map(({ id, name }) => ({ id, name }));
      if (!calendars.length) return { ok: false, text: 'Pick a calendar first.' };
      await startCalendar(userId, { calendars, kinds });
      forgetAnswers();
      router.back();
      return null;
    });
  const askToStop = () =>
    Alert.alert(
      'Stop using a calendar?',
      'The workouts it brought in come off your week from today on, with any lighter versions. The ones you marked as done stay, and nothing in your calendar changes.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop',
          style: 'destructive',
          onPress: () =>
            void run(async () => {
              await stopCalendar(userId);
              forgetAnswers();
              router.back();
              return null;
            }),
        },
      ]
    );

  return (
    <Screen title={TITLE} underBar>
      <AppText>Choose the calendars on this iPhone that hold your workouts. The rest are ignored.</AppText>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Workouts come from
        </AppText>
        {found.calendars.length ? null : <AppText tone="muted">There are no calendars on this iPhone.</AppText>}
        {found.calendars.map(({ id, name, account }) => (
          <View key={id} style={styles.row}>
            <View style={styles.text}>
              <AppText variant="label">{name}</AppText>
              {account ? (
                <AppText variant="small" tone="muted">
                  {account}
                </AppText>
              ) : null}
            </View>
            <Switch
              accessibilityLabel={account ? `${name}, ${account}` : name}
              value={picked.includes(id)}
              onValueChange={(on) => setPicked(on ? [...picked, id] : picked.filter((other) => other !== id))}
              trackColor={{ true: Colors.accent }}
            />
          </View>
        ))}
      </Card>
      {picked.length ? (
        <AppText>
          {workouts.length
            ? `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'} found in the next four weeks.`
            : 'No workouts found in the next four weeks.'}
        </AppText>
      ) : null}
      {questions.length ? (
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            What are these?
          </AppText>
          <AppText tone="muted">Their titles don&apos;t say. They stay out of your week until you pick one.</AppText>
          {questions.map((title) => (
            <View key={title} style={styles.question}>
              <AppText variant="label">{title}</AppText>
              <Chips
                single
                name={title}
                options={KINDS}
                picked={[kinds[titleKey(title)] ?? ''].filter(Boolean)}
                onChange={([kind]) => answer(title, (kind as Kind | undefined) ?? null)}
              />
            </View>
          ))}
        </Card>
      ) : null}
      <Card tone="soft">
        <AppText>
          Baseline+ keeps each workout&apos;s title, day and length. Times, places, notes and guests stay on this iPhone,
          and nothing is written to your calendar.
        </AppText>
        <AppText>
          We guess the kind and effort from the title, and use {USUAL_MINUTES} minutes when there&apos;s no length. Tap a
          workout in your week to correct it.
        </AppText>
      </Card>
      <NoticeText notice={notice} />
      <Button
        label={busy ? 'Working…' : connected ? 'Save' : picked.length > 1 ? 'Use these calendars' : 'Use this calendar'}
        disabled={busy || !picked.length}
        onPress={save}
      />
      {connected ? (
        <TextLink tone="warn" label="Stop using a calendar" disabled={busy} onPress={askToStop} />
      ) : (
        <Button variant="secondary" label="Type my week in instead" disabled={busy} onPress={() => router.back()} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
  },
  question: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
