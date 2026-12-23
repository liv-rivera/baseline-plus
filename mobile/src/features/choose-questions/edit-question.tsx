import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import type { CheckInField, CheckInQuestions } from '@/lib/types';

import type { QuestionEdits, QuestionsEditor } from './editor';

/** A question's name, and what each face stands for. */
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
  const changes: QuestionEdits = {
    ...(label.trim() !== field.label && { label: label.trim() }),
    ...(descriptions.some((text, i) => text.trim() !== saved[i]) && { scoreLabels: descriptions }),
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
      <Button
        label={busy ? 'Saving…' : 'Save'}
        disabled={
          busy || !label.trim() || descriptions.some((text) => !text.trim()) || !Object.keys(changes).length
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
