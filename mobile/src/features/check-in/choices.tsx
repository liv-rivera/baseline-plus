import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type Choice<T> = {
  value: T;
  /** What the button shows: a number, a face, Yes or No. */
  label: string;
  /** A short description under the label. */
  caption?: string;
  /** What VoiceOver reads. */
  spoken: string;
};

const tap = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

/** A row of tap-to-answer buttons. Tapping the chosen one again takes the answer back. */
export function Choices<T extends number | boolean>({
  name,
  choices,
  value,
  onChange,
  perRow,
}: {
  name: string;
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  /** How many buttons fit on a row. The rest wrap. */
  perRow: number;
}) {
  const rows: (Choice<T> | null)[][] = [];
  for (let i = 0; i < choices.length; i += perRow) {
    const row: (Choice<T> | null)[] = choices.slice(i, i + perRow);
    while (row.length < perRow) row.push(null);
    rows.push(row);
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name} style={styles.rows}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((choice, c) => {
            if (!choice) return <View key={`gap-${c}`} style={styles.cell} />;
            const selected = value === choice.value;
            return (
              <Pressable
                key={choice.label}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={choice.spoken}
                onPress={() => {
                  tap();
                  onChange(selected ? null : choice.value);
                }}
                style={({ pressed }) => [
                  styles.cell,
                  styles.button,
                  selected && styles.selected,
                  pressed && styles.pressed,
                ]}>
                <AppText
                  variant={choice.caption ? 'heading' : 'label'}
                  maxFontSizeMultiplier={1.4}
                  style={selected && styles.selectedText}>
                  {choice.label}
                </AppText>
                {choice.caption ? (
                  <AppText
                    variant="small"
                    tone="muted"
                    maxFontSizeMultiplier={1.4}
                    style={[styles.caption, selected && styles.selectedText]}>
                    {choice.caption}
                  </AppText>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  cell: {
    flex: 1,
  },
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.two,
    borderRadius: Radius.small,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
  },
  selected: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentSoft,
  },
  pressed: {
    opacity: 0.7,
  },
  selectedText: {
    color: Colors.accentPressed,
  },
  caption: {
    textAlign: 'center',
  },
});
