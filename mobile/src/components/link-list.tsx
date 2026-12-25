import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Colors, Spacing } from '@/constants/theme';
import { webUrl } from '@/lib/config';

type Row = {
  /** Set when two rows can have the same label. */
  id?: string;
  label: string;
  /** What it's set to now, or a few words on what's inside. */
  detail?: string;
} & ({ onPress: () => void } | { webPath: string });

/** A card of rows that each open something: a screen, or a page on the website. */
export function LinkList({ rows }: { rows: Row[] }) {
  return (
    <Card style={styles.list}>
      {rows.map((row, index) => (
        <Pressable
          key={row.id ?? row.label}
          accessibilityRole={'webPath' in row ? 'link' : 'button'}
          onPress={'webPath' in row ? () => openWebPage(webUrl(row.webPath)) : row.onPress}
          style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}>
          <View style={styles.text}>
            <AppText>{row.label}</AppText>
            {row.detail ? (
              <AppText variant="small" tone="muted">
                {row.detail}
              </AppText>
            ) : null}
          </View>
          <AppText tone="muted" aria-hidden>
            ›
          </AppText>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: 0,
    gap: 0,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  text: {
    flex: 1,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  pressed: {
    opacity: 0.6,
  },
});
