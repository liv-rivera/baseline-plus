import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { TextLink } from '@/components/text-link';
import { Colors, Spacing } from '@/constants/theme';
import { Chips } from '@/features/settings/chips';
import { ACTIVITIES, findSwaps, GET_HELP, LENGTHS, TROUBLES, type Activity, type Swaps, type Trouble } from '@/features/swaps/swaps';

const lengths = LENGTHS.map((value) => ({ value, label: String(value) }));

/** Gentler versions of today's workout. All of it happens on the phone, and nothing is kept. */
export default function WorkoutSwapsScreen() {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [planned, setPlanned] = useState<number>(30);
  const [troubles, setTroubles] = useState<Trouble[]>([]);
  // After a crash the answer is rest, whatever was planned.
  const found = activity || troubles.includes('crash') ? findSwaps(activity ?? 'walk', planned, troubles) : null;

  return (
    <Screen title="A gentler workout" underBar>
      <AppText tone="muted">
        Say what you had planned and what&apos;s bothering you. Your choices stay on this phone and aren&apos;t saved.
      </AppText>
      <Card style={styles.questions}>
        <View style={styles.question}>
          <AppText variant="heading" accessibilityRole="header">
            What did you have planned?
          </AppText>
          <Chips
            single
            name="Planned workout"
            options={ACTIVITIES}
            picked={activity ? [activity] : []}
            onChange={([next]) => setActivity((next as Activity | undefined) ?? null)}
          />
          <AppText variant="label">Minutes</AppText>
          <Segmented label="Planned minutes" options={lengths} value={planned} onChange={setPlanned} />
        </View>
        <View style={styles.question}>
          <AppText variant="heading" accessibilityRole="header">
            What&apos;s bothering you?
          </AppText>
          <Chips
            name="What's bothering you"
            options={TROUBLES}
            picked={troubles}
            onChange={(next) => setTroubles(next as Trouble[])}
          />
        </View>
      </Card>

      {found ? (
        <Results found={found} />
      ) : (
        <AppText tone="muted">
          {activity ? 'Pick what is bothering you to see gentler versions.' : 'Pick a workout to see gentler versions.'}
        </AppText>
      )}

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

function Results({ found: { rest, swaps, why } }: { found: Swaps }) {
  return (
    <>
      <Card tone="soft">
        <AppText variant="heading" accessibilityRole="header">
          {rest.title}
        </AppText>
        <AppText>{rest.text}</AppText>
      </Card>
      {swaps.length ? (
        <Card style={styles.list}>
          {swaps.map(({ id, title, how, minutes }, index) => (
            <View key={id} style={[styles.swap, index > 0 && styles.divider]}>
              <AppText variant="heading">{title}</AppText>
              <AppText variant="label" tone="accent">
                Up to {minutes} minutes
              </AppText>
              <AppText tone="muted">{how}</AppText>
            </View>
          ))}
          <AppText style={[styles.swap, styles.divider]}>Stop if you feel worse. Stopping early is fine.</AppText>
        </Card>
      ) : null}
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {swaps.length ? 'Why these' : 'Why rest'}
        </AppText>
        {why.map(({ id, label, why: reason, source }) => (
          <View key={id} style={styles.why}>
            <AppText variant="label">{label}</AppText>
            <AppText tone="muted">{reason}</AppText>
            <TextLink role="link" label={source.title} onPress={() => openWebPage(source.url)} />
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  questions: {
    gap: Spacing.four,
  },
  question: {
    gap: Spacing.three,
  },
  list: {
    paddingVertical: Spacing.one,
    gap: 0,
  },
  swap: {
    gap: Spacing.one,
    paddingVertical: Spacing.three,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  why: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
});
