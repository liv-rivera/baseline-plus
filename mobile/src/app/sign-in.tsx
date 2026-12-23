import { useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  type TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { openWebPage } from '@/components/external-link';
import { TextField } from '@/components/text-field';
import { Colors, Spacing } from '@/constants/theme';
import { OpeningRise } from '@/features/opening/opening';
import { OFFLINE_MESSAGE } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { webUrl } from '@/lib/config';

type SignInError = { status: number; code?: string; message?: string };

function explain({ status, code = '', message = '' }: SignInError): string {
  if (`${code} ${message}`.toLowerCase().includes('verif'))
    return 'Verify your email first. Open the link we sent you, or get a new one from "Forgot password?".';
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (!status || status >= 500) return OFFLINE_MESSAGE;
  return "That email and password don't match. Check them and try again.";
}

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    if (pending) return;
    const address = email.trim().toLowerCase();
    if (!address || !password) {
      setError('Enter your email and password.');
      return;
    }
    setPending(true);
    setError('');
    try {
      const result = await authClient.signIn.email({ email: address, password });
      // On success the session changes and the root layout swaps this screen for the tabs.
      if (result.error) setError(explain(result.error));
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setPending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <OpeningRise style={styles.column}>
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
            <View style={styles.password}>
              <TextField
                ref={passwordInput}
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
              />
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                onPress={() => setShowPassword(!showPassword)}>
                <AppText variant="label" tone="accent">
                  {showPassword ? 'Hide password' : 'Show password'}
                </AppText>
              </Pressable>
            </View>

            {error ? (
              <AppText tone="warn" accessibilityRole="alert" accessibilityLiveRegion="polite">
                {error}
              </AppText>
            ) : null}
            <Button label={pending ? 'Logging in…' : 'Log in'} disabled={pending} onPress={submit} />
            <Button
              variant="secondary"
              label="Forgot password?"
              onPress={() => openWebPage(webUrl('/recover'))}
            />
            <AppText variant="small" tone="muted" style={styles.footnote}>
              New here? Baseline+ is invite-only for now. Use the link in your invite email to create
              an account, then log in here.
            </AppText>
          </OpeningRise>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  fill: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  column: {
    width: '100%',
    maxWidth: 420,
    gap: Spacing.three,
  },
  intro: {
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  password: {
    gap: Spacing.two,
    alignItems: 'stretch',
  },
  footnote: {
    textAlign: 'center',
    marginTop: Spacing.two,
  },
});
