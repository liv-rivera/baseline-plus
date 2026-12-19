import type { Metadata } from "next";
import { LegalDocument } from "@/components/site/LegalDocument";
import { CONTACT_EMAIL } from "@/components/site/siteLinks";

export const metadata: Metadata = { title: "Accessibility · Baseline+" };

export default function Accessibility() {
  return (
    <LegalDocument path="/accessibility" title="Accessibility" updated="December 19, 2026">
      <p>
        Baseline+ is built for people living with chronic illness, including people who experience fatigue, brain fog or
        visual strain. We want the Service to be usable by everyone, including people who use assistive technology.
      </p>
      <h2>Our approach</h2>
      <p>
        We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. That includes keyboard
        navigation, labelled controls and charts, readable colour contrast, and layouts that work on phones and with
        browser zoom. We&apos;re continuing to test and improve as Baseline+ grows.
      </p>
      <h2>Feedback</h2>
      <p>
        If something is hard to use, or you need information in a different format, please email{" "}
        <a href={`mailto:${CONTACT_EMAIL}?subject=Accessibility`}>{CONTACT_EMAIL}</a>. Tell us the page and what got in
        the way, and we&apos;ll work on a fix.
      </p>
    </LegalDocument>
  );
}
