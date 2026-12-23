import { useState } from 'react';
import { Alert } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { explainDelete } from '@/features/account/messages';
import { forgetAccount } from '@/features/account/forget-account';
import { FormError } from '@/features/account/form-error';
import { PasswordField } from '@/features/account/password-field';
import { authClient } from '@/lib/auth';
import { webUrl } from '@/lib/config';

export default function DeleteAccountScreen() {
  const user = authClient.useSession().data?.user;
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (pending || !user) return;
    if (!password) return setError('Enter your current password.');
    if (confirmation.trim() !== 'DELETE') return setError('Type DELETE in capitals to confirm.');
    setPending(true);
    setError('');
    try {
      const result = await authClient.deleteUser({
        password,
        // The server only deletes the account this screen was showing.
        fetchOptions: { headers: { 'x-baseline-confirm-deletion': user.id } },
      });
      if (result.error) {
        setError(explainDelete(result.error));
        setPending(false);
        return;
      }
    } catch {
      setError(explainDelete({ status: 0 }));
      setPending(false);
      return;
    }
    // The account is gone. This clears the phone's copy of the log-in, even without a connection.
    await authClient.signOut().catch(() => {});
    // After the log-out, or a screen that's still up could write its note again.
    await forgetAccount(user.id);
    Alert.alert('Account deleted', 'Your account and everything in it have been deleted.');
  };

  return (
    <Screen title="Delete account" underBar>
      <AppText>
        This deletes {user?.email} for good: your records, check-ins, profile photo and sign-in methods.
        You&apos;ll be logged out everywhere. It can&apos;t be undone.
      </AppText>
      <AppText tone="muted">
        Nothing in Apple Health changes. If you want a copy of your records, download it on the website
        first.
      </AppText>
      <TextLink
        role="link"
        label="Download my records"
        onPress={() => openWebPage(webUrl('/home/settings/data'))}
      />
      <TextLink
        role="link"
        label="What deleting covers"
        onPress={() => openWebPage(webUrl('/privacy-guide'))}
      />
      <Card>
        <PasswordField label="Current password" value={password} onChangeText={setPassword} />
        <TextField
          label="Type DELETE to confirm"
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
        />
        <FormError message={error} />
        <Button
          variant="danger"
          label={pending ? 'Deleting…' : 'Delete my account'}
          disabled={pending}
          onPress={remove}
        />
      </Card>
    </Screen>
  );
}
