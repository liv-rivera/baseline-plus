import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Terms of Use · Baseline+" };

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Use"
      updated="19 December 2026"
      intro={
        <p>
          Please read these Terms carefully. They include important information about your use of Baseline+,
          including that the Service does not provide medical advice.
        </p>
      }
    >
      <h2>1. Agreement to these Terms</h2>
      <p>
        These Terms of Use (&quot;Terms&quot;) govern your access to and use of the Baseline+ website, web app and
        related services (the &quot;Service&quot;), provided by Baseline+ (&quot;Baseline+&quot;, &quot;we&quot;,
        &quot;us&quot; or &quot;our&quot;). By creating an account or using the Service, you agree to these Terms and
        to our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not use the Service.
      </p>

      <h2>2. Eligibility</h2>
      <p>You must be at least 18 years old to use the Service.</p>

      <h2>3. Not medical advice</h2>
      <p>
        The Service displays information and patterns based on data you provide. It is not a medical device and does
        not diagnose, treat, cure or prevent any disease or condition. Nothing in the Service constitutes medical
        advice, and readiness scores, prompts and charts may be inaccurate or incomplete. Always consult a qualified
        healthcare professional before making decisions about your training, medication or treatment. Do not use the
        Service in an emergency. If you think you may have a medical emergency, call your local emergency number
        immediately.
      </p>

      <h2>4. Beta service</h2>
      <p>
        The Service is currently offered as a beta. Features may change, be interrupted or be discontinued, and the
        Service may contain errors. We recommend that you regularly export a copy of your data using{" "}
        <strong>Settings &gt; Your data &gt; Download my records</strong>. The Service is currently provided free of
        charge. We will give you notice before introducing any fees.
      </p>

      <h2>5. Your account</h2>
      <p>
        You are responsible for providing accurate account information, keeping your password confidential, and all
        activity that occurs under your account. Each account is for one individual, and invitations are personal and
        may not be transferred. Notify us promptly at {mail} if you suspect unauthorized access to your account.
      </p>

      <h2>6. Your content</h2>
      <p>
        You retain all rights to the data and content you submit to the Service (&quot;Your Content&quot;). You grant
        us a limited, non-exclusive license to host, store, process and display Your Content solely to provide the
        Service to you, as described in our Privacy Policy. This license ends when Your Content is deleted from the
        Service. You represent that you have the right to submit Your Content.
      </p>

      <h2>7. Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>access or attempt to access another user&apos;s account or data;</li>
        <li>interfere with, disrupt, overload or attack the Service or its infrastructure;</li>
        <li>scrape, copy, reverse-engineer or decompile the Service, except as permitted by law;</li>
        <li>use the Service for any unlawful purpose or in violation of these Terms; or</li>
        <li>upload content that you do not have the right to share.</li>
      </ul>
      <p>
        If you discover a security vulnerability, please report it to {mail} and do not test or exploit it further.
      </p>

      <h2>8. Our intellectual property</h2>
      <p>
        The Service, including its software, design and branding, is owned by Baseline+ and its licensors. Except for
        the limited right to use the Service under these Terms, no rights are granted to you.
      </p>

      <h2>9. Suspension and termination</h2>
      <p>
        You may stop using the Service and delete your account at any time from Settings. We may suspend or terminate
        your access if you violate these Terms or if necessary to protect the Service or other users. If we decide to
        discontinue the Service, we will give you at least 30 days&apos; notice by email so that you can export your
        data.
      </p>

      <h2>10. Disclaimers</h2>
      <p>
        TO THE FULLEST EXTENT PERMITTED BY LAW, THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS
        AVAILABLE&quot;, WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF
        MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE
        SERVICE WILL BE UNINTERRUPTED, ERROR-FREE OR SECURE.
      </p>

      <h2>11. Limitation of liability</h2>
      <p>
        TO THE FULLEST EXTENT PERMITTED BY LAW, BASELINE+ WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL,
        CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR ANY LOSS OF DATA, ARISING OUT OF OR RELATING TO YOUR USE OF THE
        SERVICE, OR FOR ANY DECISIONS YOU MAKE BASED ON INFORMATION SHOWN IN THE SERVICE. Some jurisdictions do not
        allow certain limitations of liability, so some of the above may not apply to you. Nothing in these Terms
        limits any rights you have under applicable consumer protection law.
      </p>

      <h2>12. Changes to these Terms</h2>
      <p>
        We may update these Terms from time to time. If we make material changes, we will notify you by email before
        the changes take effect. Your continued use of the Service after the changes take effect constitutes
        acceptance of the updated Terms.
      </p>

      <h2>13. Contact us</h2>
      <p>If you have questions about these Terms, contact us at {mail}.</p>
    </LegalPage>
  );
}
