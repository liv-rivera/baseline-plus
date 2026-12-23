import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles, CallToAction, Cards, Hero, PhotoBand, PublicPage, Section } from "@/components/site/PublicPage";

export const metadata: Metadata = { title: "About · Baseline+" };

export default function About() {
  return (
    <PublicPage>
      <Hero
        kicker="About Baseline+"
        photo="yoga-living-room"
        title="Our mission is to take the guesswork out of training with a chronic illness.">
        <p>
          Baseline+ brings your activity, recovery and symptoms into one place, so you can see how they affect each
          other over weeks, not just day to day.
        </p>
      </Hero>

      <Section title="Why we built it">
        <p>
          Most training apps assume a healthy athlete who just needs a recovery score. Most symptom trackers leave
          training out entirely. If you run, ride, swim or practise yoga while managing something like POTS, you end up
          keeping the two in separate places and guessing how they connect.
        </p>
        <p>
          Baseline+ started as one person&apos;s answer to that problem: a single dashboard that puts heart rate
          variability, resting heart rate, sleep, training and a short daily check-in side by side.
        </p>
      </Section>

      <PhotoBand photos={["rest-sofa", "swim-freestyle", "hydrate"]} />

      <Section title="What we believe" muted>
        <Cards
          items={[
            {
              title: "Your baseline, not someone else’s",
              body: "Everything is compared with your own recent history, because “normal” looks different for every body.",
            },
            {
              title: "Symptoms are data too",
              body: "How you feel belongs next to what your watch measured. Check-ins are built around your condition, not a generic form.",
            },
            {
              title: "Your data stays yours",
              body: (
                <>
                  No ads, no outside trackers, no selling. Export or delete it any time. Read our{" "}
                  <Link href="/security">trust principles</Link>.
                </>
              ),
            },
            {
              title: "Information, not a diagnosis",
              body: "Baseline+ shows patterns to talk through with your care team. It doesn’t replace them.",
            },
          ]}
        />
      </Section>

      <Section title="Where we are">
        <p>
          Baseline+ is a personal project, not a company. It&apos;s free, and new accounts are by invitation. There&apos;s
          an iPhone app in development too. The code is{" "}
          <a href="https://github.com/liv-rivera/baseline-plus">on GitHub</a>, and anyone can open the{" "}
          <Link href="/demo">sample dashboard</Link>.
        </p>
      </Section>

      <CallToAction title="See what Baseline+ looks like">
        <Link className={buttonStyles.primary} href="/demo">
          Explore a sample dashboard
        </Link>
        <Link className={buttonStyles.secondary} href="/how-it-works">
          How it works
        </Link>
      </CallToAction>
    </PublicPage>
  );
}
