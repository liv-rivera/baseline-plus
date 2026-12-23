import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Screen } from '@/components/screen';
import { TextLink } from '@/components/text-link';
import { Colors, Spacing } from '@/constants/theme';
import { useOutbox, useOutboxState } from '@/features/check-in/outbox-provider';
import { HealthSettingsCard } from '@/features/health/health-card';
import { authClient } from '@/lib/auth';
import { API_URL, webUrl } from '@/lib/config';

const links = [
  { label: 'Full dashboard', path: '/home' },
  { label: 'Import health data', path: '/home/import' },
  { label: 'Settings', path: '/home/settings' },
  { label: 'Help', path: '/help' },
  { label: 'Privacy', path: '/privacy' },
] as const;

export default function MoreScreen() {
  const version = Constants.expoConfig?.version ?? '';
  const host = API_URL.replace(/^https?:\/\//, '');
  const { data: session } = authClient.useSession();
  const outbox = useOutbox();
  const unsent = useOutboxState().waiting.length;
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const logOut = async () => {
    setLeaving(true);
    // The app forgets the session even when the server can't be reached.
    await authClient.signOut().catch(() => {});
    outbox.forgetCopy();
    setLeaving(false);
  };

  return (
    <Screen title="More" subtitle="Your account">
      <Card>
        <AppText variant="heading">{session?.user.name}</AppText>
        <AppText tone="muted">{session?.user.email}</AppText>
        {unsent ? (
          <AppText variant="small" tone="muted">
            {unsent === 1 ? 'One check-in is' : `${unsent} check-ins are`} still waiting to be sent. If you log
            out, {unsent === 1 ? 'it stays' : 'they stay'} on this phone until you log in here again.
          </AppText>
        ) : null}
        <View style={styles.action}>
          <Button
            variant="secondary"
            label={leaving ? 'Logging out…' : 'Log out'}
            disabled={leaving}
            onPress={logOut}
          />
        </View>
      </Card>

      <HealthSettingsCard />

      <Card style={styles.list}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/check-in-questions')}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <AppText>Check-in questions</AppText>
          <AppText tone="muted" aria-hidden>
            ›
          </AppText>
        </Pressable>
      </Card>

      <AppText variant="small" tone="muted">
        These open the website, where you log in once more.
      </AppText>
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
        <TextLink tone="warn" label="Delete account" onPress={() => router.push('/delete-account')} />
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
  action: {
    marginTop: Spacing.two,
  },
  footer: {
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
});
