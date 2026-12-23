import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, type TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { openWebPage } from '@/components/external-link';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { Spacing } from '@/constants/theme';
import { AuthScreen } from '@/features/account/auth-screen';
import { CheckEmail, VERIFIED_PAGE } from '@/features/account/check-email';
import { FormError } from '@/features/account/form-error';
import { checkSignUp, cleanEmail, explainSignUp } from '@/features/account/messages';
import { PasswordField } from '@/features/account/password-field';
import { authClient } from '@/lib/auth';
import { webUrl } from '@/lib/config';
import { OFFLINE_MESSAGE } from '@/lib/offline';

type Input = ComponentRef<typeof TextInput>;

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const emailInput = useRef<Input>(null);
  const passwordInput = useRef<Input>(null);

  const submit = async () => {
    if (pending) return;
    const missing = checkSignUp({ name, email, password });
    setError(missing);
    if (missing) return;
    setPending(true);
    try {
      // An address without an invite gets the same answer, so nobody can find out who was invited.
      const result = await authClient.signUp.email({
        name: name.trim(),
        email: cleanEmail(email),
        password,
        callbackURL: VERIFIED_PAGE,
      });
      if (result.error) setError(explainSignUp(result.error));
      else setSent(true);
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setPending(false);
    }
  };

  if (sent)
    return (
      <CheckEmail
        email={cleanEmail(email)}
        password={password}
        reason="signed-up"
        onBack={() => setSent(false)}
      />
    );

  return (
    <AuthScreen
      title="Create your account"
      intro="Baseline+ is invite-only for now. Use the email address your invite went to.">
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={120}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailInput.current?.focus()}
      />
      <TextField
        ref={emailInput}
        label="Email"
        value={email}
        onChangeText={setEmail}
        maxLength={254}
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
        isNew
        label="Password"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <FormError message={error} />
      <Button
        label={pending ? 'Creating account…' : 'Create account'}
        disabled={pending}
        onPress={submit}
      />
      <TextLink
        label="Already have an account? Log in"
        style={styles.centred}
        onPress={() => router.back()}
      />
      <View style={styles.links}>
        <AppText variant="small" tone="muted">
          These open the website.
        </AppText>
        <TextLink
          role="link"
          label="Request beta access"
          onPress={() => openWebPage(webUrl('/#request-access'))}
        />
        <TextLink role="link" label="Privacy" onPress={() => openWebPage(webUrl('/privacy'))} />
        <TextLink role="link" label="Terms" onPress={() => openWebPage(webUrl('/terms'))} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  centred: {
    alignSelf: 'center',
  },
  links: {
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
});
