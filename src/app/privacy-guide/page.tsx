/**
 * The data and privacy guide, linked from Settings > Data & privacy.
 * Keep this in step with docs/guide/your-data-and-privacy.md.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/site/LegalDocument";
import { CONTACT_EMAIL } from "@/components/site/siteLinks";

export const metadata: Metadata = { title: "Your data and privacy · Baseline+" };

export default function PrivacyGuide() {
  return (
    <LegalDocument path="/privacy-guide" title="Your data and privacy" updated="December 25, 2026">
      <p>
        This guide explains in plain language what Baseline+ stores, how to download it and how to delete it. The formal
        versions are our <Link href="/privacy">Privacy Policy</Link>, <Link href="/terms">Terms of Use</Link> and{" "}
        <Link href="/security">Trust &amp; security</Link> principles. Questions go to{" "}
        <a href={`mailto:${CONTACT_EMAIL}?subject=Privacy`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>What Baseline+ stores</h2>
      <ul>
        <li>
          Your account: email address, password (stored securely, never in plain text), and a linked Google account if
          you add one.
        </li>
        <li>
          Your answers in <strong>Settings &gt; About you</strong>, if you gave any: birth year, conditions, fitness
          goals, activities and how often you exercise. Conditions are used to suggest check-in questions.
        </li>
        <li>Daily totals: steps, move, rest, breathwork, and a readiness score if your data has one.</li>
        <li>Activities that came with your data, such as runs or rides.</li>
        <li>Daily HRV and resting heart rate, if you import them from Apple Health, Garmin or Oura.</li>
        <li>
          If you connect Oura or Garmin, the access they gave Baseline+, encrypted. Disconnecting deletes it.
        </li>
        <li>
          Symptoms, workouts (with distance and average heart rate) and the number of high heart rate alerts per day, if your Apple Health export has them.
        </li>
        <li>Your check-ins and your check-in setup.</li>
        <li>
          Your event plans from the iPhone app: the event, its day and place, what you wrote for each part (such as
          heat, salt, medication and who can pick you up), and how it went.
        </li>
        <li>
          Your weekly plan from the iPhone app: the workouts, the lighter versions you chose and which are done. What was
          bothering you isn&apos;t saved. If you connect a calendar, Baseline+ keeps the title, day and length of the
          workouts in it. Times, places, notes and guests stay on your phone, and your calendar is never changed.
        </li>
        <li>
          If you turn on <strong>notes for a coach or doctor</strong> in the iPhone app: what you wrote and what you
          chose to add. They&apos;re off until you turn them on. Turning them off keeps what you wrote, so you can use it
          again.
        </li>
        <li>
          The latest patterns Baseline+ worked out from your records, such as how symptoms moved after training.
          They&apos;re worked out again when your records change, and <strong>Delete all data</strong> removes them.
        </li>
        <li>
          If you turn on the daily reminder: its time, your time zone, and the notification address of each device you
          turned it on for. The notification never mentions your health data.
        </li>
        <li>
          Usage counts: the days you opened the dashboard, Symptoms page or journal, saved a check-in, imported data or
          connected a device, or used the iPhone app. Only that you did, never what you entered or saw. They&apos;re
          deleted after 12 months.
        </li>
        <li>
          If you ask for beta access on the homepage: your email address, whether you have an iPhone, anything you wrote in the form, and the date. Only
          we see it, and it&apos;s deleted once we approve or dismiss it.
        </li>
        <li>
          Your invite: the email address you were invited with, when it was sent, and a short private note we may
          have added (like &quot;from run club&quot;). Only we see it. It stays on the invite list after you
          delete your account, until we remove it.
        </li>
        <li>
          Feedback you send from the app isn&apos;t saved with your account. It&apos;s emailed to us with your email
          address, the page you came from and your browser, so we can look into it and reply.
        </li>
        <li>
          If you ask for product updates: your email address, on an update list kept with Resend, which sends our
          emails. You can unsubscribe with the link in any update. Your address then stays on the list, marked as
          unsubscribed, until you ask us to remove it. Deleting your account doesn&apos;t take you off this list.
        </li>
      </ul>
      <p>
        When you import from Apple Health, Garmin, Strava or Oura, the export file itself stays on your device.
        Baseline+ reads it in your browser and only sends the daily summaries listed above.
      </p>
      <p>
        The iPhone app keeps a copy of your check-in questions and up to 14 recent check-ins on your phone, along with
        any answers it hasn&apos;t been able to send yet, so you can check in without a connection. The copy is removed
        when you log out. Unsent answers stay on the phone until you log in there again. It also
        keeps a copy of your event plans, so you can read them without a signal, and removes it when you log out.
      </p>
      <p>
        Your records belong to your account only. Every page and download checks who you&apos;re signed in as, and nobody
        else&apos;s data is mixed in with yours. The sample dashboard uses made-up data and is separate from every
        account.
      </p>
      <p>
        The page for a coach or doctor is made on your phone, and only goes to someone if you share it yourself. We never
        send it to anyone, and it doesn&apos;t pass through our servers. Once you&apos;ve shared it, we can&apos;t take it
        back.
      </p>
      <p>
        Baseline+ doesn&apos;t sell or share your data. There are no ads or outside analytics trackers in the app, and it
        doesn&apos;t keep logs of your health numbers or notes.
      </p>
      <p>
        The usage counts tell us whether people keep using Baseline+ and which parts help. They stay in our own database,
        and we look at them as totals for everyone. You can turn them off in{" "}
        <strong>Settings &gt; Data &amp; privacy</strong>, which also deletes the ones we have for you. We also count how
        often pages fail and with what type of error, without recording whose page it was.
      </p>

      <h2>Downloading your records</h2>
      <p>
        Go to <strong>Settings &gt; Data &amp; privacy</strong> and choose <strong>Download my records</strong>.
        You&apos;ll get a JSON file with every saved day, activity, event plan and check-in (each answer, plus the fields you set up,
        what their scores and faces mean, and each field&apos;s unit), plus your About you answers, your notes for a coach or doctor and the patterns
        Baseline+ worked out from your records and your usage counts, including days older than the dashboard shows. The Journal page has the same download at the bottom.
      </p>
      <p>The file contains your health data, so keep it somewhere private.</p>

      <h2>Deleting data</h2>
      <p>There are three levels, from smallest to biggest.</p>
      <p>
        <strong>One day.</strong> In the <strong>Journal</strong>, pick the day. You can remove its totals, or clear its
        check-in, and each asks you to confirm.
      </p>
      <p>
        <strong>All of your data.</strong> <strong>Settings &gt; Data &amp; privacy &gt; Delete all data</strong>{" "}
        removes every saved day, activity, Apple Health and spreadsheet import, check-in, planned workout and event plan, and clears your About you
        answers, notes for a coach or doctor and usage counts. It also disconnects Oura, Garmin, and Apple Health and calendar sync in the iPhone app, so the next sync doesn&apos;t
        bring the days back. Your account,
        profile photo, sign-in and check-in setup stay, so you can start fresh right away. It&apos;s useful after a test
        import that didn&apos;t go the way you wanted. You&apos;ll be asked to type DELETE first, and it can&apos;t be
        undone, so download your records first if you want a copy.
      </p>
      <p>
        <strong>Your whole account.</strong> At the bottom of <strong>Settings &gt; Account</strong>,{" "}
        <strong>Delete my account</strong> removes your account, profile photo, sign-in methods, records and check-ins,
        and signs you out everywhere. You&apos;ll need your current password and to type DELETE.
        In the iPhone app it&apos;s <strong>More &gt; Account &gt; Delete account</strong>.
      </p>
      <p>
        A few things deletion can&apos;t reach. Files you&apos;ve already downloaded or shared are yours to delete. And if Google
        sign-in was linked, you can also remove Baseline+&apos;s access from your Google account settings.
      </p>

      <h2>Backups</h2>
      <p>
        Baseline+ makes an encrypted backup of its database once a day, so your records can be recovered if something
        goes wrong. Backups are stored privately with GitHub, and each one is deleted after 14 days. The company that
        hosts the database (Neon) also keeps a restore history of up to 6 hours. Anything you delete disappears from the
        app right away, and can stay in backups for up to 14 days, then it&apos;s gone for good.
      </p>

      <h2>Keeping your account safe</h2>
      <ul>
        <li>Use a password you don&apos;t use anywhere else, at least 12 characters long.</li>
        <li>
          Sign out on shared computers with <strong>Sign out</strong> at the bottom of the sidebar.
        </li>
        <li>
          If you think someone else knows your password, change it in <strong>Settings &gt; Account</strong> and leave{" "}
          <strong>Sign out my other devices</strong> ticked, or reset it from the log-in page. Either way every other
          device is signed out. <strong>Sign out other devices</strong> on the same page does that without changing the
          password.
        </li>
      </ul>
    </LegalDocument>
  );
}
