import { Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Loading } from '@/components/loading';
import { TextLink } from '@/components/text-link';
import { Spacing } from '@/constants/theme';
import { HealthSettingsCard } from '@/features/health/health-card';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import { webUrl } from '@/lib/config';
import type { Connections } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

import { connectOura, SYNC_TIMEOUT_MS } from './connect-oura';

const SERVICES = [
  {
    provider: 'oura',
    name: 'Oura',
    brings: 'Steps, active calories, sleep, breathing sessions, HRV and resting heart rate.',
  },
  {
    provider: 'garmin',
    name: 'Garmin',
    brings: 'Steps, active calories, sleep, breathwork, overnight HRV and resting heart rate.',
  },
] as const;

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Every way to bring days in, with Apple Health first since it needs no other account. */
export function DeviceList() {
  const { data, error, load } = useCached<Connections>('/api/connections');
  return (
    <>
      <HealthSettingsCard />
      {data ? (
        SERVICES.map((service) => (
          <Service
            key={service.provider}
            {...service}
            connection={data.connections.find(({ provider }) => provider === service.provider) ?? null}
            available={service.provider === 'oura' && data.ouraAvailable}
            onChanged={load}
          />
        ))
      ) : (
        <Loading error={error} onRetry={load} />
      )}
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Strava and other files
        </AppText>
        <AppText tone="muted">Strava exports and spreadsheets are imported on the website, where you log in once more.</AppText>
        <TextLink role="link" label="Import a file on the website" onPress={() => openWebPage(webUrl('/home/import'))} />
      </Card>
    </>
  );
}

function Service({
  provider,
  name,
  brings,
  connection,
  available,
  onChanged,
}: (typeof SERVICES)[number] & {
  connection: Connections['connections'][number] | null;
  /** Anyone can connect it. */
  available: boolean;
  onChanged: () => Promise<void>;
}) {
  const { busy, notice, run } = useChange();
  const change = async (method: 'POST' | 'DELETE') => {
    await run(async () => {
      const { ok, message } = await api<{ ok: boolean; message: string }>(`/api/connections/${provider}`, {
        method,
        timeoutMs: SYNC_TIMEOUT_MS,
      });
      return { ok, text: message };
    });
    await onChanged();
  };
  const live = connection && !connection.needsReconnect;
  // The web preview has no log-in window that can come back to the app.
  const inApp = provider === 'oura' && available && Platform.OS !== 'web';
  const connect = async () => {
    await run(() => connectOura(onChanged));
    await onChanged();
  };
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {name}
      </AppText>
      <AppText tone="muted">{brings}</AppText>
      {connection ? (
        <AppText>
          {live ? 'Connected. ' : 'Needs attention. '}
          {connection.lastSyncedAt
            ? `Last synced ${when(connection.lastSyncedAt)}.`
            : live && busy
              ? 'Bringing in your last 90 days, which can take a minute.'
              : 'Not synced yet.'}
        </AppText>
      ) : null}
      {connection?.problem && !notice ? <NoticeText notice={{ ok: false, text: connection.problem }} /> : null}
      <NoticeText notice={notice} />
      {connection ? (
        <View style={styles.buttons}>
          {live ? (
            <Button
              variant="secondary"
              label={busy ? 'Working…' : 'Sync now'}
              disabled={busy}
              onPress={() => void change('POST')}
            />
          ) : null}
          <Button
            variant="secondary"
            label="Disconnect"
            accessibilityHint="Days it already added stay"
            disabled={busy}
            onPress={() => void change('DELETE')}
          />
        </View>
      ) : null}
      {live ? null : inApp ? (
        <>
          <AppText tone="muted">
            You log in at Oura and approve there. Oura only shares data while you have an Oura Membership.
          </AppText>
          <Button
            label={busy ? 'Connecting…' : connection ? 'Connect Oura again' : 'Connect Oura'}
            disabled={busy}
            onPress={() => void connect()}
          />
        </>
      ) : (
        <>
          {connection || available ? (
            <AppText tone="muted">{name} connects on the website, where you log in once more.</AppText>
          ) : (
            <AppText tone="muted">Not available yet. You can import a {name} export file on the website for now.</AppText>
          )}
          <TextLink
            role="link"
            label={connection || available ? `Connect ${name} on the website` : 'Import a file on the website'}
            onPress={() =>
              openWebPage(webUrl(connection || available ? '/home/settings/connections' : '/home/import'))
            }
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
