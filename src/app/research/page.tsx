import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles, CallToAction, Hero, PublicPage, Section } from "@/components/site/PublicPage";
import { NOT_REVIEWED, RESEARCH, STRENGTHS, type ResearchEntry } from "@/lib/research/library";
import styles from "./research.module.css";

export const metadata: Metadata = { title: "The research · Baseline+" };

const topics: Array<{ topic: ResearchEntry["topic"]; title: string; intro: string }> = [
  { topic: "after training", title: "After training", intro: "Behind the charts of what your symptoms do in the days after a session." },
  { topic: "sleep and heart readings", title: "Sleep and heart readings", intro: "Behind “What lines up”, your readiness headline and the check for luck." },
  { topic: "flares", title: "Flares", intro: "Behind the list of your flares, and why early signs stay hidden until they hold up in your own records." },
  { topic: "what the app leaves out", title: "What we leave out", intro: "Some things an app could show aren’t backed up well enough to show you." },
  { topic: "conditions", title: "By condition", intro: "What we found for each condition, and how careful the app is because of it." },
];

export default function Research() {
  return (
    <PublicPage>
      <Hero kicker="The research" title="What’s behind each chart.">
        <p>
          The studies and guidelines Baseline+ is built on, how far to trust each one, and what the app does because of it.
        </p>
      </Hero>
      {topics.map(({ topic, title, intro }, i) => (
        <Section key={topic} title={title} intro={intro} muted={i % 2 === 1}>
          <ul className={styles.entries}>
            {RESEARCH.filter((entry) => entry.topic === topic).map((entry) => <Entry key={entry.id} entry={entry} />)}
          </ul>
          {topic === "conditions" && <p className={styles.missing}>{NOT_REVIEWED.join(", ")} haven’t been reviewed yet.</p>}
          {i === topics.length - 1 && (
            <p className={styles.note}>This page isn’t medical advice, and no clinician has reviewed it yet.</p>
          )}
        </Section>
      ))}
      <CallToAction title="See it on sample data">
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

function Entry({ entry: { id, finding, covers, strength, limits, appDoes, sources } }: { entry: ResearchEntry }) {
  return (
    <li id={id} className={styles.entry}>
      <h3>{finding}</h3>
      <dl>
        <div>
          <dt>Who it covers</dt>
          <dd>{covers}</dd>
        </div>
        <div>
          <dt>{STRENGTHS[strength]}</dt>
          <dd>{limits}</dd>
        </div>
        <div>
          <dt>What Baseline+ does</dt>
          <dd>{appDoes}</dd>
        </div>
        <div>
          <dt>{sources.length === 1 ? "Source" : "Sources"}</dt>
          <dd>
            {sources.map(({ title, url }) => (
              <a key={url} href={url}>
                {title}
              </a>
            ))}
          </dd>
        </div>
      </dl>
    </li>
  );
}
