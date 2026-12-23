// The JSON shapes from docs/api.md in the repo root.

export type Metric = 'hrv' | 'resting_heart_rate' | 'sleep_duration';

export type CheckInField = {
  id: string;
  label: string;
  kind: 'score' | 'faces' | 'yes_no' | 'number' | 'notes';
  /** Five descriptions for score fields (1 to 5), four for faces fields (1 to 4). */
  scoreLabels: string[] | null;
  unit: string | null;
  position: number;
};

export type SavedAnswer =
  | { kind: 'score'; score: number }
  | { kind: 'faces'; score: number }
  | { kind: 'yes_no'; yesNo: boolean }
  | { kind: 'number'; number: number }
  | { kind: 'notes'; tags: string[]; note: string };

export type SavedCheckIn = {
  date: string;
  revision: string;
  answers: Record<string, SavedAnswer>;
};

export type Prompt = {
  metric: Metric;
  fieldId: string;
  text: string;
  value: number;
  low: number;
  high: number;
  daysUsed: number;
};

export type CheckInSettings = {
  checkInTime: 'morning' | 'evening';
  fields: CheckInField[];
  recentTags: string[];
  faces: string[];
  limits: { tags: number; tag: number; note: number; number: number };
};

export type CheckInDay = { date: string; checkIn: SavedCheckIn | null; prompts: Prompt[] };

export type VitalReading = {
  value: number;
  status: 'usual' | 'below' | 'above' | 'unknown';
  low: number | null;
  high: number | null;
};

export type TodaySummary = {
  date: string;
  latestMetricsDate: string | null;
  metrics: {
    steps: number | null;
    moveCalories: number | null;
    restMinutes: number | null;
    breatheMinutes: number | null;
    readinessScore: number | null;
    source: string | null;
  } | null;
  readiness: {
    tone: 'good' | 'steady' | 'low' | 'none';
    headline: string;
    detail: string;
    versusMedian: number | null;
    score: number | null;
  };
  vitals: {
    hrv: VitalReading | null;
    restingHeartRate: VitalReading | null;
    sleepMinutes: VitalReading | null;
  };
  checkIn: (SavedCheckIn & { summary: string | null }) | null;
  prompts: Prompt[];
};

export type Patterns = {
  /** `collecting` until there are enough days with a 1-to-5 score to compare. */
  status: 'collecting' | 'ready';
  days: number;
  needsDays: number;
  windowDays: number;
  /** Whether the date asked about has a score, so it's one of those days. */
  dateCounts: boolean;
  /** Days that also have a sleep or heart reading. */
  readingDays: number;
  needsReadingDays: number;
  found: { factor: string; field: string; text: string }[];
  evidenceLink: string;
};

export type CheckInProgress = {
  date: string;
  /** Days with a check-in, ever. */
  checkIns: number;
  /** One line about the day, or null when it has no check-in. */
  note: { kind: string; text: string } | null;
  patterns: Patterns;
};
