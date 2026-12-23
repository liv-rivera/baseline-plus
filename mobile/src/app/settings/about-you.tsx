import { useState } from 'react';
import { Keyboard } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Chips } from '@/features/settings/chips';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import type { AboutYou, AboutYouAnswers } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

const PATH = '/api/about-you';

export default function AboutYouScreen() {
  const { data, error, load, set } = useCached<AboutYou>(PATH);
  const { busy, notice, run } = useChange();
  const save = (answers: AboutYouAnswers) => {
    Keyboard.dismiss();
    void run(async () => {
      const saved = await api<{ message: string; answers: AboutYouAnswers }>(PATH, { method: 'PUT', body: answers });
      if (data) set({ ...data, answers: saved.answers });
      return saved.message;
    });
  };
  return (
    <Screen title="About you" underBar>
      <AppText tone="muted">Your age, conditions and fitness goals. Every question is optional.</AppText>
      {data ? (
        <>
          {/* Starts over only when the saved answers changed, so reopening the app keeps what was being typed. */}
          <Form key={JSON.stringify(data.answers)} about={data} busy={busy} onSave={save} />
          <NoticeText notice={notice} />
          <AppText variant="small" tone="muted">
            Changing your conditions doesn&apos;t change your check-in. Add or hide its questions under Daily check-in.
          </AppText>
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}

function Form({ about, busy, onSave }: { about: AboutYou; busy: boolean; onSave: (answers: AboutYouAnswers) => void }) {
  const { answers: saved, choices, limits } = about;
  const [answers, setAnswers] = useState(saved);
  const [year, setYear] = useState(saved.birthYear === null ? '' : String(saved.birthYear));
  const change = (part: Partial<AboutYouAnswers>) => setAnswers((now) => ({ ...now, ...part }));
  const next = { ...answers, birthYear: year.trim() ? Number(year) : null };
  return (
    <>
      <Card>
        <TextField
          label="Year you were born"
          value={year}
          onChangeText={(text) => setYear(text.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="1994"
        />
      </Card>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Conditions
        </AppText>
        <Chips
          name="Conditions"
          options={choices.conditions}
          picked={answers.conditions}
          onChange={(conditions) => change({ conditions })}
        />
        <TextField
          label="Anything else"
          value={answers.otherConditions}
          onChangeText={(otherConditions) => change({ otherConditions })}
          maxLength={limits.otherConditions}
          multiline
        />
      </Card>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Fitness goals
        </AppText>
        <Chips name="Fitness goals" options={choices.goals} picked={answers.goals} onChange={(goals) => change({ goals })} />
      </Card>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Activities
        </AppText>
        <Chips
          name="Activities"
          options={choices.activities}
          picked={answers.activities}
          onChange={(activities) => change({ activities })}
        />
      </Card>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          How often you exercise
        </AppText>
        <Chips
          single
          name="How often you exercise"
          options={choices.exerciseFrequency}
          picked={answers.exerciseFrequency ? [answers.exerciseFrequency] : []}
          onChange={([exerciseFrequency = null]: (string | null)[]) => change({ exerciseFrequency })}
        />
      </Card>
      <Button
        label={busy ? 'Saving…' : 'Save'}
        disabled={busy || JSON.stringify(next) === JSON.stringify(saved)}
        onPress={() => onSave(next)}
      />
    </>
  );
}
