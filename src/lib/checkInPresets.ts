import { OUT_OF_TEN, SALT_FACE_LABELS, type CheckInFieldKind, type PromptMetric } from "./checkInValues.ts";

// Starter sets of check-in fields (T259, more conditions in T299). Each preset is plain data,
// so another condition can be added here without touching the database code. A preset only
// adds fields the owner doesn't already have; it never changes or removes existing ones.
//
// Rules for the data:
// - Every account already has Energy, Soreness and Notes, so no preset repeats them.
// - A field that appears in more than one preset uses the same label and kind everywhere
//   (Brain fog, Dizziness, Flare today, Meds taken, Restful sleep...), so adding two sets
//   never makes duplicates. A test checks this.
// - Only score fields named after a symptom link to prompt metrics, because the prompt asks
//   "Any more <label> than usual today?".
// - Wording describes what people track. No diagnosis, treatment advice or targets.

export interface PresetField {
  label: string;
  kind: Exclude<CheckInFieldKind, "notes">;
  unit?: string;
  scoreLabels?: string[];
  promptMetrics?: PromptMetric[];
}

export interface CheckInPreset {
  id: string;
  name: string;
  /** Who the set is for, in one short sentence. The settings page lists the fields itself. */
  description: string;
  fields: PresetField[];
}

/** Four faces for how restful last night's sleep felt. */
export const RESTFUL_SLEEP_LABELS = ["Not restful at all", "A little restful", "Mostly restful", "Fully restful"];

/** Four faces for overall mood. */
export const MOOD_LABELS = ["Low", "A bit flat", "Good", "Great"];

const restfulSleep: PresetField = { label: "Restful sleep", kind: "faces", scoreLabels: RESTFUL_SLEEP_LABELS };
const brainFog: PresetField = { label: "Brain fog", kind: "score", promptMetrics: ["sleep_duration"] };
const dizziness: PresetField = { label: "Dizziness", kind: "score", promptMetrics: ["resting_heart_rate"] };
const jointPain: PresetField = { label: "Joint pain", kind: "score", promptMetrics: ["sleep_duration"] };
const flareToday: PresetField = { label: "Flare today", kind: "yes_no" };
const medsTaken: PresetField = { label: "Meds taken", kind: "yes_no" };
const periodToday: PresetField = { label: "Period today", kind: "yes_no" };
const bloating: PresetField = { label: "Bloating", kind: "score" };
const numbness: PresetField = { label: "Numbness or tingling", kind: "score" };
const lows: PresetField = { label: "Lows", kind: "number", unit: "lows" };
const lowDuringExercise: PresetField = { label: "Low during exercise", kind: "yes_no" };
const headache: PresetField = { label: "Headache", kind: "score", promptMetrics: ["sleep_duration"] };

export const CHECK_IN_PRESETS: CheckInPreset[] = [
  {
    id: "pots",
    name: "POTS",
    description: "For conditions where standing up, fluids and salt make a difference.",
    fields: [
      dizziness,
      brainFog,
      flareToday,
      { label: "Fluids", kind: "number", unit: "L" },
      { label: "Salt", kind: "faces", scoreLabels: SALT_FACE_LABELS },
      { label: "Compression worn", kind: "yes_no" },
      medsTaken,
    ],
  },
  {
    id: "me-cfs",
    name: "ME/CFS and Long COVID",
    description: "For pacing around crashes, where symptoms can show up a day or two after effort.",
    fields: [
      { label: "Crash symptoms", kind: "score", promptMetrics: ["hrv"] },
      brainFog,
      dizziness,
      restfulSleep,
      { label: "Crash today", kind: "yes_no" },
      { label: "Stayed within my limits", kind: "yes_no" },
    ],
  },
  {
    id: "hypermobility",
    name: "Hypermobility and EDS",
    description: "For hypermobile EDS, hypermobility spectrum disorder and similar.",
    fields: [
      jointPain,
      { label: "Joint instability", kind: "score" },
      { label: "Stomach upset", kind: "score" },
      dizziness,
      { label: "Subluxation or dislocation", kind: "yes_no" },
      { label: "Brace or tape used", kind: "yes_no" },
      { label: "Physio exercises done", kind: "yes_no" },
    ],
  },
  {
    id: "fibromyalgia",
    name: "Fibromyalgia",
    description: "For fibromyalgia and other widespread pain.",
    fields: [
      { label: "Widespread pain", kind: "score", promptMetrics: ["sleep_duration"] },
      { label: "Stiffness", kind: "score" },
      brainFog,
      restfulSleep,
      flareToday,
      medsTaken,
    ],
  },
  {
    id: "migraine",
    name: "Migraine and headache",
    description: "For migraine and other headaches, including whether a period lines up with them.",
    fields: [
      headache,
      { label: "Nausea", kind: "score" },
      { label: "Light or sound sensitivity", kind: "score" },
      { label: "Migraine attack", kind: "yes_no" },
      { label: "Relief meds taken", kind: "yes_no" },
      periodToday,
    ],
  },
  {
    id: "arthritis",
    name: "Arthritis and autoimmune",
    description: "For rheumatoid or psoriatic arthritis, lupus and similar joint and autoimmune conditions.",
    fields: [
      jointPain,
      { label: "Morning stiffness", kind: "number", unit: "min" },
      { label: "Swollen joints", kind: "yes_no" },
      { label: "Rash or skin flare", kind: "yes_no" },
      flareToday,
      medsTaken,
    ],
  },
  {
    id: "gut",
    name: "Gut conditions",
    description: "For Crohn's, colitis, IBS and other gut conditions.",
    fields: [
      { label: "Stomach pain", kind: "score", promptMetrics: ["sleep_duration"] },
      bloating,
      { label: "Urgency", kind: "score" },
      { label: "Toilet trips", kind: "number", unit: "trips" },
      flareToday,
      medsTaken,
    ],
  },
  {
    id: "ms",
    name: "Multiple sclerosis",
    description: "For MS and similar nerve conditions, including whether heat made symptoms worse.",
    fields: [
      numbness,
      { label: "Balance trouble", kind: "score" },
      { label: "Stiffness", kind: "score" },
      { label: "Bladder urgency", kind: "score" },
      brainFog,
      { label: "Heat made it worse", kind: "yes_no" },
      flareToday,
    ],
  },
  {
    id: "mast-cell",
    name: "Mast cell reactions",
    description: "For MCAS and allergy-like reactions, often tracked alongside POTS or EDS.",
    fields: [
      { label: "Flushing", kind: "score" },
      { label: "Hives or itching", kind: "score" },
      { label: "Stomach upset", kind: "score" },
      dizziness,
      { label: "Reaction today", kind: "yes_no" },
      { label: "Antihistamine taken", kind: "yes_no" },
    ],
  },
  {
    id: "thyroid",
    name: "Thyroid",
    description: "For Hashimoto's, Graves' and other thyroid conditions, whether things run slow or fast.",
    fields: [
      { label: "Feeling cold", kind: "score" },
      { label: "Feeling hot or sweaty", kind: "score" },
      { label: "Racing heart", kind: "score" },
      brainFog,
      medsTaken,
    ],
  },
  {
    id: "asthma",
    name: "Asthma and breathing",
    description: "For asthma and breathing that tightens up with exercise, cold air or pollen.",
    fields: [
      { label: "Breathlessness", kind: "score" },
      { label: "Cough or wheeze", kind: "score" },
      { label: "Reliever puffs", kind: "number", unit: "puffs" },
      { label: "Preventer taken", kind: "yes_no" },
    ],
  },
  {
    id: "type-1-diabetes",
    name: "Type 1 diabetes",
    description: "For managing glucose around training. Uses time in range and lows, so mg/dL and mmol/L both work.",
    fields: [
      { label: "Time in range", kind: "number", unit: "%" },
      lows,
      { label: "Carbs before exercise", kind: "number", unit: "g" },
      lowDuringExercise,
      { label: "Insulin changed for exercise", kind: "yes_no" },
    ],
  },
  {
    id: "type-2-diabetes",
    name: "Type 2 diabetes",
    description: "For type 2 diabetes, with or without a glucose monitor or medication.",
    fields: [
      { label: "Thirst", kind: "score" },
      numbness,
      lows,
      lowDuringExercise,
      { label: "Feet checked", kind: "yes_no" },
      medsTaken,
    ],
  },
  {
    id: "cycle",
    name: "Period and cycle",
    description: "For anyone who has periods, with or without a condition.",
    fields: [
      periodToday,
      { label: "Cramps", kind: "score" },
      bloating,
      { label: "Low mood", kind: "score" },
      headache,
    ],
  },
  {
    id: "session-effort",
    name: "Session effort",
    description: "How hard training felt, from 0 to 10. Goes with any other set.",
    fields: [{ label: "Session effort", kind: "number", unit: OUT_OF_TEN }],
  },
  {
    id: "everyday",
    name: "Everyday training",
    description: "No condition needed: the everyday things that change how training feels.",
    fields: [
      { label: "Stress", kind: "score", promptMetrics: ["hrv"] },
      { label: "Mood", kind: "faces", scoreLabels: MOOD_LABELS },
      restfulSleep,
      { label: "Caffeine", kind: "number", unit: "cups" },
      { label: "Alcohol", kind: "number", unit: "drinks" },
    ],
  },
];

export function findPreset(id: string): CheckInPreset | undefined {
  return CHECK_IN_PRESETS.find((preset) => preset.id === id);
}

/** The preset's fields that aren't on the form yet (compared by name, ignoring case). */
export function missingPresetFields(preset: CheckInPreset, activeLabels: string[]): PresetField[] {
  const have = new Set(activeLabels.map((label) => label.trim().toLowerCase()));
  return preset.fields.filter((field) => !have.has(field.label.toLowerCase()));
}

const listed = (labels: string[]) =>
  labels.length <= 1 ? labels.join("") : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;

/** What adding a starter set did, in words for the person. */
export function describePresetResult({
  added,
  restored,
  skipped,
}: {
  added: string[];
  restored: string[];
  skipped: string[];
}): string {
  if (!added.length && !restored.length) return "You already have every field in this set.";
  const parts: string[] = [];
  if (added.length) parts.push(`Added ${listed(added)}.`);
  if (restored.length) parts.push(`Brought back ${listed(restored)}.`);
  if (skipped.length) parts.push(`You already had ${listed(skipped)}.`);
  return parts.join(" ");
}
