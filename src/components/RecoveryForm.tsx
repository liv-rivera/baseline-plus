"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { VERIFY_CALLBACK } from "./AuthForm";
import { PasswordInput } from "./PasswordInput";
import styles from "./AuthForm.module.css";

export function RecoveryForm({
  token,
  invalidLink = false,
  verify = false,
  email: initialEmail = "",
  fromApp = false,
}: {
  token?: string;
  invalidLink?: boolean;
  verify?: boolean;
  email?: string;
  /** The link was asked for in the iPhone app, so send people back there. */
  fromApp?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const title = verify ? "Resend verification email" : token ? "Choose a new password" : "Reset your password";
  const intro = verify
    ? "Enter the address you created your account with and we'll send a new verification link. You can ask for one once a minute."
    : token
      ? "Pick a new password with at least 12 characters. Saving it signs you out on your other devices."
      : "Enter your account's email address and we'll send you a link to choose a new password. The link works once, for 30 minutes.";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const email = String(form.get("email") ?? "").trim().toLowerCase();
      const result = token
        ? await authClient.resetPassword({ token, newPassword: String(form.get("password")) })
        : verify
          ? await authClient.sendVerificationEmail({ email, callbackURL: VERIFY_CALLBACK })
          : await authClient.requestPasswordReset({ email, redirectTo: fromApp ? "/recover?from=app" : "/recover" });
      if (result.error) {
        throw new Error(result.error.status === 429 ? "rate" : "failed");
      }
      setSentTo(email);
      setDone(true);
    } catch (caught) {
      const rateLimited = caught instanceof Error && caught.message === "rate";
      setError(
        token
          ? "We couldn't save your password. The link may have expired, so request a fresh link."
          : rateLimited
            ? "You can ask for one email a minute. Wait a moment and try again."
            : "We couldn't send that just now. Wait a minute and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  const doneMessage = token
    ? fromApp
      ? "Password updated. Go back to the Baseline+ app and log in with your new password."
      : "Password updated. Log in with your new password."
    : verify
      ? `If ${sentTo} needs verifying, a new link is on its way. Check your spam folder if it doesn't arrive in a few minutes.`
      : `If an account uses ${sentTo}, a reset link is on its way. It works once, for 30 minutes.`;

  return (
    <section className={`${styles.panel} ${styles.centered}`} aria-labelledby="recover-title">
      <div className={styles.heading}>
        <p className={styles.eyebrow}>{verify ? "VERIFY YOUR EMAIL" : "ACCOUNT RECOVERY"}</p>
        <h1 id="recover-title">{title}</h1>
        {!done && <p className={styles.inviteNote}>{intro}</p>}
      </div>
      {invalidLink && !done && (
        <p className={styles.error} role="alert">
          This link is invalid or expired. Request a fresh one below.
        </p>
      )}
      {done ? (
        <p className={styles.notice} role="status">
          {doneMessage}
        </p>
      ) : (
        <form method="post" className={styles.form} aria-busy={pending} onSubmit={submit}>
          {token ? (
            <PasswordInput
              label="New password"
              name="password"
              autoComplete="new-password"
              minLength={12}
              hint="Use at least 12 characters."
            />
          ) : (
            <label className={styles.field}>
              <span>Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="email"
                maxLength={254}
                defaultValue={initialEmail}
                required
              />
            </label>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}{" "}
              {token && (
                <Link className={styles.link} href={fromApp ? "/recover?from=app" : "/recover"}>
                  Request a reset link
                </Link>
              )}
            </p>
          )}
          <button className={styles.submit} type="submit" disabled={pending}>
            {pending ? "Sending…" : token ? "Save password" : verify ? "Send verification link" : "Send reset link"}
          </button>
        </form>
      )}
      <div className={styles.links}>
        <Link className={styles.link} href="/log-in">
          {fromApp ? "Log in on the website instead" : "Back to log in"}
        </Link>
      </div>
    </section>
  );
}
