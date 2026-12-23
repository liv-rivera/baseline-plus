import type { Metadata } from "next";
import Link from "next/link";
import { REQUEST_ACCESS } from "@/components/site/siteLinks";
import { buttonStyles, CallToAction, Cards, Hero, PhotoBand, PublicPage, Section } from "@/components/site/PublicPage";

export const metadata: Metadata = { title: "How it works · Baseline+" };

export default function HowItWorks() {
  return (
    <PublicPage>
      <Hero kicker="How it works" photo="trail-run" title="Training, recovery and symptoms, on one dashboard.">
        <p>Bring in the data you already have, add a short daily check-in, and see how it all lines up.</p>
      </Hero>

      <Section title="Three steps">
        <Cards
          numbered
          items={[
            {
              title: "Import your data",
              body: "Drop in an export from Apple Health, Garmin, Strava or Oura, or a spreadsheet. Exports are read on your device, and the file itself is never uploaded.",
            },
            {
              title: "Check in each day",
              body: "Score energy and the symptoms you choose in under a minute. Start from a pre-built set of symptoms to track, or build your own.",
            },
            {
              title: "See the patterns",
              body: "Your dashboard compares each day with your own baseline and shows training, readiness and symptoms together.",
            },
          ]}
        />
      </Section>

      <PhotoBand photos={["stretch-mat", "ride-rest", "yoga-seated"]} />

      <Section title="What’s inside" muted>
        <Cards
          items={[
            { title: "Readiness at a glance", body: "Today’s readiness against your 28-day median. If you check in with a flare or worse symptoms than usual, the headline goes by that instead." },
            { title: "Training by sport", body: "Running, cycling, swimming, yoga and strength minutes, with low-energy days marked." },
            { title: "Heart rate variability and resting heart rate", body: "Imported from Apple Health, Garmin or Oura and compared with your usual range." },
            { title: "The days after training", body: "See how each symptom moves for three days after a bigger session, compared with lighter days that started out similar." },
            { title: "What lines up", body: "After four weeks of check-ins, see how your symptoms move with sleep, HRV and resting heart rate, checked against luck." },
            { title: "Flares, by your own normal", body: "Finds the days your symptoms were clearly worse than usual for you. Early signs only appear if they held up against your own past flares, with how often they were wrong." },
            { title: "Custom check-ins", body: "Scores, yes/no, numbers and face scales, with a description for every score." },
            { title: "Gentle prompts", body: "When HRV, resting heart rate or sleep moves outside your usual range, your check-in asks how you’re feeling." },
            { title: "Journal and comparisons", body: "Look back at any day, and compare this week with the last." },
            { title: "Export any time", body: "Download every record as a file whenever you want." },
            { title: "Private by design", body: "No ads, no outside trackers, and nobody else’s data mixed with yours." },
          ]}
        />
      </Section>

      <CallToAction title="Try it with sample data">
        <Link className={buttonStyles.primary} href="/demo">
          Explore a sample dashboard
        </Link>
        <Link className={buttonStyles.secondary} href={REQUEST_ACCESS}>
          Request beta access
        </Link>
      </CallToAction>
    </PublicPage>
  );
}
