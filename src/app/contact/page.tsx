import type { Metadata } from "next";
import Link from "next/link";
import { Cards, Hero, PublicPage, Section } from "@/components/site/PublicPage";
import { CONTACT_EMAIL } from "@/components/site/siteLinks";

export const metadata: Metadata = { title: "Contact · Baseline+" };

const mailto = (subject: string) => (
  <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`}>{CONTACT_EMAIL}</a>
);

export default function Contact() {
  return (
    <PublicPage>
      <Hero kicker="Contact" title="We’re here to help.">
        <p>Pick the option that fits, and we&apos;ll get back to you as soon as we can.</p>
      </Hero>
      <Section>
        <h2 className="visually-hidden">Ways to reach us</h2>
        <Cards
          items={[
            {
              title: "Help & FAQ",
              body: (
                <>
                  The fastest way to an answer. <Link href="/help">Browse the FAQ</Link>.
                </>
              ),
            },
            { title: "Account and support", body: <>Problems signing in, importing or using the app: {mailto("Support")}</> },
            { title: "Privacy requests", body: <>Access, correction or deletion requests: {mailto("Privacy request")}</> },
            {
              title: "Report a security issue",
              body: (
                <>
                  See <Link href="/security#report">how to report a vulnerability</Link>.
                </>
              ),
            },
            { title: "Beta and feedback", body: <>Ideas, feature requests or joining the beta: {mailto("Feedback")}</> },
            { title: "Everything else", body: mailto("Hello") },
          ]}
        />
      </Section>
    </PublicPage>
  );
}
