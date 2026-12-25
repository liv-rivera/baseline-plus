import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import type { CheckInField, CheckInQuestions } from '@/lib/types';

import { readAmount } from '@/features/check-in/amount';

import type { QuestionEdits, QuestionsEditor } from './editor';

/** Goals are saved with two decimals and at most this much, like the amounts themselves. */
const MAX_GOAL = 999_999.99;

/** A question's name, what each face stands for, and a daily goal for fluids. */
export function EditQuestion({
  field,
  faces,
  limits,
  busy,
  editor,
  onClose,
}: {
  field: CheckInField;
  faces: string[];
  limits: CheckInQuestions['limits'];
  busy: boolean;
  editor: QuestionsEditor;
  onClose: () => void;
}) {
  const saved = field.kind === 'faces' ? (field.scoreLabels ?? []) : [];
  const [label, setLabel] = useState(field.label);
  const [descriptions, setDescriptions] = useState(saved);
  const unit = field.kind === 'number' && (field.unit === 'L' || field.unit === 'oz') ? field.unit : null;
  const [goalText, setGoalText] = useState(field.goal ? String(field.goal) : '');
  const goal = readAmount(goalText, MAX_GOAL);
  const badGoal = goal === undefined || goal === 0;
  const changes: QuestionEdits = {
    ...(label.trim() !== field.label && { label: label.trim() }),
    ...(descriptions.some((text, i) => text.trim() !== saved[i]) && { scoreLabels: descriptions }),
    ...(unit && !badGoal && goal !== (field.goal ?? null) && { goal, unit }),
  };
  const save = async () => {
    Keyboard.dismiss();
    if (await editor.edit(field.id, changes)) onClose();
  };
  return (
    <View style={styles.form}>
      <TextField
        label="Name"
        value={label}
        onChangeText={setLabel}
        maxLength={limits.label}
        returnKeyType="done"
        autoFocus
      />
      {descriptions.length ? <AppText variant="label">What each face means</AppText> : null}
      {descriptions.map((text, i) => (
        <TextField
          key={i}
          label={faces[i]}
          accessibilityLabel={`Description for ${faces[i]}`}
          value={text}
          onChangeText={(next) => setDescriptions((all) => all.map((old, j) => (i === j ? next : old)))}
          maxLength={limits.scoreLabel}
          returnKeyType="done"
        />
      ))}
      {unit ? (
        <>
          <TextField
            label={`Daily goal in ${unit} (optional)`}
            value={goalText}
            onChangeText={setGoalText}
            keyboardType="decimal-pad"
          />
          <AppText variant="small" tone="muted">
            Use an amount that&apos;s right for you, such as one from your doctor. It&apos;s only shown as a reminder on
            your check-in. Leave it empty for no goal.
          </AppText>
          {badGoal ? (
            <AppText variant="small" tone="warn" accessibilityRole="alert">
              Enter a number above 0 with up to two decimals.
            </AppText>
          ) : null}
        </>
      ) : null}
      <Button
        label={busy ? 'Saving…' : 'Save'}
        disabled={
          busy || badGoal || !label.trim() || descriptions.some((text) => !text.trim()) || !Object.keys(changes).length
        }
        onPress={() => void save()}
      />
      <Button variant="secondary" label="Cancel" disabled={busy} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
});
