// Pure types and validation for configurable check-in fields (T257). No database access here,
// so the rules can be unit tested and reused by the form (T258).

export const CHECK_IN_FIELD_KINDS = ["score", "faces", "yes_no", "number", "notes"] as const;
export type CheckInFieldKind = (typeof CHECK_IN_FIELD_KINDS)[number];

export const PROMPT_METRICS = ["hrv", "resting_heart_rate", "sleep_duration"] as const;
export type PromptMetric = (typeof PROMPT_METRICS)[number];

export type CheckInTime = "morning" | "evening";

export interface CheckInField {
  id: string;
  label: string;
  kind: CheckInFieldKind;
  /** Five descriptions for score fields (1 to 5), four for faces fields (1 to 4). */
  scoreLabels: string[] | null;
  unit: string | null;
  /** The owner's own daily goal, in `unit`. Only fluid fields can have one, and it's optional. */
  goal: number | null;
  position: number;
  systemKey: "energy" | "soreness" | "notes" | null;
  preset: string | null;
  promptMetrics: PromptMetric[];
  retired: boolean;
}

export type CheckInAnswer =
  | { kind: "score"; score: number }
  | { kind: "faces"; score: number }
  | { kind: "yes_no"; yesNo: boolean }
  | { kind: "number"; number: number }
  /** A rough fluid amount: 1 to 4, a step of FLUID_RANGES. Only when no exact number was given. */
  | { kind: "range"; range: number }
  | { kind: "notes"; tags: string[]; note: string };

/** Default descriptions for a new score field that measures a symptom (1 = none, 5 = severe). */
export const SYMPTOM_SCORE_LABELS = [
  "None",
  "Mild, easy to ignore",
  "Noticeable, but I can do what I planned",
  "Strong, I changed my plans for it",
  "Severe, it stopped me",
];

/** The four steps of a faces field, stored as 1 to 4. */
export const FACES = ["😞", "😐", "🙂", "😃"] as const;

/** Default descriptions for a new faces field. */
export const FACE_LABELS = ["Much less than I'd like", "A bit less", "About right", "Plenty"];

/** Approximate salt amounts for each face, from 10 mg up to 10 g (used by the POTS Salt field). */
export const SALT_FACE_LABELS = ["About 10 mg to 1 g", "About 1 to 3 g", "About 3 to 6 g", "About 6 to 10 g"];

/** Number fields with this unit are answered by tapping 0 to 10 instead of typing. */
export const OUT_OF_TEN = "out of 10";

export const FLUID_UNITS = ["L", "oz"] as const;
export type FluidUnit = (typeof FLUID_UNITS)[number];

/** What the website and the phone app say once a setting is saved. */
export const CHECK_IN_TIME_SAVED: Record<CheckInTime, string> = {
  morning: "Check-ins now describe last night and today.",
  evening: "Check-ins now describe the day just finished.",
};
export const FLUID_UNIT_SAVED: Record<FluidUnit, string> = {
  L: "Fluids are now in litres. Saved amounts were converted.",
  oz: "Fluids are now in US fluid ounces. Saved amounts were converted.",
};

/** Litres in one US fluid ounce. */
export const LITRES_PER_FL_OZ = 0.0295735;

/** Convert a fluid amount between litres and US fluid ounces, to two decimals. */
export function convertFluid(value: number, from: FluidUnit, to: FluidUnit): number {
  if (from === to) return value;
  const converted = from === "L" ? value / LITRES_PER_FL_OZ : value * LITRES_PER_FL_OZ;
  return Math.round(converted * 100) / 100;
}

export interface FluidRange {
  /** The smallest amount in this range. The range runs up to the next one's start. */
  from: number;
  label: string;
}

/**
 * The four ranges a fluid amount can be answered with, in the field's unit. Answers are saved as
 * the step (1 to 4), so the starts can't change without changing what saved answers mean. The two
 * units use round numbers that nearly match (32 oz is 0.95 L), so a step reads the same in both.
 */
export const FLUID_RANGES: Record<FluidUnit, readonly FluidRange[]> = {
  L: [
    { from: 0, label: "Under 1 L" },
    { from: 1, label: "1 to 2 L" },
    { from: 2, label: "2 to 3 L" },
    { from: 3, label: "3 L or more" },
  ],
  oz: [
    { from: 0, label: "Under 32 oz" },
    { from: 32, label: "32 to 64 oz" },
    { from: 64, label: "64 to 96 oz" },
    { from: 96, label: "96 oz or more" },
  ],
};

/** The ranges for a number field measured in a fluid unit, or null for any other field. */
export function fluidRanges(field: { kind: CheckInFieldKind; unit?: string | null }): readonly FluidRange[] | null {
  return field.kind === "number" && FLUID_UNITS.includes(field.unit as FluidUnit) ? FLUID_RANGES[field.unit as FluidUnit] : null;
}

/** The step (1 to 4) an exact amount falls in, or null when there's no usable amount. */
export function matchingRange(ranges: readonly FluidRange[], amount: string | number | null): number | null {
  if (amount === null || amount === "") return null;
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) return null;
  return ranges.filter((range) => value >= range.from).length;
}

export const LIMITS = {
  label: 40,
  scoreLabel: 80,
  unit: 12,
  tags: 20,
  tag: 30,
  note: 240,
  number: 999_999.99,
} as const;

const isFluidUnit = (unit: unknown): unit is FluidUnit => FLUID_UNITS.includes(unit as FluidUnit);

/** An amount typed in the unit `shown`, as an answer in the unit the field has now. */
function inFieldUnit(number: number, shown: unknown, unit: string | null | undefined): CheckInAnswer {
  const amount = isFluidUnit(shown) && isFluidUnit(unit) ? convertFluid(number, shown, unit) : number;
  return { kind: "number", number: Math.min(amount, LIMITS.number) };
}

/**
 * Parse one submitted value for a field. Returns null when the field was left empty,
 * an answer when it is valid, or an error message.
 * Empty always means "not recorded": never the lowest score, "no" or zero.
 * Fluid amounts also take `{ number, range }`: an exact number always wins, and the range counts
 * only when there isn't one. Add `unit`, the unit that was on screen, and a number typed before a
 * switch between litres and ounces is converted instead of being read in the new unit.
 */
export function parseCheckInAnswer(
  field: Pick<CheckInField, "kind" | "label"> & { unit?: string | null },
  raw: unknown,
): CheckInAnswer | null | { error: string } {
  const text = typeof raw === "string" ? raw.trim() : raw;
  switch (field.kind) {
    case "score": {
      if (text === "" || text === null || text === undefined) return null;
      const score = Number(text);
      if (!Number.isInteger(score) || score < 1 || score > 5)
        return { error: `${field.label}: choose 1 to 5.` };
      return { kind: "score", score };
    }
    case "faces": {
      if (text === "" || text === null || text === undefined) return null;
      const score = Number(text);
      if (!Number.isInteger(score) || score < 1 || score > 4)
        return { error: `${field.label}: choose one of the four faces.` };
      return { kind: "faces", score };
    }
    case "yes_no": {
      if (text === "" || text === null || text === undefined) return null;
      if (text === true || text === "yes" || text === "true") return { kind: "yes_no", yesNo: true };
      if (text === false || text === "no" || text === "false") return { kind: "yes_no", yesNo: false };
      return { error: `${field.label}: choose yes or no.` };
    }
    case "number": {
      if (typeof text === "object" && text !== null) {
        const { number, range, unit } = text as { number?: unknown; range?: unknown; unit?: unknown };
        const typed = typeof number === "object" && number !== null ? { error: `${field.label}: enter a number.` } : parseCheckInAnswer(field, number);
        const exact = typed && "kind" in typed && typed.kind === "number" ? inFieldUnit(typed.number, unit, field.unit) : typed;
        if (exact || range === "" || range === null || range === undefined) return exact;
        const step = Number(range);
        if (!fluidRanges(field) || !Number.isInteger(step) || step < 1 || step > 4)
          return { error: `${field.label}: enter a number or choose one of the ranges.` };
        return { kind: "range", range: step };
      }
      if (text === "" || text === null || text === undefined) return null;
      if (typeof text !== "number" && !/^\d+(\.\d{1,2})?$/.test(String(text)))
        return { error: `${field.label}: enter a number with up to two decimals.` };
      const value = Number(text);
      if (!Number.isFinite(value) || value < 0 || value > LIMITS.number)
        return { error: `${field.label}: enter a number from 0 to ${LIMITS.number}.` };
      if (field.unit === OUT_OF_TEN && value > 10) return { error: `${field.label}: choose 0 to 10.` };
      return { kind: "number", number: value };
    }
    case "notes": {
      if (text === "" || text === null || text === undefined) return null;
      const input = (typeof text === "string" ? { note: text } : text) as { tags?: unknown; note?: unknown };
      if (typeof input !== "object" || Array.isArray(input)) return { error: `${field.label}: invalid notes.` };
      const rawTags = Array.isArray(input.tags) ? input.tags : [];
      const tags = [...new Set(rawTags.map((tag) => String(tag).trim()).filter(Boolean))];
      const note = typeof input.note === "string" ? input.note.trim() : "";
      if (tags.length > LIMITS.tags) return { error: `${field.label}: use up to ${LIMITS.tags} tags.` };
      if (tags.some((tag) => tag.length > LIMITS.tag))
        return { error: `${field.label}: keep each tag under ${LIMITS.tag + 1} characters.` };
      if (note.length > LIMITS.note)
        return { error: `${field.label}: keep the note under ${LIMITS.note + 1} characters.` };
      if (!tags.length && !note) return null;
      return { kind: "notes", tags, note };
    }
  }
}

/**
 * Read a daily goal typed for a fluid field. Empty means no goal. `shown` is the unit that was on
 * screen, so a goal typed before a switch between litres and ounces is converted.
 */
export function parseGoal(
  field: Pick<CheckInField, "kind" | "unit">,
  raw: unknown,
  shown?: unknown,
): number | null | { error: string } {
  if (!fluidRanges(field)) return { error: "Only fluids measured in L or oz can have a goal." };
  const parsed = parseCheckInAnswer({ ...field, label: "Daily goal" }, { number: raw, unit: shown });
  if (!parsed || "error" in parsed) return parsed;
  if (parsed.kind !== "number" || parsed.number <= 0) return { error: "Daily goal: enter more than 0, or leave it empty for no goal." };
  return parsed.number;
}

export interface FieldDraft {
  label: string;
  kind: CheckInFieldKind;
  scoreLabels?: string[] | null;
  unit?: string | null;
  promptMetrics?: PromptMetric[];
}

/** Validate a new or edited field definition. Returns an error message or null. */
export function fieldDraftError(draft: FieldDraft): string | null {
  const label = draft.label.trim();
  if (!label || label.length > LIMITS.label) return `Use a name of 1 to ${LIMITS.label} characters.`;
  if (!CHECK_IN_FIELD_KINDS.includes(draft.kind)) return "Choose a field type.";
  if (draft.kind === "score") {
    const labels = draft.scoreLabels ?? SYMPTOM_SCORE_LABELS;
    if (labels.length !== 5 || labels.some((l) => !l.trim() || l.length > LIMITS.scoreLabel))
      return `Describe each score from 1 to 5 in up to ${LIMITS.scoreLabel} characters.`;
  } else if (draft.kind === "faces") {
    const labels = draft.scoreLabels ?? FACE_LABELS;
    if (labels.length !== 4 || labels.some((l) => !l.trim() || l.length > LIMITS.scoreLabel))
      return `Describe each of the four faces in up to ${LIMITS.scoreLabel} characters.`;
  } else if (draft.scoreLabels) return "Only score and faces fields have descriptions.";
  if (draft.unit && (draft.kind !== "number" || draft.unit.trim().length > LIMITS.unit))
    return `Only number fields have a unit, up to ${LIMITS.unit} characters.`;
  if (draft.promptMetrics?.some((m) => !PROMPT_METRICS.includes(m))) return "Unknown metric.";
  return null;
}
