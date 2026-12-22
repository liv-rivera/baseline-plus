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

/** Reads the form's answers. Choices that aren't on the lists are refused, not saved. */
export function parseAboutYou(
  form: FormData,
  currentYear = new Date().getFullYear(),
): { answers: AboutYou } | { error: string } {
  const birthYear = String(form.get("birthYear") ?? "").trim();
  const problem = birthYearError(birthYear, currentYear);
  if (problem) return { error: problem };

  const picked = (name: string, choices: Choice[]) => {
    const ids = [...new Set(form.getAll(name).map(String).filter(Boolean))];
    return ids.every((id) => choices.some((choice) => choice.id === id)) ? ids : null;
  };
  const conditions = picked("conditions", CONDITIONS);
  const goals = picked("goals", GOALS);
  const activities = picked("activities", ACTIVITIES);
  const frequency = picked("exerciseFrequency", EXERCISE_FREQUENCIES);
  if (!conditions || !goals || !activities || !frequency || frequency.length > 1)
    return { error: "One of the choices has changed. Reload and try again." };

  const otherConditions = String(form.get("otherConditions") ?? "").trim();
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
