import { useState } from 'react';
import { Keyboard, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Colors, Spacing } from '@/constants/theme';
import { pageOf } from '@/features/coach-notes/page';
import { Preview } from '@/features/coach-notes/preview';
import { sharePage } from '@/features/coach-notes/share-page';
import { Chips } from '@/features/settings/chips';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';
import type { CoachNotes, CoachNotesView } from '@/lib/types';
import { useCached } from '@/lib/use-cached';
import { useLocalDay } from '@/lib/use-local-day';

const PATH = '/api/coach-notes';

const QUESTIONS: { key: 'affects' | 'limits' | 'helps'; label: string; placeholder: string }[] = [
  { key: 'affects', label: 'How it affects me', placeholder: 'I get dizzy when I stand up quickly, and more tired in the heat.' },
  { key: 'limits', label: 'What I limit or avoid', placeholder: 'Long efforts in the heat, and hard days back to back.' },
  { key: 'helps', label: 'What helps', placeholder: 'Sitting down early, extra fluids, and being able to stop without a fuss.' },
];

const ADDITIONS: { id: CoachNotes['include'][number]; label: string }[] = [
  { id: 'name', label: 'My name' },
  { id: 'conditions', label: 'My conditions' },
  { id: 'flares', label: 'Recent flares' },
];

export default function CoachNotesScreen() {
  const { data, error, load, set } = useCached<CoachNotesView>(PATH);
  const name = authClient.useSession().data?.user.name ?? '';
  const today = useLocalDay();
  const change = useChange();
  const share = useChange();
  // Edits that haven't been saved yet, kept apart so that turning the notes off and on doesn't lose them.
  const [draft, setDraft] = useState<Partial<CoachNotes>>({});

  const save = (part: Partial<CoachNotes>, after?: () => void) => {
    if (!data || change.busy) return;
    Keyboard.dismiss();
    void change.run(async () => {
      const { message, ...view } = await api<CoachNotesView & { message: string }>(PATH, {
        method: 'PUT',
        body: { ...data.notes, ...part },
      });
      set(view);
      after?.();
      return part.on === undefined ? message : null;
    });
  };

  if (!data)
    return (
      <Screen title="Notes for a coach or doctor" underBar>
        <Loading error={error} onRetry={load} />
      </Screen>
    );

  const notes = { ...data.notes, ...draft };
  const changed = JSON.stringify(notes) !== JSON.stringify(data.notes);
  const page = pageOf(notes, data, name, today);
  const missing = [
    notes.include.includes('conditions') && !data.conditions.length
      ? 'You have no conditions saved. Add them under More > About you.'
      : '',
    notes.include.includes('flares') && !data.flares.length
      ? 'There are no flares from the last 6 months to add.'
      : '',
  ].filter(Boolean);

  return (
    <Screen title="Notes for a coach or doctor" underBar>
      <Card>
        <View style={styles.row}>
          <AppText variant="heading" style={styles.label}>
            Use these notes
          </AppText>
          <Switch
            accessibilityLabel="Use notes for a coach or doctor"
            value={data.notes.on}
            disabled={change.busy}
            onValueChange={(on) => save({ on })}
            trackColor={{ true: Colors.accent }}
          />
        </View>
        <AppText tone="muted">
          One page about your health and training to hand over, so you don&apos;t have to explain it from the start each
          time. Nobody sees it unless you share it.
        </AppText>
        {!data.notes.on ? <NoticeText notice={change.notice} /> : null}
      </Card>
      {data.notes.on ? (
        <>
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              In your words
            </AppText>
            {QUESTIONS.map(({ key, label, placeholder }) => (
              <TextField
                key={key}
                label={label}
                value={notes[key]}
                placeholder={placeholder}
                onChangeText={(text) => setDraft((now) => ({ ...now, [key]: text }))}
                maxLength={data.maxLength}
                multiline
                style={styles.text}
              />
            ))}
          </Card>
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              Add from your records
            </AppText>
            <Chips
              name="Add from your records"
              options={ADDITIONS}
              picked={notes.include}
              onChange={(picked) =>
                setDraft((now) => ({
                  ...now,
                  // In one order, so putting one back doesn't count as a change.
                  include: ADDITIONS.map(({ id }) => id).filter((id) => picked.includes(id)),
                }))
              }
            />
            {missing.map((text) => (
              <AppText key={text} variant="small" tone="muted">
                {text}
              </AppText>
            ))}
          </Card>
          <Button
            variant="secondary"
            label={change.busy ? 'Saving…' : 'Save'}
            disabled={change.busy || !changed}
            onPress={() => save(draft, () => setDraft((now) => (now === draft ? {} : now)))}
          />
          <NoticeText notice={change.notice} />
          {page.sections.length ? (
            <>
              <AppText variant="heading" accessibilityRole="header">
                What they&apos;ll see
              </AppText>
              <Preview page={page} />
              <Button
                label={share.busy ? 'Making the page…' : 'Share as a PDF'}
                disabled={share.busy}
                onPress={() =>
                  void share.run(async () => {
                    await sharePage(page);
                    return null;
                  })
                }
              />
              <NoticeText notice={share.notice} />
              <AppText variant="small" tone="muted">
                The PDF is made on your phone. Once you&apos;ve shared it, Baseline+ can&apos;t take it back.
              </AppText>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    flex: 1,
  },
  text: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
