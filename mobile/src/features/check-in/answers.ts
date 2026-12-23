import type { CheckInField, SavedAnswer, SavedCheckIn } from '../../lib/types.ts';

/** An answer the way it's sent. null means no answer. */
export type Answer = number | boolean | string | { tags: string[]; note: string } | { range: number } | null;
export type Answers = Record<string, Answer>;

/** What goes to the server: a fluid amount has the unit it's in, so it can't be read in another one. */
export type Sent = Answer | { number: number; unit: string };

export const isEmptyAnswer = (value: Answer) =>
  value === null ||
  value === '' ||
  (typeof value === 'object' && 'tags' in value && !value.tags.length && !value.note.trim());

const spell = (value: Answer = null) => {
  if (isEmptyAnswer(value)) return 'null';
  if (typeof value === 'object' && value && 'tags' in value)
    return JSON.stringify([value.tags.map((tag) => tag.trim()), value.note.trim()]);
  return JSON.stringify(value);
};

export const sameAnswer = (a: Answer | undefined, b: Answer | undefined) => spell(a) === spell(b);

export const sameAnswers = (a: Answers, b: Answers) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((id) => sameAnswer(a[id], b[id]));

function fromSaved(saved: SavedAnswer): Answer {
  switch (saved.kind) {
    case 'score':
    case 'faces':
      return saved.score;
    case 'yes_no':
      return saved.yesNo;
    case 'number':
      return saved.number;
    case 'range':
      return { range: saved.range };
    case 'notes':
      return { tags: saved.tags, note: saved.note };
  }
}

/** A saved day's answers the way they'd be sent. */
export const answersOf = (day: SavedCheckIn | null): Answers =>
  Object.fromEntries(Object.entries(day?.answers ?? {}).map(([id, saved]) => [id, fromSaved(saved)]));

/** The other way around, for showing an answer that may not have reached the server. */
export function toSaved(field: CheckInField, value: Answer | undefined): SavedAnswer | undefined {
  if (value === undefined || isEmptyAnswer(value)) return undefined;
  if (typeof value === 'number') {
    if (field.kind === 'score' || field.kind === 'faces') return { kind: field.kind, score: value };
    return field.kind === 'number' ? { kind: 'number', number: value } : undefined;
  }
  if (typeof value === 'boolean') return field.kind === 'yes_no' ? { kind: 'yes_no', yesNo: value } : undefined;
  if (typeof value !== 'object' || value === null) return undefined;
  if ('range' in value) return field.kind === 'number' ? { kind: 'range', range: value.range } : undefined;
  return field.kind === 'notes' ? { kind: 'notes', ...value } : undefined;
}

/** Litres in one US fluid ounce, as in src/lib/checkInValues.ts in the web app. */
const LITRES_PER_FL_OZ = 0.0295735;

/** An amount given in one fluid unit, in the unit the question uses now. */
export function inUnit(value: Answer, from: string | null, to: string | null): Answer {
  if (typeof value !== 'number') return value;
  const factor =
    from === 'L' && to === 'oz' ? 1 / LITRES_PER_FL_OZ : from === 'oz' && to === 'L' ? LITRES_PER_FL_OZ : 1;
  return factor === 1 ? value : Math.round(value * factor * 100) / 100;
}

/** An answer ready to send, given the unit it's in now. The server converts if the question's unit has changed. */
export const withUnit = (value: Answer, unit: string | null): Sent =>
  typeof value === 'number' && (unit === 'L' || unit === 'oz') ? { number: value, unit } : value;
