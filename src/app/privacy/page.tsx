import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Privacy Policy · Baseline+" };

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="19 December 2026"
      intro={
        <p>
          <strong>Summary.</strong> We collect the information needed to provide Baseline+ and use it only for that
          purpose. We do not sell your personal information, use it for advertising, or use it to train AI models. You
          can export or delete your data at any time.
        </p>
      }
    >
      <h2>1. About this policy</h2>
      <p>
        This Privacy Policy explains how Baseline+ (&quot;Baseline+&quot;, &quot;we&quot;, &quot;us&quot; or
        &quot;our&quot;) collects, uses, shares and protects information about you when you use the Baseline+ website,
        web app and related services (the &quot;Service&quot;). By using the Service, you acknowledge that you have
        read this policy. It should be read together with our <Link href="/terms">Terms of Use</Link>.
      </p>

      <h2>2. Information we collect</h2>
      <p>
        <strong>Account information.</strong> Your email address and password when you create an account. Passwords
        are stored only as a secure hash. If you choose to link a Google account, we receive the account identifier
        and email address that Google provides for sign-in.
      </p>
      <p>
        <strong>Health and fitness information.</strong> Information you import or enter, including daily totals
        (such as steps, active energy, rest and breathwork), activities (such as runs or rides), readiness scores,
        heart rate variability and resting heart rate.
      </p>
      <p>
        <strong>Check-in information.</strong> Symptom scores, notes, tags and other answers you record in daily
        check-ins, and the check-in fields you configure.
      </p>
      <p>
        <strong>Invitation information.</strong> If you were invited to the Service, the email address the invitation
        was sent to, the date it was sent, and any private note added by the account owner who sent it.
      </p>
      <p>
        <strong>Technical information.</strong> Session cookies and the limited technical data (such as IP address
        and browser type) that our hosting and infrastructure providers process to deliver and secure the Service.
      </p>

      <h2>3. Apple Health imports</h2>
      <p>
        When you import an Apple Health export, the export file is processed in your browser on your own device. Only
        the resulting daily totals are sent to our servers. The original export file is never uploaded to or stored
        by Baseline+.
      </p>

      <h2>4. How we use information</h2>
      <p>We use the information described above only to:</p>
      <ul>
        <li>provide, operate and maintain the Service, including your dashboard, journal and check-in prompts;</li>
        <li>create and secure your account and authenticate you when you sign in;</li>
        <li>send service emails, such as invitations, email verification and password resets;</li>
        <li>respond to your requests and support inquiries; and</li>
        <li>comply with legal obligations and enforce our Terms of Use.</li>
      </ul>
      <p>
        We do not send marketing emails, display advertising, or use analytics or tracking tools in the Service. We
        do not record your health data or check-in notes in application logs.
      </p>

      <h2>5. Health information</h2>
      <p>
        We treat all health and fitness information you provide as sensitive. Baseline+ is not a healthcare provider
        or health plan, and the Service is generally not subject to the U.S. Health Insurance Portability and
        Accountability Act (HIPAA). We nonetheless apply the commitments in this policy to all of your health
        information.
      </p>

      <h2>6. How we share information</h2>
      <p>
        <strong>We do not sell or rent your personal information</strong>, and we do not share it with advertisers,
        data brokers, employers or insurers. We share information only as follows:
      </p>
      <ul>
        <li>
          <strong>Service providers</strong> that process data on our behalf and under our instructions, currently:
          Neon (database hosting), Resend (email delivery), Google (optional sign-in, only if you link a Google account)
          and our website hosting provider.
        </li>
        <li>
          <strong>Legal requirements</strong>, where disclosure is required by law, regulation or valid legal process,
          or is necessary to protect the rights, safety or security of our users or others.
        </li>
        <li>
          <strong>Business transfers</strong>, in connection with a merger, acquisition or sale of assets, in which
          case we will notify you before your information becomes subject to a different privacy policy.
        </li>
        <li>
          <strong>With your consent</strong>, or at your direction.
        </li>
      </ul>

      <h2>7. Cookies</h2>
      <p>
        We use strictly necessary cookies to keep you signed in and to secure your session. We do not use
        advertising, analytics or third-party tracking cookies.
      </p>

      <h2>8. Data retention and deletion</h2>
      <p>
        We keep your information for as long as your account is active. You can delete individual days from the
        Journal, delete all of your health and check-in data from <strong>Settings &gt; Delete all data</strong>, or
        delete your account from <strong>Settings</strong>. Deleting your account removes your account, sign-in
        methods, records and check-ins.
      </p>
      <p>
        We do not maintain separate backups of your data. Our database provider retains a restore history of up to 6
        hours for recovery purposes, after which deleted data is permanently removed. Invitation records remain on the
        sending account owner&apos;s invitation list until removed; you may ask us to remove yours by contacting us.
      </p>

      <h2>9. Your rights and choices</h2>
      <p>
        You can access and download a copy of your data at any time from{" "}
        <strong>Settings &gt; Your data &gt; Download my records</strong>, and you can correct or delete it as
        described above. Depending on where you live, you may have additional rights, such as the right to request
        access to, correction of, or deletion of your personal information, or to object to or restrict certain
        processing. To exercise these rights, contact us at {mail}. We will not discriminate against you for
        exercising them.
      </p>

      <h2>10. Security</h2>
      <p>
        We use reasonable technical and organizational measures to protect your information, including encryption in
        transit and hashed passwords. No method of transmission or storage is completely secure, and we cannot
        guarantee absolute security. If we become aware of a security incident affecting your personal information, we
        will notify you as required by applicable law.
      </p>

      <h2>11. International processing</h2>
      <p>
        Your information may be processed and stored in countries other than the one in which you live, including the
        United States, where data protection laws may differ from those in your country.
      </p>

      <h2>12. Children</h2>
      <p>
        The Service is intended for adults aged 18 and over. We do not knowingly collect personal information from
        anyone under 18. If you believe a minor has provided us with information, please contact us and we will delete
        it.
      </p>

      <h2>13. Changes to this policy</h2>
      <p>
        We may update this policy from time to time. If we make material changes, we will notify you by email before
        the changes take effect. The &quot;Last updated&quot; date above shows when this policy was last revised.
      </p>

      <h2>14. Contact us</h2>
      <p>If you have questions about this policy or our privacy practices, contact us at {mail}.</p>
    </LegalPage>
  );
}
