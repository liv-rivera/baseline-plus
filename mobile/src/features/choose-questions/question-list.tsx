import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';
import type { CheckInField, CheckInQuestions } from '@/lib/types';

import { EditQuestion } from './edit-question';
import type { QuestionsEditor } from './editor';
import { SmallButton } from './small-button';

const KINDS: Record<CheckInField['kind'], string> = {
  score: 'Score 1 to 5',
  faces: 'Faces 😞 to 😃',
  yes_no: 'Yes or no',
  number: 'Number',
  notes: 'Tags and a note',
};

type Props = { fields: CheckInField[]; busy: boolean; editor: QuestionsEditor };

/** The questions on the check-in, in order. */
export function ShownQuestions({
  fields,
  busy,
  editor,
  faces,
  limits,
}: Props & Pick<CheckInQuestions, 'faces' | 'limits'>) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        On your check-in
      </AppText>
      {fields.length ? null : <AppText tone="muted">Nothing yet. Add a question or a starter set below.</AppText>}
      {fields.map((field, index) => (
        <View key={field.id} style={index > 0 && styles.divider}>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${field.label}`}
              accessibilityState={{ expanded: editing === field.id }}
              disabled={busy}
              onPress={() => setEditing(editing === field.id ? null : field.id)}
              style={({ pressed }) => [styles.name, pressed && styles.pressed]}>
              <Name field={field} />
              <AppText variant="small" tone="accent" style={styles.edit}>
                Edit
              </AppText>
            </Pressable>
            <View style={styles.actions}>
              <Arrow
                label={`Move ${field.label} up`}
                symbol="↑"
                disabled={busy || index === 0}
                onPress={() => void editor.move(field.id, -1)}
              />
              <Arrow
                label={`Move ${field.label} down`}
                symbol="↓"
                disabled={busy || index === fields.length - 1}
                onPress={() => void editor.move(field.id, 1)}
              />
              <SmallButton
                label="Hide"
                spoken={`Hide ${field.label}`}
                disabled={busy}
                onPress={() => void editor.setHidden(field.id, true)}
              />
            </View>
          </View>
          {editing === field.id ? (
            <EditQuestion
              field={field}
              faces={faces}
              limits={limits}
              busy={busy}
              editor={editor}
              onClose={() => setEditing(null)}
            />
          ) : null}
        </View>
      ))}
    </Card>
  );
}

/** Questions taken off the check-in, with a way back. */
export function HiddenQuestions({ fields, busy, editor }: Props) {
  const [deleting, setDeleting] = useState<{ id: string; days: number } | null>(null);
  if (!fields.length) return null;
  const ask = async (id: string) => {
    const days = await editor.countAnswers(id);
    if (days !== null) setDeleting({ id, days });
  };
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Hidden
      </AppText>
      {fields.map((field, index) => (
        <View key={field.id} style={index > 0 && styles.divider}>
          <View style={styles.row}>
            <View accessible style={styles.name}>
              <Name field={field} />
            </View>
            <View style={styles.hiddenActions}>
              <SmallButton
                label="Show again"
                spoken={`Show ${field.label} again`}
                disabled={busy}
                onPress={() => void editor.setHidden(field.id, false)}
              />
              {field.systemKey ? null : (
                <SmallButton
                  label="Delete"
                  spoken={`Delete ${field.label}`}
                  disabled={busy}
                  onPress={() => void ask(field.id)}
                />
              )}
            </View>
          </View>
          {deleting?.id === field.id ? (
            <View style={styles.confirm}>
              <AppText accessibilityRole="alert">
                {deleting.days
                  ? `Delete ${field.label} and its answers on ${deleting.days} ${deleting.days === 1 ? 'day' : 'days'}? This can't be undone.`
                  : `Delete ${field.label}? It has no answers.`}
              </AppText>
              <Button
                variant="danger"
                label={`Delete ${field.label}`}
                disabled={busy}
                onPress={() => void editor.remove(field.id)}
              />
              <Button variant="secondary" label="Keep it" disabled={busy} onPress={() => setDeleting(null)} />
            </View>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function Name({ field }: { field: CheckInField }) {
  return (
    <>
      <AppText variant="label">{field.label}</AppText>
      <AppText variant="small" tone="muted">
        {KINDS[field.kind]}
        {field.unit ? ` (${field.unit})` : ''}
      </AppText>
    </>
  );
}

function Arrow({
  label,
  symbol,
  disabled,
  onPress,
}: {
  label: string;
  symbol: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed, disabled && styles.off]}>
      <AppText variant="heading" maxFontSizeMultiplier={1.3}>
        {symbol}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  name: {
    flex: 1,
  },
  edit: {
    fontWeight: '600',
  },
  hiddenActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: Spacing.two,
    flexShrink: 1,
  },
  confirm: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  off: {
    opacity: 0.25,
  },
});
