import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Spacing } from '@/constants/theme';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { authClient } from '@/lib/auth';
import type { Connections } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

import { connectOura } from './connect-oura';

const hiddenKey = (userId: string) => `oura-offer-hidden.${userId.replace(/[^\w.-]/g, '_')}`;

/** The offer on Today. It goes once Oura is connected, or for good with "I don't use Oura". */
export function ConnectOuraCard({ onSynced }: { onSynced: () => void }) {
  const userId = authClient.useSession().data?.user.id;
  // The web preview has no log-in window that can come back to the app.
  if (!userId || Platform.OS === 'web') return null;
  return <Offer key={userId} userId={userId} onSynced={onSynced} />;
}

function Offer({ userId, onSynced }: { userId: string; onSynced: () => void }) {
  const { data, load } = useCached<Connections>('/api/connections');
  const { busy, notice, run } = useChange();
  // Hidden until the phone has answered, so the card doesn't flash by.
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    SecureStore.getItemAsync(hiddenKey(userId)).then(
      (saved) => setHidden(saved !== null),
      () => setHidden(false)
    );
  }, [userId]);

  const connected = data?.connections.some(({ provider }) => provider === 'oura') ?? false;
  // Once connected it stays while the first days come in, to say how that went.
  if (hidden || !data?.ouraAvailable || (connected && !busy && !notice)) return null;

  const connect = async () => {
    if (await run(() => connectOura(load))) onSynced();
  };
  const hide = () => {
    setHidden(true);
    SecureStore.setItemAsync(hiddenKey(userId), '1').catch(() => {});
  };
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {connected ? 'Oura' : 'Connect Oura'}
      </AppText>
      {connected ? (
        busy ? (
          <AppText tone="muted">Connected. Bringing in your last 90 days, which can take a minute.</AppText>
        ) : null
      ) : (
        <AppText tone="muted">
          Brings in your last 90 days of sleep, steps, active calories, HRV and resting heart rate, then keeps up by
          itself. You need an Oura Membership.
        </AppText>
      )}
      <NoticeText notice={notice} />
      {connected ? null : (
        <View style={styles.buttons}>
          <Button label={busy ? 'Connecting…' : 'Connect Oura'} disabled={busy} onPress={() => void connect()} />
          <Button
            variant="secondary"
            label="I don't use Oura"
            accessibilityHint="Hides this card. Oura stays under More, Connected devices"
            disabled={busy}
            onPress={hide}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  buttons: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
