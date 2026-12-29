import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { useOutbox, useOutboxState } from '@/features/check-in/outbox-provider';
import { plansOnPhone } from '@/features/events/plans-on-phone';
import { HealthSettingsCard } from '@/features/health/health-card';
import { ReminderCard } from '@/features/reminder/reminder-card';
import { authClient } from '@/lib/auth';
import { API_URL } from '@/lib/config';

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
    if (session) plansOnPhone.write(session.user.id, null);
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

      <LinkList
        rows={[
          {
            label: 'Your week',
            detail: 'Plan your workouts, and lighten them on a rough day',
            onPress: () => router.push('/week'),
          },
          {
            label: 'Events',
            detail: 'Plan a race, a long ride or any big day',
            onPress: () => router.push('/events'),
          },
        ]}
      />

      <ReminderCard />

      <HealthSettingsCard />

      <LinkList
        rows={[
          { label: 'Account', detail: 'Name, password, Google, other devices', onPress: () => router.push('/settings/account') },
          { label: 'About you', detail: 'Age, conditions and goals', onPress: () => router.push('/settings/about-you') },
          { label: 'Notes for a coach or doctor', detail: 'Optional. One page about you to hand over', onPress: () => router.push('/settings/coach-notes') },
          { label: 'Daily check-in', detail: 'Questions, time of day and units', onPress: () => router.push('/settings/check-in') },
          { label: 'Connected devices', detail: 'Oura and Garmin', onPress: () => router.push('/settings/connections') },
          { label: 'Data & privacy', detail: 'Download or delete your records', onPress: () => router.push('/settings/data') },
          { label: 'Plan', onPress: () => router.push('/settings/plan') },
        ]}
      />

      <AppText variant="small" tone="muted">
        These open the website, where you log in once more.
      </AppText>
      <LinkList
        rows={[
          { label: 'Full dashboard', webPath: '/home' },
          { label: 'Import health data', webPath: '/home/import' },
          { label: 'Help', webPath: '/help' },
          { label: 'Privacy', webPath: '/privacy' },
        ]}
      />

      <View style={styles.footer}>
        <AppText variant="small" tone="muted">
          Baseline+ {version} · {host}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: {
    marginTop: Spacing.two,
  },
  footer: {
    alignItems: 'center',
    marginTop: Spacing.two,
  },
});
