import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';
import type { CheckInField } from '@/lib/types';

import type { QuestionsEditor } from './editor';
import { SmallButton } from './small-button';

const KINDS: Record<CheckInField['kind'], string> = {
  score: 'Score 1 to 5',
  faces: 'Faces 😞 to 😃',
  yes_no: 'Yes or no',
  number: 'Number',
  notes: 'Tags and a note',
};

type Props = { fields: CheckInField[]; busy: boolean; editor: QuestionsEditor };

/** The questions on the check-in, in order. */
export function ShownQuestions({ fields, busy, editor }: Props) {
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        On your check-in
      </AppText>
      {fields.length ? null : <AppText tone="muted">Nothing yet. Add a question or a starter set below.</AppText>}
      {fields.map((field, index) => (
        <View key={field.id} style={[styles.row, index > 0 && styles.divider]}>
          <Name field={field} />
          <View style={styles.actions}>
            <Arrow
              label={`Move ${field.label} up`}
              symbol="↑"
              disabled={busy || index === 0}
              onPress={() => void editor.move(field.id, -1)}
            />
            <Arrow
              label={`Move ${field.label} down`}
              symbol="↓"
              disabled={busy || index === fields.length - 1}
              onPress={() => void editor.move(field.id, 1)}
            />
            <SmallButton
              label="Hide"
              spoken={`Hide ${field.label}`}
              disabled={busy}
              onPress={() => void editor.setHidden(field.id, true)}
            />
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Questions taken off the check-in, with a way back. */
export function HiddenQuestions({ fields, busy, editor }: Props) {
  if (!fields.length) return null;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Hidden
      </AppText>
      {fields.map((field, index) => (
        <View key={field.id} style={[styles.row, index > 0 && styles.divider]}>
          <Name field={field} />
          <SmallButton
            label="Show again"
            spoken={`Show ${field.label} again`}
            disabled={busy}
            onPress={() => void editor.setHidden(field.id, false)}
          />
        </View>
      ))}
    </Card>
  );
}

function Name({ field }: { field: CheckInField }) {
  return (
    <View accessible style={styles.name}>
      <AppText variant="label">{field.label}</AppText>
      <AppText variant="small" tone="muted">
        {KINDS[field.kind]}
        {field.unit ? ` (${field.unit})` : ''}
      </AppText>
    </View>
  );
}

function Arrow({
  label,
  symbol,
  disabled,
  onPress,
}: {
  label: string;
  symbol: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed, disabled && styles.off]}>
      <AppText variant="heading" maxFontSizeMultiplier={1.3}>
        {symbol}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  name: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  off: {
    opacity: 0.25,
  },
});
