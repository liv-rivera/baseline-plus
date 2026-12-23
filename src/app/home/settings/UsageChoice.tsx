"use client";
import { useActionState } from "react";
import { changeUsageChoice, type UsageState } from "./usageActions";
import styles from "./settings.module.css";

const initial: UsageState = { ok: true, message: "" };

/** Keep the wording in step with the Privacy Policy and the privacy guide. */
export function UsageChoice({ owner, on }: { owner: string; on: boolean }) {
  const [state, act, pending] = useActionState(changeUsageChoice, initial);
  return (
    <section id="usage-counts" aria-labelledby="usage-counts-title">
      <h2 id="usage-counts-title">Usage counts</h2>
      <p>
        To learn whether Baseline+ is useful, we count the days you open the dashboard, Symptoms page or journal, save a
        check-in, add data, or use the iPhone app. We never count what you enter: no symptoms, scores, notes, conditions
        or health readings. The counts stay in our own database, and no outside analytics company gets them.
      </p>
      <form action={act}>
        <input type="hidden" name="owner" value={owner} />
        <input type="hidden" name="counts" value={on ? "off" : "on"} />
        <p>
          Usage counts are <strong>{on ? "on" : "off"}</strong> for your account.
        </p>
        <button className={styles.secondary} style={{ justifySelf: "start" }} disabled={pending}>
          {pending ? "Saving…" : on ? "Turn off and delete my counts" : "Turn on"}
        </button>
      </form>
      <p role={state.ok ? "status" : "alert"} className={styles.status}>
        {state.message}
      </p>
    </section>
  );
}
