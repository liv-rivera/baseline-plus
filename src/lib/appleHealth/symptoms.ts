// Names and severities for the symptoms people log in Apple's Health app.
// Identifiers: https://developer.apple.com/documentation/healthkit/symptom-type-identifiers
// Labels match the check-in starter sets where the two mean the same thing, so a symptom
// logged in Health lands on the same row as one tapped in Baseline+.

const PREFIX = "HKCategoryTypeIdentifier";

const LABELS: Record<string, string> = {
  AbdominalCramps: "Cramps",
  Acne: "Acne",
  BladderIncontinence: "Bladder incontinence",
  Bloating: "Bloating",
  BreastPain: "Breast pain",
  ChestTightnessOrPain: "Chest tightness or pain",
  Chills: "Chills",
  Constipation: "Constipation",
  Coughing: "Coughing",
  Diarrhea: "Diarrhea",
  Dizziness: "Dizziness",
  DrySkin: "Dry skin",
  Fainting: "Fainting",
  Fatigue: "Fatigue",
  Fever: "Fever",
  GeneralizedBodyAche: "Body aches",
  HairLoss: "Hair loss",
  Headache: "Headache",
  Heartburn: "Heartburn",
  HotFlashes: "Hot flashes",
  LossOfSmell: "Loss of smell",
  LossOfTaste: "Loss of taste",
  LowerBackPain: "Lower back pain",
  MemoryLapse: "Memory lapse",
  MoodChanges: "Mood changes",
  Nausea: "Nausea",
  NightSweats: "Night sweats",
  PelvicPain: "Pelvic pain",
  RapidPoundingOrFlutteringHeartbeat: "Racing heartbeat",
  RunnyNose: "Runny nose",
  ShortnessOfBreath: "Breathlessness",
  SinusCongestion: "Sinus congestion",
  SkippedHeartbeat: "Skipped heartbeat",
  SleepChanges: "Sleep changes",
  SoreThroat: "Sore throat",
  VaginalDryness: "Vaginal dryness",
  Vomiting: "Vomiting",
  Wheezing: "Wheezing",
};

export const APPLE_SYMPTOM_LABELS = Object.values(LABELS);

/** The label for a symptom record type, or null for any other record. */
export const appleSymptom = (type: string): string | null =>
  type.startsWith(PREFIX) ? (LABELS[type.slice(PREFIX.length)] ?? null) : null;

/**
 * Apple's severity on the check-in's 1 (none) to 5 (severe) scale. null when the symptom was
 * logged as just "Present", or the export left the severity out. Accepts the names and the
 * raw numbers behind them (HKCategoryValueSeverity 1 to 4).
 */
export function appleSeverity(value: string | undefined): number | null {
  const name = (value ?? "").replace(/^HKCategoryValue(Severity|Presence)/, "");
  if (name === "NotPresent" || name === "1") return 1;
  if (name === "Mild" || name === "2") return 2;
  if (name === "Moderate" || name === "3") return 3;
  if (name === "Severe" || name === "4") return 5;
  return null;
}

const WORKOUT_PREFIX = "HKWorkoutActivityType";
const WORKOUT_NAMES: Record<string, string> = {
  Running: "Run",
  Cycling: "Ride",
  Swimming: "Swim",
  MindAndBody: "Mind and body",
  HighIntensityIntervalTraining: "HIIT",
  TraditionalStrengthTraining: "Strength training",
  FunctionalStrengthTraining: "Functional strength",
};

/** A plain name for a workout type: "Run", "Yoga", "Stair climbing". */
export function appleWorkoutName(type: string | undefined): string {
  const key = (type ?? "").replace(WORKOUT_PREFIX, "");
  if (WORKOUT_NAMES[key]) return WORKOUT_NAMES[key];
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1, 60) : "Workout";
}
