import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles, CallToAction, Faq, Hero, PublicPage, Section } from "@/components/site/PublicPage";
import { CONTACT_EMAIL, REQUEST_ACCESS } from "@/components/site/siteLinks";

export const metadata: Metadata = { title: "Help & FAQ · Baseline+" };

export default function Help() {
  return (
    <PublicPage>
      <Hero kicker="Help & FAQ" title="How can we help?">
        <p>Answers to common questions. Can&apos;t find yours? <Link href="/contact">Contact us</Link>.</p>
      </Hero>

      <Section title="Getting started">
        <Faq
          items={[
            {
              q: "How do I get an account?",
              a: <p>Baseline+ is in beta, and new accounts are by invitation. <Link href={REQUEST_ACCESS}>Request beta access</Link> on the homepage. If you&apos;re approved, you&apos;ll get an email with a link to create your account. When the beta is full, the same form adds you to the waitlist.</p>,
            },
            {
              q: "I didn’t get my verification email.",
              a: (
                <p>
                  Check your spam folder, then use <strong>Resend verification email</strong> on the{" "}
                  <Link href="/log-in">log-in page</Link>. Verification links expire after an hour.
                </p>
              ),
            },
            {
              q: "I forgot my password.",
              a: (
                <p>
                  Choose <strong>Forgot password?</strong> on the <Link href="/log-in">log-in page</Link>. Reset links expire
                  after 30 minutes, and resetting signs you out on other devices.
                </p>
              ),
            },
            {
              q: "Can I try it without an account?",
              a: (
                <p>
                  Yes. The <Link href="/demo">sample dashboard</Link> uses made-up data, so you can look around freely.
                </p>
              ),
            },
          ]}
        />
      </Section>

      <Section title="Importing data" muted>
        <Faq
          items={[
            {
              q: "How do I import from Apple Health?",
              a: (
                <p>
                  On your iPhone, open the Health app, tap your profile picture, then <strong>Export All Health Data</strong>.
                  In Baseline+, go to <strong>Import</strong> and drop in the export folder or zip file.
                </p>
              ),
            },
            {
              q: "Is my Apple Health export uploaded?",
              a: <p>No. The file is read in your browser, and only daily totals are sent to Baseline+.</p>,
            },
            {
              q: "Which sources are supported?",
              a: <p>Exports from Apple Health, Garmin, Strava and Oura, and spreadsheets (CSV). Oura can also connect directly, so new days arrive by themselves.</p>,
            },
          ]}
        />
      </Section>

      <Section title="Check-ins and the dashboard">
        <Faq
          items={[
            {
              q: "Can I change what the daily check-in asks?",
              a: <p>Yes. Go to <strong>Settings &gt; Daily check-in</strong> to manage your fields, or start from a pre-built set of symptoms to track. There are sets for fibromyalgia, POTS, type 1 and type 2 diabetes, and other conditions.</p>,
            },
            {
              q: "What does the readiness score mean?",
              a: <p>It compares today with your own 28-day median. It&apos;s a guide to talk through with your care team, not medical advice.</p>,
            },
          ]}
        />
      </Section>

      <Section title="Your data and account" muted>
        <Faq
          items={[
            {
              q: "How do I report a problem or suggest something?",
              a: <p>When you&apos;re logged in, choose <strong>Send feedback</strong> in the menu. On a phone, it&apos;s the speech bubble at the top.</p>,
            },
            {
              q: "How do I download my data?",
              a: <p>Go to <strong>Settings &gt; Your data &gt; Download my records</strong> for a file with every day, activity and check-in.</p>,
            },
            {
              q: "How do I delete my data or my account?",
              a: (
                <p>
                  Use <strong>Settings &gt; Delete all data</strong> to start fresh, or <strong>Delete my account</strong> at
                  the bottom of Settings to remove everything. In the iPhone app it&apos;s{" "}
                  <strong>More &gt; Account &gt; Delete account</strong>. See our <Link href="/privacy">Privacy Policy</Link> for
                  details.
                </p>
              ),
            },
            {
              q: "Do you sell or share my data?",
              a: (
                <p>
                  No. Read our <Link href="/security">trust principles</Link>.
                </p>
              ),
            },
          ]}
        />
      </Section>

      <CallToAction title="Still need help?">
        <a className={buttonStyles.primary} href={`mailto:${CONTACT_EMAIL}?subject=Help`}>
          Email support
        </a>
      </CallToAction>
    </PublicPage>
  );
}
