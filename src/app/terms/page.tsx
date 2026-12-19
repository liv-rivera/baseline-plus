import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Terms · Baseline+" };

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      updated="19 December 2026"
      intro={
        <p>
          These are the ground rules for using Baseline+ during the beta. They&apos;re written to be read, not
          skimmed past. If anything is unclear, email {mail}.
        </p>
      }
    >
      <h2>The basics</h2>
      <p>
        By creating an account or using Baseline+, you agree to these terms and to the{" "}
        <Link href="/privacy">privacy policy</Link>. Baseline+ is run by one person (&quot;I&quot; or &quot;me&quot;
        below). You need to be at least 18 to use it.
      </p>

      <h2>Not medical advice</h2>
      <p>
        Baseline+ shows patterns in the data you give it. It isn&apos;t a medical device, it doesn&apos;t diagnose or
        treat anything, and nothing in it is medical advice. Readiness scores, prompts and charts can be wrong, and
        they don&apos;t know your full situation. Talk to your doctor or care team before changing your training,
        medication or treatment, and get help right away if you feel unwell. Don&apos;t rely on Baseline+ in an
        emergency.
      </p>

      <h2>It&apos;s a beta</h2>
      <p>
        Baseline+ is free during the beta and still changing. Features may move, break or go away, and there may be
        downtime. I do my best to keep your data safe, but please keep your own copy of anything important with{" "}
        <strong>Settings &gt; Your data &gt; Download my records</strong>.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Use your own email address and keep your password to yourself.</li>
        <li>One account per person. Invites are personal, so please don&apos;t pass yours on.</li>
        <li>Let me know at {mail} if you think someone else has got into your account.</li>
      </ul>

      <h2>Your data stays yours</h2>
      <p>
        You own everything you put into Baseline+. You give me permission to store and process it only so the app can
        work for you, as the privacy policy explains. You can download or delete it at any time.
      </p>

      <h2>Fair use</h2>
      <p>Please don&apos;t:</p>
      <ul>
        <li>try to get into other people&apos;s accounts or data;</li>
        <li>attack, overload, scrape or reverse-engineer the service;</li>
        <li>upload anything that isn&apos;t yours to upload, or use Baseline+ for anything illegal.</li>
      </ul>
      <p>If you find a security problem, please email {mail} instead of testing it further. Thank you.</p>

      <h2>Ending things</h2>
      <p>
        You can delete your account whenever you want, from Settings. I may suspend or close an account that breaks
        these terms. If the beta ends or Baseline+ shuts down, I&apos;ll give you at least 30 days&apos; notice by
        email so you can download your records first.
      </p>

      <h2>Limits</h2>
      <p>
        Baseline+ is provided as it is, without promises that it will always be available, accurate or fit for a
        particular purpose. As far as the law allows, I&apos;m not liable for indirect losses or for decisions made
        based on what the app shows. Nothing in these terms takes away rights you have under the law where you live.
      </p>

      <h2>Changes</h2>
      <p>
        If these terms change in a way that matters, I&apos;ll email you before the change takes effect. If you keep
        using Baseline+ after that, the new terms apply.
      </p>

      <h2>Contact</h2>
      <p>Questions about these terms go to {mail}.</p>
    </LegalPage>
  );
}
