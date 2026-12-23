import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { formatMetric, METRIC_NAMES } from '@/lib/format';
import type { CheckInField, CheckInSettings, FluidRange, Prompt, SavedAnswer } from '@/lib/types';

import { matchingRange, readAmount } from './amount';
import { Choices } from './choices';
import type { Answer } from './saver';
import type { LoadedCheckIn } from './use-check-in';

/** Number fields with this unit are answered by tapping 0 to 10 instead of typing. */
const OUT_OF_TEN = 'out of 10';
/** Typed answers save this long after the last key, or as soon as the box is left. */
const TYPING_PAUSE_MS = 900;

type AnswerProps<T> = { field: CheckInField; initial: T; onChange: (value: Answer) => void };

/** Every question for the day. Each answer saves on its own, and none is required. */
export function Questions({ settings, day, saver }: LoadedCheckIn) {
  // A question about a metric goes away once its field is answered, or when it's dismissed.
  const [quiet, setQuiet] = useState<string[]>(() => Object.keys(day.checkIn?.answers ?? {}));
  const hide = (id: string) => setQuiet((ids) => [...ids, id]);
  return settings.fields.map((field) => (
    <Card key={field.id}>
      {day.prompts
        .filter((p) => p.fieldId === field.id && !quiet.includes(field.id) && !quiet.includes(p.metric))
        .map((p) => (
          <Question key={p.metric} prompt={p} onDismiss={() => hide(p.metric)} />
        ))}
      <AppText variant="heading" accessibilityRole="header">
        {field.label}
      </AppText>
      <Field
        field={field}
        settings={settings}
        saved={day.checkIn?.answers[field.id]}
        onChange={(value) => {
          hide(field.id);
          void saver.save(field.id, value);
        }}
      />
    </Card>
  ));
}

function Field({
  field,
  settings,
  saved,
  onChange,
}: {
  field: CheckInField;
  settings: CheckInSettings;
  saved: SavedAnswer | undefined;
  onChange: (value: Answer) => void;
}) {
  switch (field.kind) {
    case 'score':
      return <Score field={field} initial={saved?.kind === 'score' ? saved.score : null} onChange={onChange} />;
    case 'faces':
      return (
        <Faces
          field={field}
          faces={settings.faces}
          initial={saved?.kind === 'faces' ? saved.score : null}
          onChange={onChange}
        />
      );
    case 'yes_no':
      return <YesNo field={field} initial={saved?.kind === 'yes_no' ? saved.yesNo : null} onChange={onChange} />;
    case 'number': {
      const initial = saved?.kind === 'number' ? saved.number : null;
      const ranges = field.unit ? settings.fluidRanges?.[field.unit] : undefined;
      if (ranges)
        return (
          <Fluid
            field={field}
            faces={settings.faces}
            ranges={ranges}
            initial={initial}
            initialRange={saved?.kind === 'range' ? saved.range : null}
            max={settings.limits.number}
            onChange={onChange}
          />
        );
      return field.unit === OUT_OF_TEN ? (
        <Ten field={field} initial={initial} onChange={onChange} />
      ) : (
        <NumberBox field={field} initial={initial} max={settings.limits.number} onChange={onChange} />
      );
    }
    case 'notes':
      return (
        <Notes
          field={field}
          settings={settings}
          initial={saved?.kind === 'notes' ? saved : { tags: [], note: '' }}
          onChange={onChange}
        />
      );
  }
}

/** Keeps the tapped answer on screen and passes it on. */
function useAnswer<T extends number | boolean>(initial: T | null, onChange: (value: Answer) => void) {
  const [value, setValue] = useState(initial);
  const change = (next: T | null) => {
    setValue(next);
    onChange(next);
  };
  return [value, change] as const;
}

function Score({ field, initial, onChange }: AnswerProps<number | null>) {
  const [value, change] = useAnswer(initial, onChange);
  const labels = field.scoreLabels ?? [];
  return (
    <>
      <Choices
        name={field.label}
        perRow={5}
        value={value}
        onChange={change}
        choices={[1, 2, 3, 4, 5].map((n) => ({
          value: n,
          label: String(n),
          spoken: `${n}: ${labels[n - 1] ?? ''}`,
        }))}
      />
      {value !== null ? (
        <AppText variant="small">{labels[value - 1]}</AppText>
      ) : (
        <View style={styles.ends}>
          <AppText variant="small" tone="muted" style={styles.end}>
            {labels[0]}
          </AppText>
          <AppText variant="small" tone="muted" style={[styles.end, styles.endRight]}>
            {labels[4]}
          </AppText>
        </View>
      )}
    </>
  );
}

/** Four faces with a description under each. */
const faceChoices = (faces: string[], captions: string[]) =>
  faces.map((face, i) => ({ value: i + 1, label: face, caption: captions[i], spoken: captions[i] ?? face }));

function Faces({ field, faces, initial, onChange }: AnswerProps<number | null> & { faces: string[] }) {
  const [value, change] = useAnswer(initial, onChange);
  return (
    <Choices
      name={field.label}
      perRow={2}
      value={value}
      onChange={change}
      choices={faceChoices(faces, field.scoreLabels ?? [])}
    />
  );
}

function YesNo({ field, initial, onChange }: AnswerProps<boolean | null>) {
  const [value, change] = useAnswer(initial, onChange);
  return (
    <Choices
      name={field.label}
      perRow={2}
      value={value}
      onChange={change}
      choices={[
        { value: true, label: 'Yes', spoken: 'Yes' },
        { value: false, label: 'No', spoken: 'No' },
      ]}
    />
  );
}

function Ten({ field, initial, onChange }: AnswerProps<number | null>) {
  const [value, change] = useAnswer(initial, onChange);
  return (
    <Choices
      name={field.label}
      perRow={6}
      value={value}
      onChange={change}
      choices={Array.from({ length: 11 }, (_, n) => ({ value: n, label: String(n), spoken: `${n} out of 10` }))}
    />
  );
}

/** Sends a typed answer after a pause in typing, on leaving the box, or when the screen closes. */
function useTyped<T>(send: (value: T) => void) {
  const waiting = useRef<{ value: T; timer: ReturnType<typeof setTimeout> } | null>(null);
  const latestSend = useRef(send);
  useEffect(() => {
    latestSend.current = send;
  });
  const flush = () => {
    const due = waiting.current;
    if (!due) return;
    clearTimeout(due.timer);
    waiting.current = null;
    latestSend.current(due.value);
  };
  const type = (value: T) => {
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = { value, timer: setTimeout(flush, TYPING_PAUSE_MS) };
  };
  /** Forgets a typed answer that hasn't been sent, when a tap replaces it. */
  const cancel = () => {
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = null;
  };
  const flushOnClose = useRef(flush);
  useEffect(() => {
    flushOnClose.current = flush;
  });
  useEffect(() => () => flushOnClose.current(), []);
  return { type, flush, cancel };
}

function NumberBox({ field, initial, max, onChange }: AnswerProps<number | null> & { max: number }) {
  const [text, setText] = useState(initial === null ? '' : String(initial));
  const [problem, setProblem] = useState(false);
  const { type, flush } = useTyped<string>((typed) => {
    const value = readAmount(typed, max);
    setProblem(value === undefined);
    if (value !== undefined) onChange(value);
  });
  return (
    <NumberInput
      field={field}
      text={text}
      problem={problem}
      onChangeText={(next) => {
        setText(next);
        type(next);
      }}
      onBlur={flush}
    />
  );
}

/**
 * A fluid amount: tap a range or type the exact number. Typing selects the range it falls in, and
 * the number is what counts. Tapping a different range replaces the number.
 */
function Fluid({
  field,
  faces,
  ranges,
  initial,
  initialRange,
  max,
  onChange,
}: AnswerProps<number | null> & {
  faces: string[];
  ranges: FluidRange[];
  initialRange: number | null;
  max: number;
}) {
  const [text, setText] = useState(initial === null ? '' : String(initial));
  const [range, setRange] = useState(initialRange);
  const [problem, setProblem] = useState(false);
  const { type, flush, cancel } = useTyped<string>((typed) => {
    const value = readAmount(typed, max);
    setProblem(value === undefined);
    // The unit goes along, in case it was switched on another screen since this one loaded.
    if (value !== undefined) onChange(value === null ? null : { number: value, unit: field.unit });
  });
  const amount = readAmount(text, max);
  const selected = typeof amount === 'number' ? matchingRange(ranges, amount) : range;
  return (
    <>
      <Choices
        name={field.label}
        perRow={2}
        value={selected}
        onChange={(next) => {
          // Tapping the lit button says the same as the number, so the exact amount stays.
          if (next === null && typeof amount === 'number') return;
          cancel();
          setText('');
          setProblem(false);
          setRange(next);
          onChange(next === null ? null : { range: next });
        }}
        choices={faceChoices(
          faces,
          ranges.map((r) => r.label)
        )}
      />
      <AppText variant="small" tone="muted">
        Or the exact amount
      </AppText>
      <NumberInput
        field={field}
        text={text}
        problem={problem}
        onChangeText={(next) => {
          setText(next);
          // An emptied box means nothing recorded, not the range tapped before the number.
          setRange(null);
          type(next);
        }}
        onBlur={flush}
      />
    </>
  );
}

function NumberInput({
  field,
  text,
  problem,
  onChangeText,
  onBlur,
}: {
  field: CheckInField;
  text: string;
  problem: boolean;
  onChangeText: (text: string) => void;
  onBlur: () => void;
}) {
  return (
    <>
      <View style={styles.numberRow}>
        <TextInput
          accessibilityLabel={field.unit ? `${field.label}, ${field.unit}` : field.label}
          value={text}
          onChangeText={onChangeText}
          onBlur={onBlur}
          keyboardType="decimal-pad"
          style={[styles.input, styles.numberInput]}
        />
        {field.unit ? <AppText tone="muted">{field.unit}</AppText> : null}
      </View>
      {problem ? (
        <AppText variant="small" tone="warn" accessibilityRole="alert">
          Enter a number with up to two decimals.
        </AppText>
      ) : null}
    </>
  );
}

function Notes({
  field,
  settings: { recentTags, limits },
  initial,
  onChange,
}: AnswerProps<{ tags: string[]; note: string }> & { settings: CheckInSettings }) {
  const [tags, setTags] = useState(initial.tags);
  const [note, setNote] = useState(initial.note);
  const [draft, setDraft] = useState('');
  const { type, flush } = useTyped<{ tags: string[]; note: string }>(onChange);
  const offered = [...new Set([...tags, ...recentTags])];

  const changeTags = (next: string[]) => {
    setTags(next);
    type({ tags: next, note });
    flush();
  };
  const addDraft = () => {
    const tag = draft.trim();
    setDraft('');
    if (tag && !tags.includes(tag) && tags.length < limits.tags) changeTags([...tags, tag]);
  };
  return (
    <>
      {offered.length ? (
        <View style={styles.tags}>
          {offered.map((tag) => {
            const on = tags.includes(tag);
            return (
              <Pressable
                key={tag}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={tag}
                onPress={() => {
                  if (on) changeTags(tags.filter((t) => t !== tag));
                  else if (tags.length < limits.tags) changeTags([...tags, tag]);
                }}
                style={[styles.tag, on && styles.tagOn]}>
                <AppText variant="small" style={on && styles.tagOnText}>
                  {tag}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <TextInput
        accessibilityLabel="Add a tag"
        placeholder="Add a tag, like heat or travel"
        placeholderTextColor={Colors.muted}
        value={draft}
        maxLength={limits.tag}
        onChangeText={setDraft}
        onSubmitEditing={addDraft}
        onBlur={addDraft}
        submitBehavior="submit"
        returnKeyType="done"
        style={styles.input}
      />
      <TextInput
        accessibilityLabel={`${field.label} text`}
        placeholder="Anything else about the day"
        placeholderTextColor={Colors.muted}
        value={note}
        maxLength={limits.note}
        multiline
        onChangeText={(next) => {
          setNote(next);
          type({ tags, note: next });
        }}
        onBlur={flush}
        style={[styles.input, styles.note]}
      />
    </>
  );
}

/** A question from the day's readings. It never fills in an answer. */
function Question({ prompt, onDismiss }: { prompt: Prompt; onDismiss: () => void }) {
  const [why, setWhy] = useState(false);
  const show = (value: number) => formatMetric(prompt.metric, value);
  return (
    <View style={styles.question}>
      <AppText>{prompt.text}</AppText>
      {why ? (
        <AppText variant="small" tone="muted">
          Your {METRIC_NAMES[prompt.metric]} for this day was {show(prompt.value)}. Your usual range is{' '}
          {show(prompt.low)} to {show(prompt.high)}, the middle 80% of your readings on {prompt.daysUsed} of
          the previous 28 days. This is a comparison with your own history, not a judgement.
        </AppText>
      ) : null}
      <View style={styles.questionActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: why }}
          hitSlop={12}
          onPress={() => setWhy(!why)}>
          <AppText variant="label" tone="accent">
            {why ? 'Hide details' : 'Why?'}
          </AppText>
        </Pressable>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={onDismiss}>
          <AppText variant="label" tone="muted">
            Dismiss
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  end: {
    flex: 1,
  },
  endRight: {
    textAlign: 'right',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.small,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
    color: Colors.ink,
    fontFamily: Fonts?.text,
    fontSize: 16,
  },
  numberInput: {
    minWidth: 110,
  },
  note: {
    minHeight: 96,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tag: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
  },
  tagOn: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentSoft,
  },
  tagOnText: {
    color: Colors.accentPressed,
    fontWeight: '600',
  },
  question: {
    gap: Spacing.two,
    padding: Spacing.three,
    marginBottom: Spacing.one,
    borderRadius: Radius.small,
    backgroundColor: Colors.surfaceMuted,
  },
  questionActions: {
    flexDirection: 'row',
    gap: Spacing.four,
  },
});
