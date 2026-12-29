// The JSON shapes from docs/api.md in the repo root.

export type Metric = 'hrv' | 'resting_heart_rate' | 'sleep_duration';

export type CheckInField = {
  id: string;
  label: string;
  kind: 'score' | 'faces' | 'yes_no' | 'number' | 'notes';
  /** Five descriptions for score fields (1 to 5), four for faces fields (1 to 4). */
  scoreLabels: string[] | null;
  unit: string | null;
  /** The person's own daily goal for a fluid, in `unit`. Missing from settings saved by an older version. */
  goal?: number | null;
  position: number;
  /** Set for Energy, Soreness and Notes, which can be hidden but not deleted. */
  systemKey: 'energy' | 'soreness' | 'notes' | null;
};

export type SavedAnswer =
  | { kind: 'score'; score: number }
  | { kind: 'faces'; score: number }
  | { kind: 'yes_no'; yesNo: boolean }
  | { kind: 'number'; number: number }
  /** A fluid amount given as a range (1 to 4) instead of an exact number. */
  | { kind: 'range'; range: number }
  | { kind: 'notes'; tags: string[]; note: string };

export type SavedCheckIn = {
  date: string;
  revision: string;
  /** When the day last changed, in ISO time. Only on the day's own check-in, not on today's summary. */
  updatedAt?: string;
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

/** Runs from `from` up to the next range's start. */
export type FluidRange = { from: number; label: string };

export type CheckInSettings = {
  checkInTime: 'morning' | 'evening';
  fluidUnit: 'L' | 'oz';
  fields: CheckInField[];
  recentTags: string[];
  faces: string[];
  /** The ranges for number fields in each fluid unit. Missing from settings saved by an older version. */
  fluidRanges?: Record<string, FluidRange[]>;
  limits: { tags: number; tag: number; note: number; number: number };
};

/** GET /api/check-ins/fields */
export type CheckInQuestions = {
  /** The questions on the check-in, in order. */
  fields: CheckInField[];
  /** Hidden ones. Their answers are kept. */
  hidden: CheckInField[];
  /** Sets with something left to add, and the names of what each would add. */
  starterSets: { id: string; name: string; description: string; adds: string[] }[];
  faces: string[];
  limits: { label: number; scoreLabel: number; unit: number };
};

type Option = { id: string; label: string };

export type AboutYouAnswers = {
  birthYear: number | null;
  conditions: string[];
  otherConditions: string;
  goals: string[];
  activities: string[];
  exerciseFrequency: string | null;
};

/** GET /api/about-you */
export type AboutYou = {
  answers: AboutYouAnswers;
  choices: Record<'conditions' | 'goals' | 'activities' | 'exerciseFrequency', Option[]>;
  limits: { otherConditions: number };
};

/** What can be added to the notes from the account and records. */
export type NotesInclude = 'name' | 'conditions' | 'flares';

export type CoachNotes = {
  on: boolean;
  affects: string;
  limits: string;
  helps: string;
  include: NotesInclude[];
};

/** GET /api/coach-notes. Conditions and flares are empty while the notes are off. */
export type CoachNotesView = {
  notes: CoachNotes;
  conditions: string[];
  /** The last six months, newest first. */
  flares: Omit<Flare, 'trainedDays'>[];
  /** The newest check-in. */
  asOf: string | null;
  maxLength: number;
};

/** GET /api/connections */
export type Connections = {
  connections: {
    provider: 'oura' | 'garmin';
    needsReconnect: boolean;
    lastSyncedAt: string | null;
    problem: string | null;
  }[];
  ouraAvailable: boolean;
};

/** POST /api/connections/oura/app */
export type OuraFlow = { url: string; flow: string };

/** POST /api/connections/sync. Services that weren't due for a sync are left out. */
export type SyncedDevices = { results: { provider: string; changedDays: number; error: string | null }[] };

/** GET /api/plan */
export type Plan = {
  plan: { name: string; price: string; status: string; summary: string; includes: string[] };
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

/** One part of a day's total: a walk, a session, a nap. */
type Entry = { id: string; name: string; durationMinutes: number };

/** A day's totals. null means nothing was recorded; 0 is a recorded zero. */
export type DayRecord = {
  date: string;
  source?: string;
  steps: number | null;
  moveCalories: number | null;
  restMinutes: number | null;
  breatheMinutes: number | null;
  activities: (Entry & { calories: number })[];
  stepActivities: (Entry & { steps: number })[];
  restPeriods: Entry[];
  breathworkSessions: Entry[];
};

export type DayAnswers = {
  date: string;
  checkIn: {
    energy: number | null;
    soreness: number | null;
    symptoms?: { label: string; kind: 'score' | 'faces' | 'yes_no' | 'number' | 'range'; value: number | boolean }[];
  };
};

/** GET /api/metrics, the parts the app shows. */
export type Records = {
  metrics: DayRecord[];
  checkIns: DayAnswers[];
  vitals: { date: string; hrv: number | null; restingHeartRate: number | null; highHeartRateAlerts?: number }[];
};

/** Points above or below the 3 days before, for the training day and the 3 days after it. */
export type ResponseCurve = {
  field: string;
  bigger: number[];
  lighter: number[];
  days: number;
  rise: { day: number; points: number } | null;
};

export type SessionOutcome = {
  date: string;
  minutes: number;
  name: string;
  effort: number | null;
  result: 'up' | 'steady';
  fields: string[];
  settledAfter: number | null;
};

export type AfterTraining = {
  basis: 'minutes' | 'effort';
  middle: number | null;
  curves: ResponseCurve[];
  groups: { label: string; days: number; up: number }[];
  sessions: SessionOutcome[];
};

export type LinesUp =
  | { status: 'collecting'; days: number }
  | {
      status: 'ready';
      days: number;
      insights: {
        factor: string;
        field: string;
        text: string;
        groups: { label: string; average: number; days: number }[];
      }[];
    };

export type Flare = {
  start: string;
  end: string;
  days: number;
  ongoing: boolean;
  /** The person marked it, rather than it being found from their scores. */
  marked: boolean;
  fields: string[];
  trainedDays: number;
};

export type Flares =
  | { status: 'collecting'; days: number }
  | {
      status: 'ready';
      days: number;
      flares: Flare[];
      usualLength: number | null;
      earlySigns: ({ status: 'collecting' } | { status: 'tested'; reliable: boolean; now: boolean }) & { text: string };
    };

/** Workouts in a flare next to similar ones on other days. Often empty. */
export type SameEffort = {
  groups: {
    label: string;
    gap: number;
    clear: boolean;
    text: string;
    flares: number;
    workouts: { date: string; name: string; minutes: number; heartRate: number; usual: number; similar: number }[];
  }[];
};

/** GET /api/insights */
export type Insights = {
  asOf: string | null;
  afterTraining: AfterTraining;
  linesUp: LinesUp;
  /** Missing from an answer the phone kept from before flares were added. */
  flares?: Flares;
  /** Missing from an answer kept from before it was added. */
  sameEffort?: SameEffort;
  tracksCrashes: boolean;
  evidence: Record<'afterTraining' | 'linesUp', { link: string }[]> & {
    flares?: { link: string }[];
    sameEffort?: { link: string }[];
  };
  needs: { checkInDays: number; biggerDays: number; sessionsPerGroup: number; usualDays?: number };
};

/** What someone wrote for an event. `plan` goes from a part's id to their text, one point per line. */
export type EventDetails = {
  name: string;
  date: string;
  /** "HH:MM", or null when it isn't set. */
  startTime: string | null;
  place: string;
  plan: Record<string, string>;
};

export type EventPlan = EventDetails & {
  id: string;
  outcome: string | null;
  /** What to remember for the next one. */
  nextTime: string;
};

/** GET /api/events */
export type Events = {
  /** Soonest date first, past ones included. */
  events: EventPlan[];
  /** The parts of a plan, in order. `out` is the way to do less or stop. */
  parts: { id: string; title: string; hint: string; example: string; group: 'day' | 'out' }[];
  outcomes: { id: string; label: string; reply: string }[];
  safetyNote: string;
  limits: { name: number; place: number; part: number; nextTime: number };
};

export type WorkoutDetails = {
  date: string;
  activity: 'run' | 'ride' | 'walk' | 'swim' | 'strength' | 'yoga';
  /** Their own name for it, or empty. */
  name: string;
  minutes: number;
  hard: boolean;
};

/** What they'll do instead of the workout. 0 minutes is rest. */
export type Lighter = { title: string; minutes: number };

export type PlannedWorkout = WorkoutDetails & {
  id: string;
  done: boolean;
  /** It came from a calendar on this iPhone. */
  calendar: boolean;
  lighter: Lighter | null;
};

/** Two weeks of planned workouts, starting on `from`. */
export type WeekPlan = {
  from: string;
  workouts: PlannedWorkout[];
  /** They said they have ME/CFS or Long COVID, so lighter versions stay shorter. */
  crashProne: boolean;
  limits: { name: number; minMinutes: number; maxMinutes: number };
};
