import { useState } from 'react';
import { Keyboard, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { Colors, Spacing } from '@/constants/theme';
import { explainPasswordChange, MIN_PASSWORD } from '@/features/account/messages';
import { PasswordField } from '@/features/account/password-field';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { authClient } from '@/lib/auth';

export default function PasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [logOutOthers, setLogOutOthers] = useState(true);
  const { busy, notice, run } = useChange();

  const save = async () => {
    Keyboard.dismiss();
    const changed = await run(async () => {
      if (!current) return { ok: false, text: 'Enter your current password.' };
      if (next.length < MIN_PASSWORD)
        return { ok: false, text: `Use at least ${MIN_PASSWORD} characters for the new password.` };
      const result = await authClient
        .changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: logOutOthers })
        .catch(() => ({ error: { status: 0 } }));
      if (result.error) return { ok: false, text: explainPasswordChange(result.error) };
      return 'Password changed.';
    });
    if (!changed) return;
    setCurrent('');
    setNext('');
  };

  return (
    <Screen title="Change password" underBar>
      <Card>
        <PasswordField label="Current password" value={current} onChangeText={setCurrent} maxLength={128} />
        <PasswordField isNew label="New password" value={next} onChangeText={setNext} maxLength={128} />
        <View style={styles.row}>
          <AppText style={styles.label}>Log out my other devices</AppText>
          <Switch
            accessibilityLabel="Log out my other devices"
            value={logOutOthers}
            onValueChange={setLogOutOthers}
            trackColor={{ true: Colors.accent }}
          />
        </View>
        <NoticeText notice={notice} />
        <Button label={busy ? 'Saving…' : 'Change password'} disabled={busy} onPress={() => void save()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    flex: 1,
  },
});
