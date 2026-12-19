import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "About · Baseline+" };

export default function About() {
  return (
    <LegalPage title="About Baseline+">
      <p>
        Baseline+ is a training and recovery dashboard for active people living with a chronic illness, and for
        anyone else who wants their health numbers and their training in the same place.
      </p>
      <p>
        Most training apps assume you&apos;re healthy and just need a recovery score. Most symptom trackers
        ignore training altogether. If you run, ride or practise yoga with something like POTS, you end up guessing
        how the two affect each other. Baseline+ puts your daily activity, sleep, heart rate variability and a short
        daily check-in side by side, so you can see how training and symptoms line up over weeks instead of day to
        day.
      </p>

      <h2>Where it&apos;s at</h2>
      <p>
        Baseline+ started as a personal project and is still run by one person. A small, invite-only beta is planned
        for 2027, along with an iPhone app. It&apos;s free while it&apos;s in beta.
      </p>

      <h2>What it isn&apos;t</h2>
      <p>
        Baseline+ isn&apos;t a medical device and doesn&apos;t give medical advice. It shows you patterns in your own
        data. Decisions about your health and treatment belong with you and your care team.
      </p>

      <h2>Get in touch</h2>
      <p>
        Questions, ideas or bug reports are welcome at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. You can
        also read how your data is handled in our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
