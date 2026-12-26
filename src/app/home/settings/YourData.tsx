/**
 * Settings > Data & privacy (T081): what Baseline+ keeps, what the download holds, what each kind of
 * deletion removes, and how long backups can hold deleted data.
 * Keep this in step with docs/guide/your-data-and-privacy.md and src/app/privacy-guide/page.tsx.
 */
import Link from "next/link";
import styles from "./YourData.module.css";

export const BACKUPS_KEPT = "14 days";

export function YourData() {
  return (
    <section aria-labelledby="your-data">
      <h2 id="your-data">Your data</h2>
      <p>
        Baseline+ keeps your account details, your daily totals and activities,
        the heart rate and HRV readings you import, and your check-ins with the
        fields you set up. Only you can see them.
      </p>
      <details>
        <summary>
          What&apos;s stored, what the download holds and how deleting works
        </summary>
        <div className={styles.body}>
          <h3>What&apos;s stored</h3>
          <ul>
            <li>
              Your email address, your password (stored securely, never in plain
              text) and a linked Google account if you add one.
            </li>
            <li>
              Your answers in About you, if you gave any: birth year,
              conditions, fitness goals, activities and how often you exercise.
            </li>
            <li>
              Daily totals: steps, move, rest, breathwork and a readiness score
              if your data has one, plus the activities that came with them.
            </li>
            <li>Daily HRV and resting heart rate from Apple Health, Garmin or Oura.</li>
            <li>
              High heart rate alerts, workouts and logged symptoms from Apple
              Health.
            </li>
            <li>
              If you connect Oura or Garmin, the access they gave Baseline+,
              encrypted. Disconnecting deletes it.
            </li>
            <li>
              Your check-ins, and your check-in setup: the fields, what each
              score means and the units you chose.
            </li>
            <li>Your event plans from the iPhone app, including any medication or salt you wrote in them.</li>
            <li>Your notes for a coach or doctor, if you turned them on in the iPhone app.</li>
            <li>Which parts of Baseline+ you used on which days, unless you turn off usage counts below.</li>
          </ul>
          <p>
            An Apple Health export file stays on your device. Baseline+ reads it
            in your browser and only sends the daily summaries listed above.
          </p>
          <h3>The download</h3>
          <p>
            Download my records gives you one JSON file with every saved day,
            activity, reading, check-in and event plan, including days older than the
            dashboard shows, your About you answers, your notes for a coach or doctor and your usage counts. It also lists your check-in fields, what their
            scores mean and their units, so the file makes sense on its own. It
            holds your health data, so keep it somewhere private.
          </p>
          <h3>Deleting</h3>
          <ul>
            <li>
              <strong>One day:</strong> in the Journal, remove a day&apos;s
              totals or clear its check-in.
            </li>
            <li>
              <strong>Delete all data:</strong> removes every saved day,
              activity, import, reading, check-in and event plan, clears your About you
              answers, notes for a coach or doctor and usage counts, and disconnects your devices so they don&apos;t bring days back. Your account, sign-in
              and check-in setup stay.
            </li>
            <li>
              <strong>Delete my account:</strong> removes your account, sign-in
              methods, records and check-ins, and signs you out everywhere.
            </li>
          </ul>
          <h3>Backups</h3>
          <p>
            Baseline+ makes an encrypted backup once a day, in case something
            goes wrong, and deletes each one after {BACKUPS_KEPT}. Anything you
            delete leaves the app right away and can stay in backups for up to{" "}
            {BACKUPS_KEPT}, then it&apos;s gone for good. Files you&apos;ve
            already downloaded are yours to delete.
          </p>
          <p>
            <Link href="/privacy-guide">Read the full data and privacy guide</Link>
          </p>
        </div>
      </details>
      <a
        className="button-secondary"
        style={{ justifySelf: "start" }}
        href="/api/export"
        download
      >
        Download my records
      </a>
    </section>
  );
}
