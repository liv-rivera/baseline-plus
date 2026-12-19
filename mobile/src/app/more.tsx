import Constants from 'expo-constants';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Screen } from '@/components/screen';
import { Colors, Spacing } from '@/constants/theme';
import { API_URL, webUrl } from '@/lib/config';

const links = [
  { label: 'Full dashboard', path: '/home' },
  { label: 'Import Apple Health', path: '/home/import' },
  { label: 'Settings', path: '/home/settings' },
  { label: 'Help', path: '/help' },
  { label: 'Privacy', path: '/privacy' },
] as const;

export default function MoreScreen() {
  const version = Constants.expoConfig?.version ?? '';
  const host = API_URL.replace(/^https?:\/\//, '');

  return (
    <Screen title="More" subtitle="Baseline+ on the web">
      <Card style={styles.list}>
        {links.map(({ label, path }, index) => (
          <Pressable
            key={path}
            accessibilityRole="link"
            onPress={() => openWebPage(webUrl(path))}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.divider,
              pressed && styles.pressed,
            ]}>
            <AppText>{label}</AppText>
            <AppText tone="muted" aria-hidden>
              ›
            </AppText>
          </Pressable>
        ))}
      </Card>

      <View style={styles.footer}>
        <AppText variant="small" tone="muted">
          Baseline+ {version} · {host}
        </AppText>
      </View>
    </Screen>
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
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  pressed: {
    opacity: 0.6,
  },
  footer: {
    alignItems: 'center',
    marginTop: Spacing.two,
  },
});
