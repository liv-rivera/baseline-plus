import { useState } from 'react';
import { Keyboard } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { TextField } from '@/components/text-field';
import { Choices } from '@/features/check-in/choices';
import type { CheckInQuestions } from '@/lib/types';

import type { QuestionsApi } from './editor';

type Question = Parameters<QuestionsApi['add']>[0];

const KINDS = [
  { value: 0, kind: 'score', label: '1 to 5', caption: 'Pain, dizziness', spoken: 'Score 1 to 5' },
  { value: 1, kind: 'faces', label: '😞 to 😃', caption: 'How much, how well', spoken: 'Four faces' },
  { value: 2, kind: 'yes_no', label: 'Yes or no', caption: 'Did it happen', spoken: 'Yes or no' },
  { value: 3, kind: 'number', label: 'Number', caption: 'Cups, minutes', spoken: 'Number' },
] as const;

/** Someone's own question: a name and the type of answer. */
export function AddQuestion({
  limits,
  busy,
  onAdd,
}: {
  limits: CheckInQuestions['limits'];
  busy: boolean;
  onAdd: (question: Question) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [picked, setPicked] = useState(0);
  const [unit, setUnit] = useState('');
  const { kind } = KINDS[picked];

  if (!open) return <Button variant="secondary" label="Add your own question" onPress={() => setOpen(true)} />;

  const add = async () => {
    Keyboard.dismiss();
    if (!(await onAdd({ label: label.trim(), kind, unit: kind === 'number' ? unit.trim() || null : null }))) return;
    setOpen(false);
    setLabel('');
    setPicked(0);
    setUnit('');
  };
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Your own question
      </AppText>
      <TextField
        label="Name"
        value={label}
        onChangeText={setLabel}
        maxLength={limits.label}
        placeholder="For example Dizziness"
        returnKeyType="done"
        autoFocus
      />
      <AppText variant="label">Type of answer</AppText>
      <Choices
        name="Type of answer"
        choices={[...KINDS]}
        value={picked}
        // One is always picked, so tapping it again changes nothing.
        onChange={(value) => value !== null && setPicked(value)}
        perRow={2}
      />
      {kind === 'number' ? (
        <TextField
          label="Unit (optional)"
          value={unit}
          onChangeText={setUnit}
          maxLength={limits.unit}
          placeholder="cups, min, mg"
          autoCapitalize="none"
          returnKeyType="done"
        />
      ) : null}
      <Button label={busy ? 'Adding…' : 'Add question'} disabled={busy || !label.trim()} onPress={() => void add()} />
      <Button variant="secondary" label="Cancel" disabled={busy} onPress={() => setOpen(false)} />
    </Card>
  );
}
