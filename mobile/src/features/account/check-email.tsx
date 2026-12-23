import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextLink } from '@/components/text-link';
import { Spacing } from '@/constants/theme';
import { authClient } from '@/lib/auth';
import { webUrl } from '@/lib/config';
import { OFFLINE_MESSAGE } from '@/lib/offline';

import { AuthScreen } from './auth-screen';
import { FormError } from './form-error';
import { explainEmail, explainLogIn, isUnverified } from './messages';

/** Where the link in the email lands: a page that sends people back to the app. A full address,
 * because the sign-in library would turn a path into a baselineplus:// link with the session in it. */
export const VERIFIED_PAGE = webUrl('/verified');

type Props = {
  email: string;
  /** Kept in memory only, to log in once the link has been opened. */
  password: string;
  reason: 'signed-up' | 'unverified';
  onBack: () => void;
};

/** Waits for someone to open the link in their email, then logs them in when they come back. */
export function CheckEmail({ email, password, reason, onBack }: Props) {
  const [busy, setBusy] = useState<'log-in' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const checking = useRef(false);

  // Coming back to the app tries quietly. Only the button says that it didn't work.
  const logIn = useCallback(
    async (asked: boolean) => {
      if (checking.current) return;
      checking.current = true;
      if (asked) {
        setBusy('log-in');
        setError('');
      }
      let problem = '';
      try {
        // On success the session changes and the root layout swaps this screen for the tabs.
        const result = await authClient.signIn.email({ email, password });
        if (result.error)
          problem = isUnverified(result.error)
            ? "Your email isn't verified yet. Open the link in the email first."
            : result.error.status === 401
              ? "We couldn't log you in. Check that this is the address your invite went to. If you already had an account, go back and log in with its password."
              : explainLogIn(result.error);
      } catch {
        problem = OFFLINE_MESSAGE;
      }
      checking.current = false;
      if (asked) {
        setBusy(null);
        setError(problem);
      }
    },
    [email, password]
  );

  useEffect(() => {
    // Pulling down Control Centre also makes the app active again. Only a trip away counts.
    let left = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') left = true;
      if (state !== 'active' || !left) return;
      left = false;
      void logIn(false);
    });
    return () => subscription.remove();
  }, [logIn]);

  const resend = async () => {
    setBusy('resend');
    setError('');
    setResent(false);
    try {
      const result = await authClient.sendVerificationEmail({ email, callbackURL: VERIFIED_PAGE });
      if (result.error) setError(explainEmail(result.error));
      else setResent(true);
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthScreen
      title={reason === 'signed-up' ? 'Check your email' : 'Verify your email'}
      intro={
        reason === 'signed-up'
          ? `We sent a link to ${email}. Open it, then come back here and we'll log you in.`
          : `Open the link we sent to ${email}, then come back here and we'll log you in. Links work for an hour.`
      }>
      <FormError message={error} />
      {resent ? (
        <AppText accessibilityLiveRegion="polite">
          If {email} needs verifying, a new link is on its way.
        </AppText>
      ) : null}
      <Button
        label={busy === 'log-in' ? 'Logging in…' : "I've opened the link"}
        disabled={busy !== null}
        onPress={() => logIn(true)}
      />
      <Button
        variant="secondary"
        label={busy === 'resend' ? 'Sending…' : 'Send the link again'}
        disabled={busy !== null}
        onPress={resend}
      />
      <AppText variant="small" tone="muted">
        Nothing after a few minutes? Check your spam folder, and make sure this is the address your
        invite went to.
      </AppText>
      <TextLink label="Use a different email" style={styles.back} onPress={onBack} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'center',
    marginTop: Spacing.two,
  },
});
