"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { FacesField, FluidField, ScoreField, TenField, YesNoField } from "@/app/home/journal/AnswerFields";
import { CheckInPrompt } from "@/app/home/journal/CheckInPrompt";
import form from "@/app/home/journal/checkIn.module.css";
import type { CheckInPrompt as Prompt } from "@/lib/checkInPrompts";
import type { SavedCheckIn } from "@/lib/checkIns";
import { OUT_OF_TEN, type CheckInAnswer, type CheckInField, fluidRanges } from "@/lib/checkInValues";
import { localToday } from "@/lib/localDate";
import { QuickCheckInSaver, type QuickAnswer, type SaveStatus } from "@/lib/quickCheckInSaver";
import { subscribeToFocus, useOnReturn } from "@/lib/useOnReturn";
import styles from "./QuickCheckIn.module.css";

/** How many questions show before "More". They're the first ones in Settings > Daily check-in. */
const MAIN_FIELDS = 3;

// The day the card was last hidden, remembered in this browser only. It's back the next day.
const HIDDEN_KEY = "quick-check-in-hidden";
const isHidden = (date: string) => {
  try {
    return localStorage.getItem(HIDDEN_KEY) === date;
  } catch {
    return false;
  }
};
const rememberHidden = (date: string, hidden: boolean) => {
  try {
    if (hidden) localStorage.setItem(HIDDEN_KEY, date);
    else localStorage.removeItem(HIDDEN_KEY);
  } catch {
    // Storage can be unavailable; the choice then lasts until the page reloads.
  }
};

type Loaded = { fields: CheckInField[]; checkIn: SavedCheckIn | null; prompts: Prompt[] };

async function readToday(date: string, signal?: AbortSignal): Promise<Loaded> {
  const read = async (url: string) => {
    const response = await fetch(url, { cache: "no-store", signal });
    if (!response.ok) throw new Error("Could not load the check-in.");
    return response.json();
  };
  const [settings, day] = await Promise.all([read("/api/check-ins/settings"), read(`/api/check-ins/${date}`)]);
  return { fields: settings.fields, checkIn: day.checkIn, prompts: day.prompts };
}

/** Today's check-in at the top of the dashboard. Every tap saves on its own. */
export function QuickCheckIn({ onSaved }: { onSaved?: () => void }) {
  // A tab left open overnight moves on to the new day when it's looked at again.
  const date = useSyncExternalStore(subscribeToFocus, () => localToday(), () => "");
  return date ? <Today key={date} date={date} onSaved={onSaved} /> : null;
}

function Today({ date, onSaved }: { date: string; onSaved?: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | "failed" | null>(null);
  const [hidden, setHidden] = useState(() => isHidden(date));
  const hideButton = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  const change = (next: boolean) => {
    rememberHidden(date, next);
    // The pressed button disappears, so keyboard focus moves to the one that undoes it.
    flushSync(() => setHidden(next));
    (next ? showButton : hideButton).current?.focus();
  };
  useEffect(() => {
    const controller = new AbortController();
    readToday(date, controller.signal)
      .then(setLoaded)
      .catch(() => {
        if (!controller.signal.aborted) setLoaded("failed");
      });
    return () => controller.abort();
  }, [date]);

  // Questions, units and answers can change in Settings, another tab or the phone app.
  const [version, setVersion] = useState(0);
  const saver = useRef<QuickCheckInSaver | null>(null);
  const keepSaver = useCallback((next: QuickCheckInSaver) => {
    saver.current = next;
  }, []);
  useOnReturn(async () => {
    if (loaded === null) return;
    const revision = saver.current?.revision;
    const next = await readToday(date).catch(() => null);
    if (!next) return;
    const now = saver.current;
    now?.dropHidden(next.fields.map((field) => field.id));
    // Leave answers that are being saved, or were saved while this was loading.
    if (now && (now.busy || now.revision !== revision)) return;
    const unchanged =
      loaded !== "failed" &&
      revision === next.checkIn?.revision &&
      JSON.stringify(loaded.fields) === JSON.stringify(next.fields);
    if (unchanged) return;
    setLoaded(next);
    setVersion((n) => n + 1);
  });

  const journalHref = `/home/journal?date=${date}#check-in`;
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  return (
    <>
      {hidden && (
        <button ref={showButton} type="button" className={styles.show} onClick={() => change(false)}>
          Show today’s check-in
        </button>
      )}
      {/* Hidden rather than removed, so an answer still being saved can finish or report a problem. */}
      <section className={styles.card} aria-labelledby="quick-check-in-title" hidden={hidden}>
        <div className={styles.heading}>
          <h2 id="quick-check-in-title">How was today?</h2>
          <p>{day}</p>
          <button ref={hideButton} type="button" className={styles.hide} onClick={() => change(true)}>
            Hide for today
          </button>
        </div>
        {loaded === null && <p className={styles.note} role="status">Loading your questions…</p>}
        {loaded === "failed" && (
          <p className={styles.note} role="alert">
            Could not load your questions. <Link href={journalHref}>Open the journal</Link>
          </p>
        )}
        {loaded && loaded !== "failed" && <Questions key={version} onSaver={keepSaver} date={date} journalHref={journalHref} onSaved={onSaved} onProblem={() => setHidden(false)} {...loaded} />}
      </section>
    </>
  );
}

function Questions({ date, journalHref, fields, checkIn, prompts, onSaved, onProblem, onSaver }: Loaded & { onSaver: (saver: QuickCheckInSaver) => void; date: string; journalHref: string; onSaved?: () => void; onProblem: () => void }) {
  const [status, setStatus] = useState<SaveStatus>({ state: "idle" });
  const [quiet, setQuiet] = useState<string[]>(() => Object.keys(checkIn?.answers ?? {}));
  // One saver per card: it holds the revision between taps.
  const [saver] = useState(() => {
    const report = (next: SaveStatus) => {
      setStatus(next);
      if (next.state === "error") onProblem();
    };
    return new QuickCheckInSaver(date, checkIn, report, onSaved);
  });
  useEffect(() => onSaver(saver), [onSaver, saver]);
  const { main, more } = useMemo(() => {
    const tappable = fields.filter((f) => f.kind !== "notes" && (f.kind !== "number" || f.unit === OUT_OF_TEN || fluidRanges(f)));
    const first = tappable.slice(0, MAIN_FIELDS);
    return { main: first, more: fields.filter((f) => f.kind !== "notes" && !first.includes(f)) };
  }, [fields]);

  const answer = (field: CheckInField, value: QuickAnswer) => {
    setQuiet((ids) => [...new Set([...ids, field.id])]);
    void saver.save(field.id, value);
  };
  const row = (field: CheckInField) => (
    <div key={field.id} className={styles.question}>
      {prompts
        .filter((p) => p.fieldId === field.id && !quiet.includes(field.id) && !quiet.includes(p.metric))
        .map((p) => (
          <CheckInPrompt key={p.metric} prompt={p} onDismiss={() => setQuiet((ids) => [...ids, p.metric])} />
        ))}
      <Answer field={field} saved={checkIn?.answers[field.id]} onChange={(value) => answer(field, value)} />
    </div>
  );

  return (
    <div className={`${styles.body} ${form.form}`}>
      <div className={styles.questions}>{main.map(row)}</div>
      {more.length > 0 && (
        <details className={styles.more}>
          <summary>
            More questions <span>({more.length})</span>
          </summary>
          <div className={styles.questions}>{more.map(row)}</div>
        </details>
      )}
      <div className={styles.footer}>
        <Link href={journalHref}>Add a note or tags</Link>
        <Link href="/home/settings/check-in#check-in-fields">Choose questions</Link>
        <span role="status" className={status.state === "error" ? styles.problem : styles.saved}>
          {status.state === "saving" ? "Saving…" : status.state === "saved" ? "Saved" : status.state === "error" ? status.message : ""}
        </span>
        {status.state === "error" && (
          <button type="button" className={styles.retry} onClick={() => void saver.flush()}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

function Answer({ field, saved, onChange }: { field: CheckInField; saved?: CheckInAnswer; onChange: (value: QuickAnswer) => void }) {
  if (field.kind === "score") return <ScoreField field={field} initial={saved?.kind === "score" ? saved.score : null} onChange={onChange} />;
  if (field.kind === "faces") return <FacesField field={field} initial={saved?.kind === "faces" ? saved.score : null} onChange={onChange} />;
  if (field.kind === "yes_no") return <YesNoField field={field} initial={saved?.kind === "yes_no" ? saved.yesNo : null} onChange={onChange} />;
  if (field.unit === OUT_OF_TEN) return <TenField field={field} initial={saved?.kind === "number" ? saved.number : null} onChange={onChange} />;
  const ranges = fluidRanges(field);
  if (ranges) return <FluidField field={field} ranges={ranges} saved={saved} onChange={onChange} />;
  return <NumberAnswer field={field} initial={saved?.kind === "number" ? String(saved.number) : ""} onChange={onChange} />;
}

/** Numbers save when you leave the box or press Enter, not on every digit. */
function NumberAnswer({ field, initial, onChange }: { field: CheckInField; initial: string; onChange: (value: QuickAnswer) => void }) {
  const [sent, setSent] = useState(initial);
  const commit = (input: HTMLInputElement) => {
    if (input.value === sent || !input.validity.valid) return;
    setSent(input.value);
    onChange(input.value);
  };
  return (
    <label className={form.number}>
      <span className={form.label}>{field.label}</span>
      <span className={form.numberInput}>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          defaultValue={initial}
          onBlur={(event) => commit(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(event.currentTarget);
          }}
        />
        {field.unit && <span>{field.unit}</span>}
      </span>
    </label>
  );
}
