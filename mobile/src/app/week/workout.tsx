import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { Chips } from '@/features/settings/chips';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { ACTIVITIES } from '@/features/swaps/swaps';
import { useWeek, weekPath } from '@/features/week/use-week';
import { asItIs, daysFrom, isRest, mondayOf, workoutTitle } from '@/features/week/week';
import { api } from '@/lib/api';
import { shortDay } from '@/lib/dates';
import type { PlannedWorkout, WeekPlan, WorkoutDetails } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

const EFFORTS = [
  { value: 'easy', label: 'Easy' },
  { value: 'hard', label: 'Hard' },
] as const;

/** Adds a workout on `date`, or opens the one with `id`. */
export default function WorkoutScreen() {
  const params = useLocalSearchParams<{ monday?: string; date?: string; id?: string }>();
  const today = useLocalDay();
  const monday = params.monday ?? mondayOf(params.date ?? today);
  const { data, error, load, set } = useWeek(monday);
  const workout = data?.workouts.find(({ id }) => id === params.id);
  const title = params.id ? 'Your workout' : 'Add a workout';
  // It was just removed, and the screen is on its way out.
  if (!data || (params.id && !workout))
    return (
      <Screen title={title} underBar>
        {data ? <AppText>This workout has been removed.</AppText> : <Loading error={error} onRetry={load} />}
      </Screen>
    );
  return (
    <Screen title={title} underBar>
      <Form monday={monday} date={params.date ?? today} limits={data.limits} workout={workout} onSaved={set} />
    </Screen>
  );
}

type FormProps = {
  monday: string;
  date: string;
  limits: WeekPlan['limits'];
  workout?: PlannedWorkout;
  onSaved: (plan: WeekPlan) => void;
};

function Form({ monday, date: firstDate, limits, workout, onSaved }: FormProps) {
  const router = useRouter();
  const [activity, setActivity] = useState<WorkoutDetails['activity'] | null>(workout?.activity ?? null);
  const [name, setName] = useState(workout?.name ?? '');
  const [minutes, setMinutes] = useState(String(workout?.minutes ?? 30));
  const [hard, setHard] = useState(workout?.hard ?? false);
  const [date, setDate] = useState(workout?.date ?? firstDate);
  const { busy, notice, run } = useChange();

  const send = (path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) =>
    run(async () => {
      onSaved(await api<WeekPlan>(weekPath(monday, path), { method, body }));
      router.back();
      return null;
    });
  const save = () => {
    Keyboard.dismiss();
    if (!activity) return void run(async () => ({ ok: false, text: 'Pick a workout.' }));
    const body: WorkoutDetails = { date, activity, name, minutes: Number(minutes), hard };
    void send(workout ? `/workouts/${workout.id}` : '/workouts', workout ? 'PUT' : 'POST', body);
  };
  const change = (part: { done: boolean } | { lighter: null }) =>
    void send('/changes', 'PUT', { changes: [{ id: workout?.id, ...part }] });
  const askToRemove = () =>
    Alert.alert(
      'Remove this workout?',
      `It comes off your week. ${workout?.calendar ? 'It stays in your calendar.' : 'Nothing you have already logged is touched.'}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => void send(`/workouts/${workout?.id}`, 'DELETE') },
      ]
    );
  const now = workout ? asItIs(workout) : null;

  return (
    <>
      {workout?.lighter && now ? (
        <Card tone="soft">
          <AppText variant="heading" accessibilityRole="header">
            {isRest(now) ? 'You swapped this for rest' : `Now ${now.title}, up to ${now.minutes} min`}
          </AppText>
          <AppText>
            You first planned {workoutTitle(workout)}, {workout.minutes} min.
          </AppText>
          <Button
            variant="secondary"
            label="Go back to the original"
            disabled={busy}
            onPress={() => change({ lighter: null })}
          />
        </Card>
      ) : null}
      {workout && now && !isRest(now) ? (
        <Button
          variant="secondary"
          label={workout.done ? 'Not done after all' : 'Mark as done'}
          disabled={busy}
          onPress={() => change({ done: !workout.done })}
        />
      ) : null}
      {workout?.calendar ? (
        <AppText variant="small" tone="muted">
          From your calendar. What you change here stays until that entry changes, and your calendar isn&apos;t touched.
        </AppText>
      ) : null}
      <Card>
        <AppText variant="label">Workout</AppText>
        <Chips
          single
          name="Workout"
          options={ACTIVITIES}
          picked={activity ? [activity] : []}
          onChange={([next]) => setActivity((next as WorkoutDetails['activity'] | undefined) ?? null)}
        />
        <TextField
          label="Your name for it"
          hint="Optional"
          value={name}
          onChangeText={setName}
          maxLength={limits.name}
          placeholder="Long run"
        />
        <TextField
          label="Minutes"
          value={minutes}
          onChangeText={(text) => setMinutes(text.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={3}
        />
        <AppText variant="label">Effort</AppText>
        <Segmented
          label="Effort"
          options={EFFORTS}
          value={hard ? 'hard' : 'easy'}
          onChange={(next) => setHard(next === 'hard')}
        />
      </Card>
      <Card>
        <AppText variant="label">Day</AppText>
        <Chips
          single
          name="Day"
          options={daysFrom(monday).map((day) => ({ id: day, label: shortDay(day) }))}
          picked={[date]}
          onChange={([next]) => next && setDate(next)}
        />
      </Card>
      <NoticeText notice={notice} />
      <Button label={busy ? 'Saving…' : 'Save workout'} disabled={busy} onPress={save} />
      {workout ? <TextLink tone="warn" label="Remove this workout" disabled={busy} onPress={askToRemove} /> : null}
    </>
  );
}
