import { CHECK_IN_PRESETS } from "./checkInPresets";

// The sign-up questionnaire (/welcome) and Settings > About you ask the same questions from here.
// Every question is optional. Ids are stored, so change a label freely but keep its id.

export interface Choice {
  id: string;
  label: string;
}

/** Not a condition, so it's offered as a starter set but never listed as one. */
export const EVERYDAY_SET = "everyday";

/** One choice per check-in starter set, so a new set shows up here by itself. */
export const CONDITIONS: Choice[] = CHECK_IN_PRESETS.filter((preset) => preset.id !== EVERYDAY_SET).map(
  ({ id, name }) => ({ id, label: id === "cycle" ? "Period or cycle symptoms" : name }),
);

export const GOALS: Choice[] = [
  { id: "understand-symptoms", label: "See how training affects my symptoms" },
  { id: "avoid-flares", label: "Train without setting off flares" },
  { id: "build-fitness", label: "Build fitness steadily" },
  { id: "return", label: "Get back to exercise after a break" },
  { id: "event", label: "Train for a race or event" },
  { id: "sleep-recovery", label: "Sleep and recover better" },
  { id: "stay-active", label: "Stay active day to day" },
];

export const ACTIVITIES: Choice[] = [
  { id: "running", label: "Running" },
  { id: "cycling", label: "Cycling" },
  { id: "yoga", label: "Yoga" },
  { id: "strength", label: "Strength" },
  { id: "swimming", label: "Swimming" },
  { id: "walking", label: "Walking" },
  { id: "other", label: "Something else" },
];

export const EXERCISE_FREQUENCIES: Choice[] = [
  { id: "none", label: "Not at the moment" },
  { id: "1-2", label: "1 to 2 days a week" },
  { id: "3-4", label: "3 to 4 days a week" },
  { id: "5-plus", label: "5 or more days a week" },
  { id: "varies", label: "It depends on how I feel" },
];

export const OTHER_CONDITIONS_MAX = 200;
export const MIN_AGE = 18;

export interface AboutYou {
  birthYear: number | null;
  conditions: string[];
  otherConditions: string;
  goals: string[];
  activities: string[];
  exerciseFrequency: string | null;
}

export const NO_ANSWERS: AboutYou = {
  birthYear: null,
  conditions: [],
  otherConditions: "",
  goals: [],
  activities: [],
  exerciseFrequency: null,
};

/** A message when the birth year can't be right, or null when it's fine or left blank. */
export function birthYearError(raw: string, currentYear = new Date().getFullYear()): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (!/^\d{4}$/.test(value) || Number(value) < currentYear - 120 || Number(value) > currentYear)
    return "Enter the year you were born as four digits, like 1994.";
  if (currentYear - Number(value) < MIN_AGE) return `Baseline+ is for people aged ${MIN_AGE} and over. Check the year.`;
  return null;
}

type Parsed = { answers: AboutYou } | { error: string };

/** What was sent, before any of it is checked. */
interface SentAboutYou {
  birthYear: string;
  conditions: string[];
  otherConditions: string;
  goals: string[];
  activities: string[];
  exerciseFrequency: string[];
}

/** Reads the website form's answers. */
export function parseAboutYou(form: FormData, currentYear = new Date().getFullYear()): Parsed {
  const text = (name: string) => String(form.get(name) ?? "");
  const all = (name: string) => form.getAll(name).map(String);
  return checkAboutYou(
    {
      birthYear: text("birthYear"),
      conditions: all("conditions"),
      otherConditions: text("otherConditions"),
      goals: all("goals"),
      activities: all("activities"),
      exerciseFrequency: all("exerciseFrequency"),
    },
    currentYear,
  );
}

/** Reads the phone app's answers. All of them have to be there, so a missing one is never taken as cleared. */
export function parseAboutYouJson(body: Record<string, unknown>, currentYear = new Date().getFullYear()): Parsed {
  const { birthYear, conditions, otherConditions, goals, activities, exerciseFrequency } = body;
  const isList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === "string");
  if (
    !(birthYear === null || typeof birthYear === "number") ||
    !(exerciseFrequency === null || typeof exerciseFrequency === "string") ||
    typeof otherConditions !== "string" ||
    !isList(conditions) ||
    !isList(goals) ||
    !isList(activities)
  )
    return { error: "Send every answer, with null or an empty list for the blank ones." };
  return checkAboutYou(
    {
      birthYear: birthYear === null ? "" : String(birthYear),
      conditions,
      otherConditions,
      goals,
      activities,
      exerciseFrequency: exerciseFrequency === null ? [] : [exerciseFrequency],
    },
    currentYear,
  );
}

/** Choices that aren't on the lists are refused, not saved. */
function checkAboutYou(sent: SentAboutYou, currentYear: number): Parsed {
  const birthYear = sent.birthYear.trim();
  const problem = birthYearError(birthYear, currentYear);
  if (problem) return { error: problem };

  const picked = (values: string[], choices: Choice[]) => {
    const ids = [...new Set(values.filter(Boolean))];
    return ids.every((id) => choices.some((choice) => choice.id === id)) ? ids : null;
  };
  const conditions = picked(sent.conditions, CONDITIONS);
  const goals = picked(sent.goals, GOALS);
  const activities = picked(sent.activities, ACTIVITIES);
  const frequency = picked(sent.exerciseFrequency, EXERCISE_FREQUENCIES);
  if (!conditions || !goals || !activities || !frequency || frequency.length > 1)
    return { error: "One of the choices has changed. Reload and try again." };

  const otherConditions = sent.otherConditions.trim();
  if (otherConditions.length > OTHER_CONDITIONS_MAX)
    return { error: `Keep other conditions under ${OTHER_CONDITIONS_MAX} characters.` };

  return {
    answers: {
      birthYear: birthYear ? Number(birthYear) : null,
      conditions,
      otherConditions,
      goals,
      activities,
      exerciseFrequency: frequency[0] ?? null,
    },
  };
}
