"use client";

import Link from "next/link";
import { buttonStyles, CallToAction, Hero, PublicPage } from "@/components/site/PublicPage";

/** Shown when a public page fails to load. The details stay in the server logs. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "";
  return (
    <PublicPage>
      <title>Something went wrong · Baseline+</title>
      <Hero kicker="Error" title="Something went wrong on our side.">
        <p>
          This is usually brief. Try again in a moment. Anything you already saved is safe.
          {digest ? <> If it keeps happening, email us and mention code {digest}.</> : null}
        </p>
      </Hero>
      <CallToAction title="Try again">
        <button className={buttonStyles.primary} type="button" onClick={() => retry()}>
          Reload this page
        </button>
        <Link className={buttonStyles.secondary} href="/contact">
          Contact us
        </Link>
      </CallToAction>
    </PublicPage>
  );
}
