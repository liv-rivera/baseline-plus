"use client";

import Link from "next/link";
import { type FormEvent, startTransition, useActionState } from "react";
import { type AboutYouState, updateAboutYou } from "@/app/welcome/actions";
import { FitnessFields, PersonalFields } from "@/components/aboutYou/AboutYouFields";
import type { AboutYou } from "@/lib/aboutYou";

const initial: AboutYouState = { ok: false, message: "" };

export function AboutYouForm({ owner, answers }: { owner: string; answers: AboutYou }) {
  const [state, save, saving] = useActionState(updateAboutYou, initial);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    // Not <form action>: React would put the old answers back after saving.
    startTransition(() => save(data));
  }

  return (
    <section aria-labelledby="about-you">
      <h2 id="about-you">About you</h2>
      <form onSubmit={submit} style={{ gap: 28 }} aria-label="About you" noValidate>
        <input type="hidden" name="owner" value={owner} />
        <PersonalFields answers={answers} />
        <FitnessFields answers={answers} />
        <button disabled={saving}>{saving ? "Saving…" : "Save"}</button>
      </form>
      {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
      <p>
        To clear an answer, untick it, empty the box or choose Rather not say, then save. Changing your conditions doesn&apos;t change your
        check-in. Add or hide its questions in <Link href="/home/settings/check-in">Daily check-in</Link>.
      </p>
    </section>
  );
}
