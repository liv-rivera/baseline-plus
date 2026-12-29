import * as SecureStore from 'expo-secure-store';

import { titleKey, type Kind, type Kinds } from './calendar-workouts';

/** What this phone remembers for one account. Which calendars were picked never leaves it. */
export type CalendarNote = { calendars: { id: string; name: string }[]; kinds: Kinds };

/** A Keychain note is meant to stay small. The oldest answers go first. */
const MAX_KINDS = 25;

export const calendarNoteKey = (userId: string) => `calendar.${userId.replace(/[^\w.-]/g, '_')}`;

export async function readNote(userId: string): Promise<CalendarNote | null> {
  const saved = await SecureStore.getItemAsync(calendarNoteKey(userId));
  return saved ? (JSON.parse(saved) as CalendarNote) : null;
}

export const writeNote = (userId: string, note: CalendarNote | null) =>
  note
    ? SecureStore.setItemAsync(calendarNoteKey(userId), JSON.stringify(note))
    : SecureStore.deleteItemAsync(calendarNoteKey(userId));

export function withKind(kinds: Kinds, title: string, kind: Kind | null): Kinds {
  const others = Object.entries(kinds).filter(([key]) => key !== titleKey(title));
  return Object.fromEntries(kind ? [...others, [titleKey(title), kind]].slice(-MAX_KINDS) : others);
}
