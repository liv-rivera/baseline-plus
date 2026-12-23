import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { AuthScreen } from '@/features/account/auth-screen';
import { FormError } from '@/features/account/form-error';
import { cleanEmail, explainEmail } from '@/features/account/messages';
import { authClient } from '@/lib/auth';
import { webUrl } from '@/lib/config';
import { OFFLINE_MESSAGE } from '@/lib/offline';

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  const submit = async () => {
    if (pending) return;
    const address = cleanEmail(email);
    if (!address) {
      setError('Enter your email.');
      return;
    }
    setPending(true);
    setError('');
    try {
      // The new password is chosen on the website. The link carries a one-time key, and iOS
      // can't promise that a baselineplus:// link opens this app and not another one.
      const result = await authClient.requestPasswordReset({
        email: address,
        redirectTo: webUrl('/recover?from=app'),
      });
      if (result.error) setError(explainEmail(result.error));
      else setSentTo(address);
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setPending(false);
    }
  };

  if (sentTo)
    return (
      <AuthScreen
        title="Check your email"
        intro={`If an account uses ${sentTo}, a reset link is on its way. It works once, for 30 minutes.`}>
        <AppText>
          Open the link, choose a new password on the page it opens, then come back here and log in with
          it. Your other devices are logged out.
        </AppText>
        <Button label="Back to log in" onPress={() => router.back()} />
        <Button variant="secondary" label="Send it again" onPress={() => setSentTo('')} />
      </AuthScreen>
    );

  return (
    <AuthScreen
      title="Reset your password"
      intro="Enter your account's email and we'll send you a link to choose a new password.">
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        maxLength={254}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      <FormError message={error} />
      <Button label={pending ? 'Sending…' : 'Send reset link'} disabled={pending} onPress={submit} />
    </AuthScreen>
  );
}
