"use client";
import { useState } from "react";
import { type CheckInField, FACES } from "@/lib/checkInValues";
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
      <div className={styles.faces} role="radiogroup" aria-label={field.label}>
        {FACES.map((face, i) => (
          <button
            key={face}
            type="button"
            role="radio"
            aria-checked={value === i + 1}
            aria-label={labels[i] ?? face}
            className={value === i + 1 ? styles.selected : undefined}
            onClick={() => setValue(value === i + 1 ? null : i + 1)}
          >
            <span className={styles.face} aria-hidden="true">
              {face}
            </span>
            <span className={styles.faceLabel}>{labels[i]}</span>
          </button>
        ))}
      </div>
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
