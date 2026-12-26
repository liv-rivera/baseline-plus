"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef, useState } from "react";
import { FitnessFields, PersonalFields } from "@/components/aboutYou/AboutYouFields";
import { type AboutYou, birthYearError, EVERYDAY_SET } from "@/lib/aboutYou";
import { CHECK_IN_PRESETS } from "@/lib/checkInPresets";
import type { CheckInTime } from "@/lib/checkInValues";
import { type AboutYouState, finishWelcome, skipWelcome } from "./actions";
import styles from "./welcome.module.css";

const initial: AboutYouState = { ok: false, message: "" };

/** Connecting devices is one more step, on a page of its own (connect/page.tsx), since Oura leaves the site. */
const STEPS = [
  { title: "About you", intro: "A few questions to set Baseline+ up for you. Answer as many or as few as you like." },
  { title: "Your fitness", intro: "What you do now, and what you're working towards." },
  { title: "Your daily check-in", intro: "A quick record of how each day felt. Everyone starts with energy, soreness and notes." },
];

export function WelcomeForm({ owner, answers, time }: { owner: string; answers: AboutYou; time: CheckInTime }) {
  const [step, setStep] = useState(0);
  const [conditions, setConditions] = useState(answers.conditions);
  const [problem, setProblem] = useState("");
  const [saved, save, saving] = useActionState(finishWelcome, initial);
  const [skipped, skip, skipping] = useActionState(skipWelcome, initial);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  const busy = saving || skipping;
  const last = step === STEPS.length - 1;
  const message = problem || saved.message || skipped.message;

  // Move screen readers and keyboards to the top of a new step, but not on first load.
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    if (step === 0) {
      const wrongYear = birthYearError(String(data.get("birthYear") ?? ""));
      setProblem(wrongYear ?? "");
      if (wrongYear) return;
      setConditions(data.getAll("conditions").map(String));
    }
    if (!last) return setStep(step + 1);
    // Not <form action>: React would clear the answers if saving failed.
    startTransition(() => save(data));
  }

  // Sets for the chosen conditions come ticked; the everyday set is there for anyone.
  const suggested = CHECK_IN_PRESETS.filter(({ id }) => conditions.includes(id) || id === EVERYDAY_SET);

  return (
    <form ref={form} className={styles.form} onSubmit={submit} aria-label="Set up Baseline+" aria-busy={busy} noValidate>
      <input type="hidden" name="owner" value={owner} />
      <header className={styles.header}>
        <p className="eyebrow">
          Step {step + 1} of {STEPS.length + 1}
        </p>
        <h1 ref={heading} tabIndex={-1}>{STEPS[step].title}</h1>
        <p className={styles.intro}>{STEPS[step].intro}</p>
      </header>

      {/* Every step stays in the page, so going back keeps the answers. */}
      <div hidden={step !== 0}>
        <PersonalFields answers={answers} />
      </div>
      <div hidden={step !== 1}>
        <FitnessFields answers={answers} />
      </div>
      <div hidden={step !== 2} className={styles.checkIn}>
        <fieldset>
          <legend>When would you like to check in?</legend>
          {(["evening", "morning"] as const).map((option) => (
            <label key={option} className={styles.option}>
              <input type="radio" name="checkInTime" value={option} defaultChecked={time === option} />
              {option === "evening" ? "Evening, about the day I just had" : "Morning, about last night and today"}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Add questions to your check-in</legend>
          <p className={styles.note}>
            Things people often track. You can rename, hide or add questions any time in Settings.
          </p>
          {suggested.map((preset) => (
            <label key={preset.id} className={styles.option}>
              <input type="checkbox" name="starterSets" value={preset.id} defaultChecked={preset.id !== EVERYDAY_SET} />
              <span>
                <strong>{preset.name}</strong>
                <small>{preset.fields.map((field) => field.label).join(", ")}</small>
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      {message && (
        <p role="alert" className={styles.problem}>
          {message}
        </p>
      )}

      <div className={styles.actions}>
        {step === 0 ? (
          <button
            type="button"
            className="button-secondary"
            disabled={busy}
            onClick={() => startTransition(() => skip(new FormData(form.current!)))}
          >
            {skipping ? "Skipping…" : "Skip for now"}
          </button>
        ) : (
          <button type="button" className="button-secondary" disabled={busy} onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button type="submit" className="button" disabled={busy}>
          {saving ? "Saving…" : "Continue"}
        </button>
      </div>
      <p className={styles.privacy}>
        Your answers are saved to your account when you finish. They&apos;re never sold or used for ads, and you can
        change or clear them in Settings &gt; About you. We count which parts of Baseline+ get used, never what you enter, and
        you can turn that off in Settings &gt; Data &amp; privacy. Read our{" "}
        <a className="text-link" href="/privacy" target="_blank" rel="noreferrer">
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
