import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { Spacing } from '@/constants/theme';

import { MIN_PASSWORD } from './messages';

type Props = ComponentProps<typeof TextField> & {
  /** Choosing a password: iOS offers a strong one and saves it. */
  isNew?: boolean;
};

/** A password box that can show what was typed. */
export function PasswordField({ isNew, ...rest }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <TextField
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        textContentType={isNew ? 'newPassword' : 'password'}
        passwordRules={isNew ? `minlength: ${MIN_PASSWORD};` : undefined}
        {...rest}
      />
      {isNew ? (
        <AppText variant="small" tone="muted">
          Use at least {MIN_PASSWORD} characters.
        </AppText>
      ) : null}
      <TextLink label={shown ? 'Hide password' : 'Show password'} onPress={() => setShown(!shown)} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
    alignItems: 'stretch',
  },
});
