export type Activity = {
  id: string;
  name: string;
  durationMinutes: number;
  calories: number;
};

export type StepActivity = {
  id: string;
  name: string;
  durationMinutes: number;
  steps: number;
};

export type RestPeriod = {
  id: string;
  name: string;
  durationMinutes: number;
};

export type BreathworkSession = {
  id: string;
  name: string;
  durationMinutes: number;
};

export type MetricDetailEntry = {
  id: string;
  name: string;
  detail: string;
  value: number;
};

export type MetricDetailRecord = {
  date: string;
  total: number | null;
  entries: MetricDetailEntry[];
};

/** One answer from a field the owner added, such as Dizziness or Fluids. */
export type CheckInSymptom =
  | { label: string; kind: "score"; value: number; unit?: null }
  /** Faces 1 to 4 (😞 😐 🙂 😃), with the face's description when it has one. */
  | { label: string; kind: "faces"; value: number; unit?: null; description?: string | null }
  | { label: string; kind: "yes_no"; value: boolean; unit?: null }
  | { label: string; kind: "number"; value: number; unit?: string | null }
  /** A fluid amount given as a range: step 1 to 4 of FLUID_RANGES for its unit. */
  | { label: string; kind: "range"; value: number; unit?: string | null };

/** The check-in saved for the same local date as the day's metrics. */
export type DayCheckIn = {
  energy: number | null;
  soreness: number | null;
  /** Answers to every other field, in form order. Hidden fields keep their answers. */
  symptoms?: CheckInSymptom[];
  tags?: string[];
};

/** A check-in with its local date. Days can have one without any imported totals. */
export type DatedCheckIn = { date: string; checkIn: DayCheckIn };

/** A day's heart readings: mean HRV in ms and resting heart rate in bpm. */
export type DayVitals = {
  date: string;
  hrv: number | null;
  restingHeartRate: number | null;
  /** High heart rate notifications from the Watch. Left out when there were none. */
  highHeartRateAlerts?: number;
};

/** A symptom logged in another app. severity is on the check-in's 1-to-5 scale, null when only "present". */
export type ImportedSymptom = { date: string; symptom: string; severity: number | null };

/** A workout from an export. startedAt is an ISO instant; date is the local day it started. */
export type ImportedWorkout = {
  date: string;
  startedAt: string;
  name: string;
  minutes: number;
  /** Left out when the export or the phone didn't have them. */
  distanceMeters?: number;
  averageHeartRate?: number;
};

export type MetricSource = "demo" | "import" | "manual" | "apple_health" | "garmin" | "strava" | "oura";

/** Sources that come from a device or app export, where a blank total means "not recorded". */
export const EXPORT_SOURCES = ["apple_health", "garmin", "strava", "oura"] as const;
export type ExportSource = (typeof EXPORT_SOURCES)[number];

export const SOURCE_NAMES: Record<MetricSource, string> = {
  demo: "Sample data",
  import: "CSV import",
  manual: "Entered by hand",
  apple_health: "Apple Health",
  garmin: "Garmin",
  strava: "Strava",
  oura: "Oura",
};

export type DailyMetrics = {
  date: string;
  source?: MetricSource;
  /** null means nothing was recorded that day. 0 is an observed zero. */
  steps: number | null;
  moveCalories: number | null;
  restMinutes: number | null;
  breatheMinutes: number | null;
  readinessScore: number | null;
  manuallyCorrected?: boolean;
  checkIn?: DayCheckIn;
  activities: Activity[];
  stepActivities: StepActivity[];
  restPeriods: RestPeriod[];
  breathworkSessions: BreathworkSession[];
};

export type Averages = {
  steps: number;
  moveCalories: number;
  restMinutes: number;
  breatheMinutes: number;
}

export type Trends = {
  steps: number | null;
  moveCalories: number | null;
  restMinutes: number | null;
  breatheMinutes: number | null;
}

export type Changes = {
  steps: number | null;
  moveCalories: number | null;
  restMinutes: number | null;
  breatheMinutes: number | null;
}
