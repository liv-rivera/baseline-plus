import { useCallback, useState } from 'react';
import { Keyboard } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { explainConfirm, TOO_MANY } from '@/features/account/messages';
import { PasswordField } from '@/features/account/password-field';
import { authClient } from '@/lib/auth';
import { OFFLINE_MESSAGE } from '@/lib/offline';
import { useLoadOnShow } from '@/lib/use-load-on-show';

import { NoticeText } from './notice-text';
import { useChange } from './use-change';

/** The id of the linked Google account, null without one, or undefined when it can't be read. */
async function findGoogle(): Promise<string | null | undefined> {
  const { data } = await authClient.listAccounts().catch(() => ({ data: null }));
  return data ? (data.find((account) => account.providerId === 'google')?.id ?? null) : undefined;
}

/** Links or disconnects Google. The server only allows it just after a log-in, so it asks for the password first. */
export function GoogleCard({ email }: { email: string }) {
  const [google, setGoogle] = useState<string | null | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const { busy, notice, run } = useChange();
  const load = useCallback(async () => {
    const found = await findGoogle();
    if (found !== undefined) setGoogle(found);
  }, []);
  useLoadOnShow(load);

  if (google === undefined) return null;

  const change = async () => {
    Keyboard.dismiss();
    const changed = await run(async () => {
      if (!password) return { ok: false, text: 'Enter your password.' };
      const confirmed = await authClient.signIn.email({ email, password }).catch(() => ({ error: { status: 0 } }));
      if (confirmed.error) return { ok: false, text: explainConfirm(confirmed.error) };
      // Linking opens Google in the system's log-in window and waits until it closes.
      const result = await (
        google
          ? authClient.unlinkAccount({ accountId: google })
          : authClient.linkSocial({ provider: 'google', callbackURL: '/', errorCallbackURL: '/' })
      ).catch(() => ({ error: { status: 0 } }));
      if (result.error) {
        const { status } = result.error;
        if (status === 429) return { ok: false, text: TOO_MANY };
        return { ok: false, text: status ? "That didn't work. Please try again." : OFFLINE_MESSAGE };
      }
      const now = await findGoogle();
      if (now === undefined) return { ok: false, text: OFFLINE_MESSAGE };
      setGoogle(now);
      if (google) return now ? { ok: false, text: 'Google is still connected. Please try again.' } : 'Google is disconnected.';
      // Closing Google's window and choosing an account with another address look the same from here.
      return now
        ? 'Google is linked.'
        : { ok: false, text: `Google wasn't linked. Choose the Google account that uses ${email}.` };
    });
    if (!changed) return;
    setPassword('');
    setAsking(false);
  };

  const action = google ? 'Disconnect Google' : 'Link Google';
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Google
      </AppText>
      <AppText tone="muted">
        {google
          ? 'Connected. You can log in with Google or your password.'
          : 'Not connected. Link Google to log in without typing your password.'}
      </AppText>
      {asking ? (
        <>
          <AppText>Confirm it&apos;s you first.</AppText>
          <PasswordField label="Your Baseline+ password" value={password} onChangeText={setPassword} />
        </>
      ) : null}
      <NoticeText notice={notice} />
      <Button
        variant="secondary"
        label={busy ? 'Working…' : action}
        disabled={busy}
        onPress={() => (asking ? void change() : setAsking(true))}
      />
      {asking ? (
        <Button
          variant="secondary"
          label="Cancel"
          disabled={busy}
          onPress={() => {
            setAsking(false);
            setPassword('');
          }}
        />
      ) : null}
    </Card>
  );
}
