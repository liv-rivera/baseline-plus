import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { explainSave } from '@/features/account/messages';
import { GoogleCard } from '@/features/settings/google-card';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { authClient } from '@/lib/auth';

/** As on the website. */
const NAME_MAX = 60;

const longDate = (date: Date | string) =>
  new Date(date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

export default function AccountScreen() {
  const router = useRouter();
  const user = authClient.useSession().data?.user;
  // Logging out leaves this screen a moment later than it clears the session.
  if (!user) return null;
  return (
    <Screen title="Account" underBar>
      <NameCard name={user.name} />
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Email
        </AppText>
        <AppText>
          {user.email} ({user.emailVerified ? 'verified' : 'not verified'})
        </AppText>
        <AppText variant="small" tone="muted">
          To change it, write to hello@baselineplus.app from this address and we&apos;ll move your account over.
        </AppText>
        <AppText variant="small" tone="muted">
          Member since {longDate(user.createdAt)}
        </AppText>
      </Card>
      <LinkList
        rows={[
          { label: 'Change password', onPress: () => router.push('/settings/password') },
          { label: 'Profile photo', detail: 'Opens the website, where you log in once more', webPath: '/home/settings/account' },
        ]}
      />
      <GoogleCard email={user.email} />
      <OtherDevices />
      <TextLink
        tone="warn"
        label="Delete account"
        style={{ alignSelf: 'center' }}
        onPress={() => router.push('/delete-account')}
      />
    </Screen>
  );
}

function NameCard({ name }: { name: string }) {
  const [value, setValue] = useState(name);
  const { busy, notice, run } = useChange();
  const trimmed = value.trim();
  const save = () => {
    Keyboard.dismiss();
    void run(async () => {
      const result = await authClient.updateUser({ name: trimmed }).catch(() => ({ error: { status: 0 } }));
      return result.error ? { ok: false, text: explainSave(result.error) } : 'Name saved.';
    });
  };
  return (
    <Card>
      <TextField
        label="Name"
        value={value}
        onChangeText={setValue}
        maxLength={NAME_MAX}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
      />
      <NoticeText notice={notice} />
      <Button
        variant="secondary"
        label={busy ? 'Saving…' : 'Save name'}
        disabled={busy || !trimmed || trimmed === name}
        onPress={save}
      />
    </Card>
  );
}

function OtherDevices() {
  const { busy, notice, run } = useChange();
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Other devices
      </AppText>
      <AppText tone="muted">Lost a phone or logged in on a shared computer? Log out everywhere except here.</AppText>
      <NoticeText notice={notice} />
      <Button
        variant="secondary"
        label={busy ? 'Logging out…' : 'Log out other devices'}
        disabled={busy}
        onPress={() =>
          void run(async () => {
            const result = await authClient.revokeOtherSessions().catch(() => ({ error: { status: 0 } }));
            return result.error
              ? { ok: false, text: explainSave(result.error) }
              : 'Logged out everywhere else. This phone stays logged in.';
          })
        }
      />
    </Card>
  );
}
