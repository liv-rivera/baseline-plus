import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, type TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { GoogleButton } from '@/components/google-button';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { Spacing } from '@/constants/theme';
import { AuthScreen } from '@/features/account/auth-screen';
import { CheckEmail } from '@/features/account/check-email';
import { FormError } from '@/features/account/form-error';
import { cleanEmail, explainLogIn, isUnverified, TOO_MANY } from '@/features/account/messages';
import { PasswordField } from '@/features/account/password-field';
import { OFFLINE_MESSAGE } from '@/lib/offline';
import { authClient } from '@/lib/auth';

// Closing Google's window and coming back without a linked account look the same from here.
const GOOGLE_UNFINISHED =
  "Google didn't log you in. If you haven't linked it to your account yet, log in with your password, then link it on the website under Settings > Account.";

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<'password' | 'google' | null>(null);
  const [error, setError] = useState('');
  const [unverified, setUnverified] = useState(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    if (pending) return;
    const address = cleanEmail(email);
    if (!address || !password) {
      setError('Enter your email and password.');
      return;
    }
    setPending('password');
    setError('');
    try {
      const result = await authClient.signIn.email({ email: address, password });
      // On success the session changes and the root layout swaps this screen for the tabs.
      if (result.error && isUnverified(result.error)) setUnverified(true);
      else if (result.error) setError(explainLogIn(result.error));
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setPending(null);
    }
  };

  const continueWithGoogle = async () => {
    if (pending) return;
    setPending('google');
    setError('');
    try {
      // Opens Google in the system's log-in window and waits until it closes. Without an
      // errorCallbackURL a failed log-in would leave the person on a web page in that window.
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/',
        errorCallbackURL: '/',
      });
      if (result.error) {
        const { status } = result.error;
        setError(
          status === 429
            ? TOO_MANY
            : !status || status >= 500
              ? OFFLINE_MESSAGE
              : "Google log-in isn't available right now. Use your email and password."
        );
        return;
      }
      // The web preview leaves this page for Google's instead.
      if (Platform.OS === 'web') return;
      const session = await authClient.getSession();
      if (session.error) setError(OFFLINE_MESSAGE);
      else if (!session.data) setError(GOOGLE_UNFINISHED);
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setPending(null);
    }
  };

  if (unverified)
    return (
      <CheckEmail
        email={cleanEmail(email)}
        password={password}
        reason="unverified"
        onBack={() => setUnverified(false)}
      />
    );

  return (
    <AuthScreen>
      <View style={styles.intro}>
        <AppText variant="eyebrow" tone="highlight">
          Baseline+
        </AppText>
        <AppText variant="display" accessibilityRole="header">
          Know where you stand today
        </AppText>
        <AppText tone="muted">Log in with your Baseline+ account.</AppText>
      </View>

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <PasswordField
        ref={passwordInput}
        label="Password"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      <FormError message={error} />
      <Button
        label={pending === 'password' ? 'Logging in…' : 'Log in'}
        disabled={pending !== null}
        onPress={submit}
      />
      <GoogleButton
        label={pending === 'google' ? 'Waiting for Google…' : 'Continue with Google'}
        disabled={pending !== null}
        onPress={continueWithGoogle}
      />
      <Button
        variant="secondary"
        label="Create an account"
        disabled={pending !== null}
        onPress={() => router.push('/sign-up')}
      />
      <TextLink
        label="Forgot password?"
        style={styles.forgot}
        onPress={() => router.push({ pathname: '/forgot-password', params: { email: cleanEmail(email) } })}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  intro: {
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  forgot: {
    alignSelf: 'center',
    marginTop: Spacing.two,
  },
});
