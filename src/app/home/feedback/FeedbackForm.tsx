"use client";

import Link from "next/link";
import { useActionState } from "react";
import { sendFeedback, type FeedbackState } from "./actions";
import form from "@/components/AuthForm.module.css";
import styles from "./feedback.module.css";

const initial: FeedbackState = { ok: false, error: "", message: "" };

export function FeedbackForm({ from }: { from: string }) {
  const [state, act, pending] = useActionState(sendFeedback, initial);

  return (
    <section className={styles.card}>
      <div role="status">
        {state.ok && (
          <>
            <h2>Thanks, your feedback is sent</h2>
            <p>
              <Link className={form.link} href={from || "/home"}>Go back to where you were</Link>
            </p>
          </>
        )}
      </div>
      {!state.ok && (
        <form action={act} className={form.form} aria-label="Send feedback" aria-busy={pending}>
          <input type="hidden" name="from" value={from} />
          <label className={form.field}>
            Your feedback
            <textarea
              name="message"
              rows={7}
              maxLength={4000}
              required
              aria-describedby="feedback-hint"
              defaultValue={state.message}
            />
            <small id="feedback-hint">
              For a problem, say what you were doing and what happened. Leave out health details you&apos;d rather keep private.
            </small>
          </label>
          {state.error && (
            <p className={form.error} role="alert">
              {state.error}
            </p>
          )}
          <button className={form.submit} disabled={pending}>
            {pending ? "Sending…" : "Send feedback"}
          </button>
          <p className={styles.note}>We also get your email address, the page you came from and your browser.</p>
        </form>
      )}
    </section>
  );
}
