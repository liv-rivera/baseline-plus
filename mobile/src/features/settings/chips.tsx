import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = {
  /** The question, read out before the choices. */
  name: string;
  options: { id: string; label: string }[];
  picked: string[];
  onChange: (picked: string[]) => void;
  /** Only one at a time. Tapping it again takes it back. */
  single?: boolean;
};

/** Choices that wrap onto as many lines as they need. */
export function Chips({ name, options, picked, onChange, single }: Props) {
  return (
    <View accessibilityRole={single ? 'radiogroup' : undefined} accessibilityLabel={name} style={styles.wrap}>
      {options.map(({ id, label }) => {
        const selected = picked.includes(id);
        const others = single ? [] : picked.filter((other) => other !== id);
        return (
          <Pressable
            key={id}
            accessibilityRole={single ? 'radio' : 'checkbox'}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(selected ? others : [...others, id])}
            style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}>
            <AppText variant="label" style={selected && styles.selectedText}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    maxWidth: '100%',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
  },
  selected: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentSoft,
  },
  selectedText: {
    color: Colors.accentPressed,
  },
  pressed: {
    opacity: 0.7,
  },
});
