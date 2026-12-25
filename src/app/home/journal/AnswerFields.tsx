"use client";
import { useState } from "react";
import { type CheckInAnswer, type CheckInField, FACES, type FluidRange, matchingRange } from "@/lib/checkInValues";
import styles from "./checkIn.module.css";

// The tap-to-answer controls, shared by the journal form (which reads the hidden inputs)
// and the dashboard's quick check-in (which saves on every change).

export function ScoreField({
  field,
  initial,
  onChange,
}: {
  field: CheckInField;
  initial: number | null;
  onChange?: (value: number | null) => void;
}) {
  const [value, setValueState] = useState<number | null>(initial);
  const setValue = (next: number | null) => {
    setValueState(next);
    onChange?.(next);
  };
  const labels = field.scoreLabels ?? [];
  return (
    <fieldset className={styles.field} id={`field-${field.id}`}>
      <legend className={styles.label}>{field.label}</legend>
      <input type="hidden" name={`field_${field.id}`} value={value ?? ""} />
      <div className={styles.scale} role="radiogroup" aria-label={field.label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}: ${labels[n - 1] ?? ""}`}
            className={value === n ? styles.selected : undefined}
            onClick={() => setValue(value === n ? null : n)}
          >
            {n}
          </button>
        ))}
      </div>
      <p className={styles.hint}>
        {value ? labels[value - 1] : `1 ${labels[0]?.toLowerCase() ?? ""} · 5 ${labels[4]?.toLowerCase() ?? ""}`}
      </p>
    </fieldset>
  );
}

/** Four faces, each with its description underneath (for Salt, an approximate amount). */
export function FacesField({
  field,
  initial,
  onChange,
}: {
  field: CheckInField;
  initial: number | null;
  onChange?: (value: number | null) => void;
}) {
  const [value, setValueState] = useState<number | null>(initial);
  const setValue = (next: number | null) => {
    setValueState(next);
    onChange?.(next);
  };
  const labels = field.scoreLabels ?? [];
  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{field.label}</legend>
      <input type="hidden" name={`field_${field.id}`} value={value ?? ""} />
      <FaceButtons name={field.label} labels={labels} value={value} onPick={(step) => setValue(value === step ? null : step)} />
    </fieldset>
  );
}

function FaceButtons({ name, labels, value, onPick }: { name: string; labels: string[]; value: number | null; onPick: (step: number) => void }) {
  return (
    <div className={styles.faces} role="radiogroup" aria-label={name}>
      {FACES.map((face, i) => (
        <button
          key={face}
          type="button"
          role="radio"
          aria-checked={value === i + 1}
          aria-label={labels[i] ?? face}
          className={value === i + 1 ? styles.selected : undefined}
          onClick={() => onPick(i + 1)}
        >
          <span className={styles.face} aria-hidden="true">
            {face}
          </span>
          <span className={styles.faceLabel}>{labels[i]}</span>
        </button>
      ))}
    </div>
  );
}

/** The rough amounts for a fluid. Plain labels, because more isn't better for everyone. */
function RangeButtons({ name, ranges, value, onPick }: { name: string; ranges: readonly FluidRange[]; value: number | null; onPick: (step: number) => void }) {
  return (
    <div className={styles.ranges} role="radiogroup" aria-label={name}>
      {ranges.map((range, i) => (
        <button
          key={range.from}
          type="button"
          role="radio"
          aria-checked={value === i + 1}
          className={value === i + 1 ? styles.selected : undefined}
          onClick={() => onPick(i + 1)}
        >
          {range.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A fluid amount: tap a range or type the exact number. Typing selects the range it falls in, and
 * the number is what counts. Tapping a different range replaces the number.
 */
export function FluidField({
  field,
  ranges,
  saved,
  onChange,
}: {
  field: CheckInField;
  ranges: readonly FluidRange[];
  saved?: CheckInAnswer;
  onChange?: (value: { number: string; unit: string | null } | { range: number } | null) => void;
}) {
  const [number, setNumber] = useState(saved?.kind === "number" ? String(saved.number) : "");
  const [range, setRange] = useState<number | null>(saved?.kind === "range" ? saved.range : null);
  // What was last passed on, so leaving the box without a change doesn't save again.
  const [sent, setSent] = useState(number);
  const selected = number ? matchingRange(ranges, number) : range;

  const pick = (step: number) => {
    // The lit button already says what the number says, so tapping it keeps the exact amount.
    if (number && step === selected) return;
    const next = step === selected ? null : step;
    setNumber("");
    setSent("");
    setRange(next);
    onChange?.(next === null ? null : { range: next });
  };
  const commit = (input: HTMLInputElement) => {
    if (input.value === sent || !input.validity.valid) return;
    setSent(input.value);
    onChange?.(input.value ? { number: input.value, unit: field.unit } : null);
  };
  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{field.label}</legend>
      <input type="hidden" name={`unit_${field.id}`} value={field.unit ?? ""} />
      <input type="hidden" name={`range_${field.id}`} value={number ? "" : (range ?? "")} />
      {field.goal !== null && <p className={styles.goal}>Your daily goal: {field.goal} {field.unit}</p>}
      <RangeButtons name={field.label} ranges={ranges} value={selected} onPick={pick} />
      <label className={styles.exact}>
        <span>Or the exact amount</span>
        <span className={styles.numberInput}>
          <input
            name={`field_${field.id}`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            aria-label={`${field.label}, exact amount in ${field.unit}`}
            value={number}
            onChange={(event) => {
              setNumber(event.target.value);
              // An emptied box means nothing recorded, not the range tapped before the number.
              setRange(null);
            }}
            onBlur={(event) => commit(event.currentTarget)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commit(event.currentTarget);
            }}
          />
          <span>{field.unit}</span>
        </span>
      </label>
    </fieldset>
  );
}

export function YesNoField({
  field,
  initial,
  onChange,
}: {
  field: CheckInField;
  initial: boolean | null;
  onChange?: (value: boolean | null) => void;
}) {
  const [value, setValueState] = useState<boolean | null>(initial);
  const setValue = (next: boolean | null) => {
    setValueState(next);
    onChange?.(next);
  };
  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{field.label}</legend>
      <input type="hidden" name={`field_${field.id}`} value={value === null ? "" : value ? "yes" : "no"} />
      <div className={styles.yesNo} role="radiogroup" aria-label={field.label}>
        {([true, false] as const).map((option) => (
          <button
            key={String(option)}
            type="button"
            role="radio"
            aria-checked={value === option}
            className={value === option ? styles.selected : undefined}
            onClick={() => setValue(value === option ? null : option)}
          >
            {option ? "Yes" : "No"}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const EFFORT_WORDS = ["Rest", "Very, very easy", "Easy", "Moderate", "Somewhat hard", "Hard", "Hard", "Very hard", "Very hard", "Very hard", "Maximal"];

/** A number from 0 to 10, answered by tapping. Used for number fields measured "out of 10". */
export function TenField({
  field,
  initial,
  onChange,
}: {
  field: CheckInField;
  initial: number | null;
  onChange?: (value: number | null) => void;
}) {
  const [value, setValueState] = useState<number | null>(initial);
  const setValue = (next: number | null) => {
    setValueState(next);
    onChange?.(next);
  };
  const words = field.label === "Session effort" ? EFFORT_WORDS : null;
  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{field.label}</legend>
      <input type="hidden" name={`field_${field.id}`} value={value ?? ""} />
      <div className={`${styles.scale} ${styles.ten}`} role="radiogroup" aria-label={field.label}>
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={words ? `${n}: ${words[n]}` : String(n)}
            className={value === n ? styles.selected : undefined}
            onClick={() => setValue(value === n ? null : n)}
          >
            {n}
          </button>
        ))}
      </div>
      {words && <p className={styles.hint}>{value === null ? "How hard the whole session felt. 0 rest · 10 maximal" : (words[value] ?? "")}</p>}
    </fieldset>
  );
}
