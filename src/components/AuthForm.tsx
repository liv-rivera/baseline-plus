"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { REQUEST_ACCESS } from "./site/siteLinks";
import { PasswordInput } from "./PasswordInput";
import styles from "./AuthForm.module.css";

type AuthMode = "sign-in" | "sign-up";

/** Where the verification link lands. The homepage sends signed-in people on to /home and bad links to /log-in, which explains them. */
export const VERIFY_CALLBACK = "/";

const recoverHref = (action: "verify" | "reset", email: string) => {
  const params = new URLSearchParams();
  if (action === "verify") params.set("action", "verify");
  if (email.trim()) params.set("email", email.trim().toLowerCase());
  const query = params.toString();
  return query ? `/recover?${query}` : "/recover";
};

export function AuthForm({
  googleEnabled = false,
  invitedEmail = "",
  initialError = "",
}: { googleEnabled?: boolean; invitedEmail?: string; initialError?: string } = {}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(invitedEmail ? "sign-up" : "sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const firstField = useRef<HTMLInputElement>(null);
  const emailId = useId();

  const changeMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError("");
    setNeedsVerification(false);
    setSentTo("");
    setPassword("");
    // Let the new field render, then put the cursor in the first one.
    requestAnimationFrame(() => firstField.current?.focus());
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    setNeedsVerification(false);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: normalizedEmail,
          password,
          callbackURL: VERIFY_CALLBACK,
        });
        if (result.error) {
          throw new Error(
            "We couldn't create the account. Baseline+ is invite-only for now, so use the address your invite was sent to.",
          );
        }
        setPassword("");
        setSentTo(normalizedEmail);
        return;
      }

      const result = await authClient.signIn.email({ email: normalizedEmail, password });
      if (result.error) {
        const message = `${result.error.code ?? ""} ${result.error.message ?? ""}`.toLowerCase();
        if (message.includes("verif")) {
          setNeedsVerification(true);
          throw new Error("Verify your email before logging in. Open the link we sent you, or get a new one.");
        }
        if (result.error.status === 429) {
          throw new Error("Too many attempts. Wait a minute and try again.");
        }
        throw new Error("That email and password don't match. Check them and try again.");
      }
      router.replace("/home");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const signInWithGoogle = async () => {
    setPending(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/home",
        errorCallbackURL: "/log-in?google=failed",
      });
      if (result.error) setError("Google sign-in couldn't finish. Log in with your password, then check Settings.");
    } catch {
      setError("Google sign-in isn't available right now. Log in with your password.");
    } finally {
      setPending(false);
    }
  };

  const signingIn = mode === "sign-in";

  if (sentTo) {
    return (
      <section className={styles.panel} aria-labelledby="auth-title">
        <div className={styles.heading}>
          <p className={styles.eyebrow}>ALMOST THERE</p>
          <h2 id="auth-title">Check your email</h2>
        </div>
        <p className={styles.notice} role="status">
          We sent a verification link to <strong>{sentTo}</strong>. Open it on this device to finish creating your
          account. It signs you in, then asks a few optional questions to set things up.
        </p>
        <p className={styles.body}>
          Nothing after a few minutes? Check your spam folder, and make sure this is the address your invite went to.
        </p>
        <div className={styles.links}>
          <Link className={styles.link} href={recoverHref("verify", sentTo)}>
            Resend verification email
          </Link>
          <button className={styles.linkButton} type="button" onClick={() => changeMode("sign-in")}>
            Back to log in
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="auth-title">
      <div className={styles.modeSwitch} role="group" aria-label="Log in or create an account">
        <button
          className={signingIn ? styles.selectedMode : styles.mode}
          type="button"
          aria-pressed={signingIn}
          disabled={pending}
          onClick={() => changeMode("sign-in")}
        >
          Log in
        </button>
        <button
          className={!signingIn ? styles.selectedMode : styles.mode}
          type="button"
          aria-pressed={!signingIn}
          disabled={pending}
          onClick={() => changeMode("sign-up")}
        >
          Create account
        </button>
      </div>

      <div className={styles.heading}>
        <p className={styles.eyebrow}>{signingIn ? "WELCOME BACK" : "GET STARTED"}</p>
        <h2 id="auth-title">{signingIn ? "Log in to Baseline+" : "Create your account"}</h2>
        {!signingIn && (
          <p className={styles.inviteNote}>
            {invitedEmail
              ? "You've been invited to the beta. Create your account with the address your invite went to."
              : (
                <>
                  Baseline+ is invite-only for now. Use the email address you were invited with. No invite yet?{" "}
                  <Link className={styles.link} href={REQUEST_ACCESS}>Request beta access</Link>.
                </>
              )}
          </p>
        )}
      </div>

      <form
        method="post"
        className={styles.form}
        aria-label={signingIn ? "Log in form" : "Create account form"}
        aria-busy={pending}
        onSubmit={submit}
      >
        {!signingIn && (
          <label className={styles.field}>
            <span>Name</span>
            <input
              ref={firstField}
              autoComplete="name"
              autoCapitalize="words"
              name="name"
              maxLength={120}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        <div className={styles.field}>
          <label htmlFor={emailId}>Email</label>
          <input
            id={emailId}
            ref={signingIn ? firstField : undefined}
            autoComplete={signingIn ? "username" : "email"}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            name="email"
            type="email"
            maxLength={254}
            required
            aria-describedby={invitedEmail && !signingIn ? `${emailId}-hint` : undefined}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {invitedEmail && !signingIn && (
            <small id={`${emailId}-hint`}>Keep the address your invite went to.</small>
          )}
        </div>
        <PasswordInput
          label="Password"
          name="password"
          autoComplete={signingIn ? "current-password" : "new-password"}
          minLength={signingIn ? undefined : 12}
          hint={signingIn ? undefined : "Use at least 12 characters."}
          aside={
            signingIn ? (
              <Link className={styles.link} href={recoverHref("reset", email)}>
                Forgot password?
              </Link>
            ) : undefined
          }
          value={password}
          onChange={setPassword}
        />

        {error && (
          <p className={styles.error} role="alert">
            {error}
            {needsVerification && (
              <>
                {" "}
                <Link className={styles.link} href={recoverHref("verify", email)}>
                  Send a new verification link
                </Link>
              </>
            )}
          </p>
        )}

        <button className={styles.submit} type="submit" disabled={pending}>
          {pending
            ? signingIn
              ? "Logging in…"
              : "Creating account…"
            : signingIn
              ? "Log in"
              : "Create account"}
        </button>
      </form>

      {googleEnabled && signingIn && (
        <>
          <p className={styles.divider}>
            <span>or</span>
          </p>
          <button className={styles.secondary} type="button" disabled={pending} onClick={signInWithGoogle}>
            Continue with Google
          </button>
        </>
      )}

      <p className={styles.switchPrompt}>
        {signingIn ? "New to Baseline+?" : "Already have an account?"}{" "}
        <button type="button" disabled={pending} onClick={() => changeMode(signingIn ? "sign-up" : "sign-in")}>
          {signingIn ? "Create an account" : "Log in"}
        </button>
      </p>
      <p className={styles.helpLinks}>
        <Link className={styles.link} href={recoverHref("verify", email)}>
          Resend verification email
        </Link>
      </p>
    </section>
  );
}
