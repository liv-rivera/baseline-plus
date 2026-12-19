"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import styles from "./settings.module.css";

export const MIN_PASSWORD = 12;

/** Settings > Account > Sign-in & security: change password. */
export function PasswordSettings() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const newPassword = String(form.get("newPassword"));
    if (newPassword.length < MIN_PASSWORD) {
      setMessage(`Use at least ${MIN_PASSWORD} characters for the new password.`);
      return;
    }
    if (newPassword !== String(form.get("confirmPassword"))) {
      setMessage("The two new passwords don't match.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.changePassword({
        currentPassword: String(form.get("currentPassword")),
        newPassword,
        revokeOtherSessions: form.get("signOutOthers") === "on",
      });
      if (result.error) throw new Error();
      element.reset();
      setMessage("Password changed.");
      router.refresh();
    } catch {
      setMessage("Could not change your password. Check your current password and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.row}>
        <div>
          <h3>Password</h3>
          <p>Used with your email to sign in.</p>
        </div>
      </div>
      <details className={styles.inline}>
        <summary>Change password</summary>
        <form onSubmit={change}>
          <label>
            Current password
            <input type="password" name="currentPassword" autoComplete="current-password" maxLength={128} required />
          </label>
          <label>
            New password
            <input type="password" name="newPassword" autoComplete="new-password" minLength={MIN_PASSWORD} maxLength={128} required />
          </label>
          <label>
            Confirm new password
            <input type="password" name="confirmPassword" autoComplete="new-password" minLength={MIN_PASSWORD} maxLength={128} required />
          </label>
          <label className={styles.check}>
            <input type="checkbox" name="signOutOthers" defaultChecked /> Sign out my other devices
          </label>
          <button disabled={busy}>Change password</button>
          <p role="status" className={styles.status}>{message}</p>
        </form>
      </details>
    </>
  );
}

/** Settings > Account > Sign-in & security: end every session but this one. */
export function OtherDevices() {
  const [busy, setBusy] = useState(false);
  const [devicesMessage, setDevicesMessage] = useState("");

  async function signOutOthers() {
    setBusy(true);
    setDevicesMessage("");
    try {
      const result = await authClient.revokeOtherSessions();
      if (result.error) throw new Error();
      setDevicesMessage("Signed out everywhere else. This device stays signed in.");
    } catch {
      setDevicesMessage("Could not sign out other devices. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.row}>
        <div>
          <h3>Other devices</h3>
          <p>Lost a phone or signed in on a shared computer? End every other session.</p>
        </div>
        <button type="button" className={styles.secondary} disabled={busy} onClick={signOutOthers}>
          Sign out other devices
        </button>
      </div>
      {devicesMessage && <p role="status" className={styles.status}>{devicesMessage}</p>}
    </>
  );
}
