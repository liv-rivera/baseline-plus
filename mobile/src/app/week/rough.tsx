import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Chips } from '@/features/settings/chips';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { GET_HELP, TROUBLES, type Trouble } from '@/features/swaps/swaps';
import { daysAfter, REST, todayOptions, type Suggestion } from '@/features/week/lighter';
import { OptionList } from '@/features/week/option-list';
import { useWeek, weekPath } from '@/features/week/use-week';
import { isRest, mondayOf, stillToDo, workoutTitle } from '@/features/week/week';
import { WorkoutRow } from '@/features/week/workout-row';
import { api } from '@/lib/api';
import { shortDay } from '@/lib/dates';
import type { Lighter, WeekPlan } from '@/lib/types';
import { useLocalDay } from '@/lib/use-local-day';

/** A rough day: pick what's bothering you, swap today's workout, then look at the next two days. */
export default function RoughDayScreen() {
  const today = useLocalDay();
  const monday = mondayOf(today);
  const { data, error, load, set } = useWeek(monday);
  if (!data)
    return (
      <Screen title="What's bothering you?" underBar>
        <Loading error={error} onRetry={load} />
      </Screen>
    );
  return <RoughDay plan={data} monday={monday} today={today} onSaved={set} />;
}

type Props = { plan: WeekPlan; monday: string; today: string; onSaved: (plan: WeekPlan) => void };

/** What to do with a later workout: the suggestion, rest, or nothing. */
type Later = 'lighter' | 'rest' | 'keep';

function RoughDay({ plan: { workouts, crashProne }, monday, today, onSaved }: Props) {
  const router = useRouter();
  const [troubles, setTroubles] = useState<Trouble[]>([]);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [later, setLater] = useState<Record<string, Later>>({});
  const [step, setStep] = useState<'today' | 'week'>('today');
  const { busy, notice, run } = useChange();

  const todays = stillToDo(workouts, today).map((workout) => {
    const options = todayOptions(workout, troubles, crashProne);
    const picked = options[picks[workout.id] ?? 0] ?? null;
    return { workout, options, picked };
  });
  const suggestions = daysAfter(workouts, today, troubles, crashProne);

  // The suggestions depend on what was picked, so earlier answers no longer fit.
  const pickTroubles = (next: string[]) => {
    setTroubles(next as Trouble[]);
    setPicks({});
    setLater({});
  };
  const chosen = ({ workout, lighter }: Suggestion): Lighter | null => {
    const choice = later[workout.id] ?? 'lighter';
    if (choice === 'keep') return null;
    return choice === 'rest' ? REST : lighter;
  };

  const save = (withLater: boolean) =>
    void run(async () => {
      const changes = todays.flatMap(({ workout, picked }) =>
        picked ? [{ id: workout.id, lighter: { title: picked.title, minutes: picked.minutes } }] : []
      );
      if (withLater)
        for (const suggestion of suggestions) {
          const lighter = chosen(suggestion);
          if (lighter) changes.push({ id: suggestion.workout.id, lighter });
        }
      onSaved(await api<WeekPlan>(weekPath(monday, '/changes'), { method: 'PUT', body: { changes } }));
      router.back();
      return null;
    });

  if (!todays.length)
    return (
      <Screen title="Nothing left today" underBar>
        <AppText tone="muted">There&apos;s no workout left to swap today.</AppText>
        <Button variant="secondary" label="Back to your week" onPress={() => router.back()} />
      </Screen>
    );

  if (step === 'week')
    return (
      <Screen key="week" title="A gentler week" subtitle="Nothing changes until you save" underBar>
        <Card>
          {todays.map(({ workout, picked }, index) =>
            picked ? (
              <WorkoutRow
                key={workout.id}
                date={today}
                today={today}
                workout={workout}
                lighter={picked}
                showDay={index === 0}
                divider={index > 0}
              />
            ) : null
          )}
        </Card>
        {suggestions.map((suggestion) => {
          const { workout, lighter } = suggestion;
          const choices: Later[] = isRest(lighter) ? ['lighter', 'keep'] : ['lighter', 'rest', 'keep'];
          const now = workout.lighter ?? { title: workoutTitle(workout), minutes: workout.minutes };
          return (
            <Card key={workout.id}>
              <AppText variant="heading" accessibilityRole="header">
                {shortDay(workout.date)}
              </AppText>
              <OptionList
                name={`${shortDay(workout.date)}, ${now.title}`}
                options={choices.map((choice) =>
                  choice === 'keep'
                    ? { label: `Keep ${now.title}`, detail: `${now.minutes} min, and decide on the day` }
                    : choice === 'rest' || isRest(lighter)
                      ? { label: 'Rest', detail: 'A perfectly good choice' }
                      : { label: lighter.title, detail: `Up to ${lighter.minutes} min` }
                )}
                picked={choices.indexOf(later[workout.id] ?? 'lighter')}
                onPick={(index) => setLater({ ...later, [workout.id]: choices[index] })}
              />
            </Card>
          );
        })}
        <Card tone="soft">
          <AppText variant="heading" accessibilityRole="header">
            You don&apos;t have to make it up
          </AppText>
          <AppText>
            What you skip today isn&apos;t added to another day. The rest of your week stays as you planned it.
          </AppText>
        </Card>
        <NoticeText notice={notice} />
        <Button label={busy ? 'Saving…' : 'Save this week'} disabled={busy} onPress={() => save(true)} />
        {suggestions.length ? (
          <Button variant="secondary" label="Change today only" disabled={busy} onPress={() => save(false)} />
        ) : null}
        <Button variant="secondary" label="Back" disabled={busy} onPress={() => setStep('today')} />
      </Screen>
    );

  return (
    <Screen key="today" title="What's bothering you?" underBar>
      <Chips name="What's bothering you" options={TROUBLES} picked={troubles} onChange={pickTroubles} />
      <AppText variant="small" tone="muted">
        This isn&apos;t saved. Only the workout you choose is.
      </AppText>
      {troubles.length
        ? todays.map(({ workout, options }) => (
            <Card key={workout.id}>
              <AppText variant="heading" accessibilityRole="header">
                Instead of {workoutTitle(workout)}, {workout.minutes} min
              </AppText>
              <OptionList
                name={`Instead of ${workoutTitle(workout)}`}
                options={options.map(({ title, how, minutes }) => ({
                  label: title,
                  detail: minutes ? `Up to ${minutes} min. ${how}` : how,
                }))}
                picked={picks[workout.id] ?? 0}
                onPick={(index) => setPicks({ ...picks, [workout.id]: index })}
              />
            </Card>
          ))
        : null}
      {crashProne && troubles.length ? (
        <AppText variant="small" tone="muted">
          Kept to half or less, because About you says you have ME/CFS or Long COVID, where setbacks can show up a day or
          two after effort.
        </AppText>
      ) : null}
      <Button
        label={suggestions.length ? 'See the next two days' : 'Continue'}
        disabled={!troubles.length}
        onPress={() => setStep('week')}
      />
      <Card>
        <AppText variant="label" tone="warn">
          When not to exercise
        </AppText>
        <AppText>{GET_HELP}</AppText>
      </Card>
      <AppText variant="small" tone="muted">
        These are general ideas, not medical advice, and no clinician has reviewed them yet. If your care team has given
        you a plan, theirs comes first.
      </AppText>
    </Screen>
  );
}
