import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';
import type { CheckInQuestions } from '@/lib/types';

import { SmallButton } from './small-button';

/** Ready-made groups of questions. Closed at first, because there are many. */
export function StarterSets({
  sets,
  busy,
  onAdd,
}: {
  sets: CheckInQuestions['starterSets'];
  busy: boolean;
  onAdd: (id: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  if (!sets.length) return null;
  if (!open) return <Button variant="secondary" label={`Starter sets (${sets.length})`} onPress={() => setOpen(true)} />;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Starter sets
      </AppText>
      <AppText variant="small" tone="muted">
        Questions people with these conditions often track. They&apos;re a starting point, not a clinical list, and
        questions you already have are left alone.
      </AppText>
      {sets.map((set) => (
        <View key={set.id} style={styles.set}>
          <View accessible style={styles.text}>
            <AppText variant="label">{set.name}</AppText>
            <AppText variant="small" tone="muted">
              {set.description}
            </AppText>
            <AppText variant="small">Adds {set.adds.join(', ')}.</AppText>
          </View>
          <SmallButton
            label="Add"
            spoken={`Add the ${set.name} starter set`}
            disabled={busy}
            onPress={() => void onAdd(set.id)}
          />
        </View>
      ))}
      <Button variant="secondary" label="Close starter sets" onPress={() => setOpen(false)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  set: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
