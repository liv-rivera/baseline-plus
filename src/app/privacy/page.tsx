import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Privacy · Baseline+" };

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="19 December 2026"
      intro={
        <p>
          The short version: your health data is yours. Baseline+ stores it so it can show you your dashboard, and
          for nothing else. It isn&apos;t sold, shared for advertising, or used to train anything. You can download
          or delete it whenever you like.
        </p>
      }
    >
      <h2>Who runs Baseline+</h2>
      <p>
        Baseline+ is a small independent project run by one person, not a company with a sales team. When this policy
        says &quot;I&quot; or &quot;me&quot;, that&apos;s who it means. You can reach me at {mail}.
      </p>

      <h2>What Baseline+ stores</h2>
      <ul>
        <li>Your account: your email address and password. Passwords are stored as a secure hash, never in plain text.</li>
        <li>If you link Google sign-in: the Google account ID and email that Google shares for sign-in.</li>
        <li>Daily totals such as steps, move, rest, breathwork and a readiness score if your data has one.</li>
        <li>Activities that came with your data, such as runs or rides.</li>
        <li>Daily heart rate variability (HRV) and resting heart rate, if you import them from Apple Health.</li>
        <li>Your daily check-ins (symptom scores, notes and tags) and the check-in fields you set up.</li>
        <li>
          Your invite: the email address you were invited with, when it was sent, and a short private note the owner
          may have added. Only the owner sees it.
        </li>
      </ul>
      <p>
        Much of this is health information, and I treat all of it as sensitive. Baseline+ isn&apos;t a healthcare
        provider, so laws like HIPAA usually don&apos;t apply to it. This policy is the promise instead.
      </p>

      <h2>Apple Health imports</h2>
      <p>
        When you import an Apple Health export, the export file stays on your device. Baseline+ reads it in your
        browser and only sends the daily totals to the server. The raw file is never uploaded.
      </p>

      <h2>How your data is used</h2>
      <p>Only to run Baseline+ for you: showing your dashboard, journal and check-in prompts, and sending you account emails.</p>
      <ul>
        <li>No selling or renting your data, to anyone.</li>
        <li>No ads, and no analytics or tracking scripts in the app.</li>
        <li>No sharing with employers, insurers or data brokers.</li>
        <li>No training AI models on your data.</li>
        <li>No logs of your health numbers or notes.</li>
      </ul>
      <p>
        Your records belong to your account only. Every page and download checks who you&apos;re signed in as, and
        nobody else&apos;s data is mixed in with yours. The sample dashboard uses made-up data.
      </p>

      <h2>Emails</h2>
      <p>
        Baseline+ only sends emails you need for your account: your invite, a link to verify your email, and password
        resets. There&apos;s no newsletter or marketing mail.
      </p>

      <h2>Cookies</h2>
      <p>
        Baseline+ uses one kind of cookie, to keep you signed in. There are no advertising or tracking cookies, so
        there&apos;s no cookie banner.
      </p>

      <h2>Services that help run Baseline+</h2>
      <p>A few outside services handle data on Baseline+&apos;s behalf. They only get what they need to do their job:</p>
      <ul>
        <li>Neon hosts the database where your account and records are stored.</li>
        <li>Resend delivers account emails, so it sees your email address and the email itself.</li>
        <li>Google handles sign-in, only if you choose to link a Google account.</li>
        <li>The web host that serves the site handles your connection to it.</li>
      </ul>
      <p>If this list changes, I&apos;ll update this page.</p>

      <h2>Downloading and deleting your data</h2>
      <p>You&apos;re in control of your data from inside the app:</p>
      <ul>
        <li>
          <strong>Download</strong> everything with <strong>Settings &gt; Your data &gt; Download my records</strong>.
        </li>
        <li>
          <strong>Delete one day</strong> from the Journal.
        </li>
        <li>
          <strong>Delete all your data</strong> with <strong>Settings &gt; Delete all data</strong>. Your account stays,
          so you can start fresh.
        </li>
        <li>
          <strong>Delete your account</strong> at the bottom of Settings. This removes your account, sign-in methods,
          records and check-ins.
        </li>
      </ul>
      <p>
        Your invite entry stays on the owner&apos;s invite list after you delete your account, until the owner removes
        it. Email {mail} if you want it gone sooner.
      </p>

      <h2>Backups</h2>
      <p>
        Baseline+ doesn&apos;t make its own copies of your data. The database provider keeps a short restore history,
        currently up to 6 hours, so a mistake can be undone. Anything you delete can stay in that history for up to 6
        hours, then it&apos;s gone for good.
      </p>

      <h2>Keeping it safe</h2>
      <p>
        Connections to Baseline+ and its database are encrypted, and passwords are hashed. No system is perfectly
        secure, though. If something ever goes wrong that affects your data, I&apos;ll tell you by email as soon as I
        know.
      </p>

      <h2>Who Baseline+ is for</h2>
      <p>Baseline+ is for adults. Please don&apos;t use it if you&apos;re under 18.</p>

      <h2>Changes to this policy</h2>
      <p>
        If this policy changes in a way that matters, I&apos;ll email you before it takes effect. The date at the top
        always shows the latest version.
      </p>

      <h2>Questions</h2>
      <p>
        Email {mail} with any question about your data, or to ask what Baseline+ holds about you. You can also read
        the <Link href="/terms">terms</Link>.
      </p>
    </LegalPage>
  );
}
