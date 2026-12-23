"use client";
import { useRouter } from "next/navigation";
import { Fragment, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CheckInPrompt as Prompt } from "@/lib/checkInPrompts";
import { OUT_OF_TEN, type CheckInAnswer, type CheckInField, fluidRanges } from "@/lib/checkInValues";
import { useOnReturn } from "@/lib/useOnReturn";
import { type CheckInFormState, submitCheckIn } from "./checkInActions";
import { CheckInPrompt } from "./CheckInPrompt";
import { FacesField, FluidField, ScoreField, TenField, YesNoField } from "./AnswerFields";
import styles from "./checkIn.module.css";

const initial: CheckInFormState = { ok: false, message: "" };

// Dismissed questions are remembered per day in this browser only.
const subscribeToStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const readStorage = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
};
const parseList = (text: string): string[] => {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
};

/**
 * The daily check-in: one screen, every field optional. Empty means "not recorded".
 * Field names: field_<id> for scores, yes/no and numbers; tag_<id> and note_<id> for Notes.
 */
export function CheckInForm({
  date,
  owner,
  fields,
  answers,
  revision,
  recentTags,
  prompts = [],
}: {
  date: string;
  owner: string;
  fields: CheckInField[];
  answers: Record<string, CheckInAnswer>;
  revision?: string;
  recentTags: string[];
  /** Questions from the day's metrics, shown above their linked field (T266). */
  prompts?: Prompt[];
}) {
  const [state, submit, pending] = useActionState(submitCheckIn, initial);
  const router = useRouter();
  // Answers given but not saved yet, which a fresh form would throw away.
  const unsaved = useRef(false);
  useEffect(() => {
    if (state.ok) unsaved.current = false;
  }, [state]);
  const touch = () => {
    unsaved.current = true;
  };
  // Questions and units can change in Settings, another tab or the phone app. The page gives
  // the form a new key when they do, so it starts over with the saved answers.
  useOnReturn(async () => {
    if (unsaved.current) return;
    const response = await fetch("/api/check-ins/settings", { cache: "no-store" }).catch(() => null);
    if (!response?.ok) return;
    const latest = (await response.json()) as { fields: CheckInField[] };
    if (!unsaved.current && JSON.stringify(latest.fields) !== JSON.stringify(fields)) router.refresh();
  });
  // A question goes away once its field has an answer, or when it's dismissed for the day.
  const [answered, setAnswered] = useState(() => new Set(Object.keys(answers)));
  const dismissKey = `check-in-prompts-dismissed:${owner}:${date}`;
  const stored = useSyncExternalStore(subscribeToStorage, () => readStorage(dismissKey), () => "[]");
  const [dismissedNow, setDismissedNow] = useState<string[]>([]);
  const dismissed = new Set([...parseList(stored), ...dismissedNow]);
  const dismiss = (metric: string) => {
    const next = [...new Set([...dismissed, metric])];
    setDismissedNow(next);
    try {
      localStorage.setItem(dismissKey, JSON.stringify(next));
    } catch {
      // Storage can be unavailable; the dismissal then lasts until the page reloads.
    }
  };
  const markAnswered = (fieldId: string, value: unknown) =>
    setAnswered((current) => {
      const next = new Set(current);
      if (value === null) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  const visiblePrompts = (fieldId: string) =>
    prompts.filter((p) => p.fieldId === fieldId && !dismissed.has(p.metric) && !answered.has(fieldId));
  const currentRevision = state.cleared ? "" : (state.revision ?? revision ?? "");
  return (
    <form
      action={submit}
      className={`${styles.form} ${styles.journal}`}
      aria-label="Daily check-in"
      onChange={touch}
      onClick={(event) => {
        // The tap-to-answer buttons. They don't fire a change event.
        if ((event.target as Element).closest('button[type="button"]')) touch();
      }}
    >
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="owner" value={owner} />
      <input type="hidden" name="revision" value={currentRevision} />
      {fields.map((field) => {
        const answer = state.cleared ? undefined : answers[field.id];
        switch (field.kind) {
          case "score":
            return (
              <Fragment key={field.id + (state.cleared ? "-cleared" : "")}>
                {visiblePrompts(field.id).map((prompt) => (
                  <CheckInPrompt key={prompt.metric} prompt={prompt} onDismiss={() => dismiss(prompt.metric)} />
                ))}
                <ScoreField
                  field={field}
                  initial={answer?.kind === "score" ? answer.score : null}
                  onChange={(value) => markAnswered(field.id, value)}
                />
              </Fragment>
            );
          case "faces":
            return (
              <FacesField
                key={field.id + (state.cleared ? "-cleared" : "")}
                field={field}
                initial={answer?.kind === "faces" ? answer.score : null}
              />
            );
          case "yes_no":
            return <YesNoField key={field.id + (state.cleared ? "-cleared" : "")} field={field} initial={answer?.kind === "yes_no" ? answer.yesNo : null} />;
          case "number": {
            const ranges = fluidRanges(field);
            if (ranges) return <FluidField key={field.id + (state.cleared ? "-cleared" : "")} field={field} ranges={ranges} saved={answer} />;
            if (field.unit === OUT_OF_TEN)
              return <TenField key={field.id + (state.cleared ? "-cleared" : "")} field={field} initial={answer?.kind === "number" ? answer.number : null} />;
            return (
              <label key={field.id + (state.cleared ? "-cleared" : "")} className={styles.number}>
                <span className={styles.label}>{field.label}</span>
                <span className={styles.numberInput}>
                  <input
                    name={`field_${field.id}`}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    defaultValue={answer?.kind === "number" ? answer.number : ""}
                  />
                  {field.unit && <span>{field.unit}</span>}
                </span>
              </label>
            );
          }
          case "notes":
            return (
              <NotesField
                key={field.id + (state.cleared ? "-cleared" : "")}
                field={field}
                initial={answer?.kind === "notes" ? answer : { tags: [], note: "" }}
                recentTags={recentTags}
              />
            );
        }
      })}
      <div className={styles.actions}>
        <button name="intent" value="save" disabled={pending}>
          {pending ? "Saving…" : currentRevision ? "Save changes" : "Save check-in"}
        </button>
        <span role="status" className={state.ok ? styles.ok : styles.problem}>
          {state.message}
        </span>
      </div>
      {currentRevision && (
        <details className={styles.clear}>
          <summary>Clear this day</summary>
          <label className={styles.confirm}>
            <input type="checkbox" name="confirm" value="yes" /> Remove every answer for {date}
          </label>
          <button name="intent" value="clear" disabled={pending}>
            Clear day
          </button>
        </details>
      )}
    </form>
  );
}

function NotesField({
  field,
  initial,
  recentTags,
}: {
  field: CheckInField;
  initial: { tags: string[]; note: string };
  recentTags: string[];
}) {
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [draft, setDraft] = useState("");
  const offered = [...new Set([...tags, ...recentTags])];
  function add() {
    const tag = draft.trim().slice(0, 30);
    if (tag && !tags.includes(tag) && tags.length < 20) setTags([...tags, tag]);
    setDraft("");
  }
  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{field.label}</legend>
      {tags.map((tag) => (
        <input key={tag} type="hidden" name={`tag_${field.id}`} value={tag} />
      ))}
      {offered.length > 0 && (
        <div className={styles.tags}>
          {offered.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={tags.includes(tag)}
              className={tags.includes(tag) ? styles.selected : undefined}
              onClick={() => setTags(tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag])}
            >
              {tag}
            </button>
          ))}
        </div>
      )}
      <div className={styles.addTag}>
        <input
          aria-label="New tag"
          placeholder="Add a tag, like heat or travel"
          value={draft}
          maxLength={30}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className={styles.secondary} onClick={add} disabled={!draft.trim()}>
          Add
        </button>
      </div>
      <textarea
        aria-label={`${field.label} text`}
        name={`note_${field.id}`}
        maxLength={240}
        placeholder="Anything else about today (optional)"
        defaultValue={initial.note}
      />
    </fieldset>
  );
}
