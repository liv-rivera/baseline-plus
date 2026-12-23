import type { Metadata } from "next";
import Link from "next/link";
import { Cards, Faq, Hero, PublicPage, Section } from "@/components/site/PublicPage";
import { CONTACT_EMAIL } from "@/components/site/siteLinks";

export const metadata: Metadata = { title: "Trust & security · Baseline+" };

export default function Security() {
  return (
    <PublicPage>
      <Hero kicker="Trust & security" title="Your health data is yours.">
        <p>
          Baseline+ holds some of the most personal information there is. These are the principles we build around. The
          full details are in our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </Hero>

      <Section title="Our principles">
        <Cards
          numbered
          items={[
            { title: "You control your data", body: "Download all of it, delete a day, delete everything, or close your account, any time, from Settings." },
            { title: "We never sell it", body: "No selling, renting or sharing with advertisers, data brokers, employers or insurers." },
            { title: "No ads, no outside trackers", body: "There’s no advertising and no outside analytics, and the only cookies keep you signed in. We count which parts of the app get used, never what you enter, and you can turn that off." },
            { title: "We collect only what we need", body: "Apple Health exports are read on your device, and only daily totals are saved." },
            { title: "Not used to train AI", body: "Your records and notes are never used to train AI models." },
          ]}
        />
      </Section>

      <Section title="How we protect your data" muted>
        <Cards
          items={[
            { title: "Encryption", body: "Connections to the app and to our database are encrypted in transit." },
            { title: "Secure sign-in", body: "Passwords are stored only as secure hashes. Email verification is required, and resetting a password signs out other devices." },
            { title: "Account isolation", body: "Every page and download checks who you’re signed in as, so nobody else’s data is ever mixed with yours." },
            { title: "Minimal logging", body: "Your health numbers and notes are not written to application logs." },
            { title: "Encrypted backups", body: "We back up the database daily, encrypt each copy and delete it after 14 days. Data you delete is gone from backups by then too." },
            { title: "Trusted providers", body: "Data is hosted with Neon, encrypted backups are stored with GitHub, and account emails are sent through Resend." },
          ]}
        />
      </Section>

      <Section title="Questions">
        <Faq
          items={[
            { q: "Is Baseline+ covered by HIPAA?", a: <p>Generally no, because Baseline+ isn&apos;t a healthcare provider or health plan. We apply the commitments in our Privacy Policy to all your health information instead.</p> },
            { q: "Can anyone at Baseline+ see my data?", a: <p>Access to the database is limited to running and supporting the service. We don&apos;t look at your records unless you ask us to help with something.</p> },
            { q: "What happens to my data if Baseline+ shuts down?", a: <p>We&apos;ll email you at least 30 days before, so you can download your records first.</p> },
            { q: "Who do I contact about privacy?", a: <p>Email <a href={`mailto:${CONTACT_EMAIL}?subject=Privacy`}>{CONTACT_EMAIL}</a>.</p> },
          ]}
        />
      </Section>

      <Section title="Report a vulnerability" muted>
        <div id="report">
          <p>
            If you believe you&apos;ve found a security issue, please email{" "}
            <a href={`mailto:${CONTACT_EMAIL}?subject=Security%20report`}>{CONTACT_EMAIL}</a> with the details and how to
            reproduce it. Please don&apos;t access other people&apos;s data or test further while we look into it. We&apos;ll
            acknowledge your report and keep you updated.
          </p>
        </div>
      </Section>
    </PublicPage>
  );
}
