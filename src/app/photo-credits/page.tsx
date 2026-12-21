import type { Metadata } from "next";
import { Hero, PhotoCredits, PublicPage } from "@/components/site/PublicPage";

export const metadata: Metadata = { title: "Photo credits · Baseline+", robots: { index: false } };

export default function PhotoCreditsPage() {
  return (
    <PublicPage>
      <Hero title="Photo credits">
        <p>
          Every photo on this site is a real photograph from Unsplash, lightly colour-graded to match. We never use
          AI-generated images. Thank you to the photographers below.
        </p>
        <PhotoCredits />
      </Hero>
    </PublicPage>
  );
}
