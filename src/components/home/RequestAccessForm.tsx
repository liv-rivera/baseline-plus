"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestAccess, type RequestState } from "@/app/requestAccess";
import form from "../AuthForm.module.css";
import styles from "./RequestAccessForm.module.css";

const initial: RequestState = { ok: false, message: "", email: "", note: "", iphone: false };

/** `waitlist` is true once the beta is full. */
export function RequestAccessForm({ waitlist = false }: { waitlist?: boolean }) {
  const [state, act, pending] = useActionState(requestAccess, initial);
  const label = waitlist ? "Join the waitlist" : "Request beta access";

  return (
    <div className={styles.card}>
      <div role="status">
        {state.ok && (
          <>
            <h3>{state.waitlist ? "You're on the waitlist" : "Your request is in"}</h3>
            <p>
              {state.waitlist ? "The beta is full right now. If a spot opens for you" : "If you're approved"}, an invite will go
              to <strong>{state.email}</strong>. Until then, the{" "}
              <Link className={form.link} href="/demo">sample dashboard</Link> is open to everyone.
            </p>
          </>
        )}
      </div>
      {!state.ok && (
        <form action={act} className={form.form} aria-label={label} aria-busy={pending}>
          <label className={form.field}>
            Your email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              defaultValue={state.email}
            />
          </label>
          <label className={styles.iphone}>
            <input type="checkbox" name="iphone" value="yes" defaultChecked={state.iphone} />
            I have an iPhone and want to test the app
          </label>
          <label className={`${form.field} ${styles.note}`}>
            What do you train for? (optional)
            <textarea name="note" rows={3} maxLength={300} aria-describedby="request-note-hint" defaultValue={state.note} />
            <small id="request-note-hint">A line or two is plenty. No need to share medical details.</small>
          </label>
          <label className={styles.trap} aria-hidden="true">
            Leave this empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          {state.message && (
            <p className={form.error} role="alert">
              {state.message}
            </p>
          )}
          <button className={form.submit} disabled={pending}>
            {pending ? "Sending…" : label}
          </button>
          <p className={styles.privacy}>
            We only use this to run the beta. <Link className={form.link} href="/privacy">Privacy Policy</Link>
          </p>
        </form>
      )}
    </div>
  );
}
