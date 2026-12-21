"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { ProfilePhoto } from "./ProfilePhoto";
import styles from "./settings.module.css";

export const NAME_MAX = 60;

/** Settings > Account > Profile: the photo and display name are editable, the email is shown with its status. */
export function ProfileForm({
  name,
  image = null,
  email,
  verified,
  memberSince,
}: {
  name: string;
  image?: string | null;
  email: string;
  verified: boolean;
  memberSince: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const trimmed = value.trim();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmed) {
      setMessage("Add a name first.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.updateUser({ name: trimmed });
      if (result.error) throw new Error();
      setValue(trimmed);
      setMessage("Name saved.");
      router.refresh();
    } catch {
      setMessage("Could not save your name. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="profile-heading">
      <h2 id="profile-heading">Profile</h2>
      <ProfilePhoto image={image} name={name} />
      <form onSubmit={save} className={styles.nameForm}>
        <label>
          Name
          <input
            name="name"
            autoComplete="name"
            maxLength={NAME_MAX}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            required
          />
        </label>
        <button disabled={busy || trimmed === name}>{busy ? "Saving…" : "Save"}</button>
      </form>
      <dl className={styles.facts}>
        <div>
          <dt>Email</dt>
          <dd>
            {email}{" "}
            <span className={verified ? styles.badge : styles.badgeWarn}>
              {verified ? "Verified" : "Not verified"}
            </span>
          </dd>
        </div>
        <div>
          <dt>Member since</dt>
          <dd>{memberSince}</dd>
        </div>
      </dl>
      <p className={styles.hint}>
        Need to change your email address? Write to{" "}
        <a href="mailto:hello@baselineplus.app">hello@baselineplus.app</a> from
        your current address and we&apos;ll move your account over.
      </p>
      <p role="status" className={styles.status}>{message}</p>
    </section>
  );
}
