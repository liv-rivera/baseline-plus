import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Spacing } from '@/constants/theme';
import { useHealth } from '@/features/health/health-provider';
import { authClient } from '@/lib/auth';
import type { CheckInProgress, Connections, TodaySummary } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

import { nothingYet } from './nothing-yet';

/** Kept per account, so each new account on this phone gets the set-up screen once. */
export const setUpSeenKey = (userId: string) => `device-set-up-seen.${userId.replace(/[^\w.-]/g, '_')}`;

/**
 * For an account with nothing in it yet. It opens the set-up screen the first time, and after
 * that stays on Today as a card until there's any data or connection.
 */
export function SetUpCard({ summary, progress }: { summary: TodaySummary; progress: CheckInProgress | null }) {
  const router = useRouter();
  const userId = authClient.useSession().data?.user.id;
  const { data: connections } = useCached<Connections>('/api/connections');
  const { state: health } = useHealth();
  const empty = nothingYet(summary, progress, connections, health?.phase ?? null);

  useEffect(() => {
    if (!empty || !userId) return;
    let stopped = false;
    const openOnce = async () => {
      const key = setUpSeenKey(userId);
      if ((await SecureStore.getItemAsync(key)) !== null) return;
      // Written first: if the phone can't remember it, the screen must not open every time.
      await SecureStore.setItemAsync(key, '1');
      if (!stopped) router.push('/set-up');
    };
    openOnce().catch(() => {});
    return () => {
      stopped = true;
    };
  }, [empty, userId, router]);

  if (!empty) return null;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Bring in your data
      </AppText>
      <AppText tone="muted">Connect Apple Health, Oura or another device, and your days fill in by themselves.</AppText>
      <View style={styles.action}>
        <Button label="Connect a device" onPress={() => router.push('/settings/connections')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  action: {
    marginTop: Spacing.two,
  },
});
