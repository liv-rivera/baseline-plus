import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles, CallToAction, Hero, PublicPage } from "@/components/site/PublicPage";

export const metadata: Metadata = { title: "Page not found · Baseline+" };

export default function NotFound() {
  return (
    <PublicPage>
      <Hero kicker="404" title="We couldn’t find that page.">
        <p>The link may be old, or the address may have a typo. Nothing is wrong with your account or your data.</p>
      </Hero>
      <CallToAction title="Where to next?">
        <Link className={buttonStyles.primary} href="/">
          Go to Baseline+
        </Link>
        <Link className={buttonStyles.secondary} href="/help">
          Help &amp; FAQ
        </Link>
      </CallToAction>
    </PublicPage>
  );
}
