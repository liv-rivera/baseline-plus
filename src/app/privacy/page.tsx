import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, Sections } from "@/components/site/LegalDocument";
import { CONTACT_EMAIL } from "@/components/site/siteLinks";

export const metadata: Metadata = { title: "Privacy Policy · Baseline+" };

const mail = <a href={`mailto:${CONTACT_EMAIL}?subject=Privacy`}>{CONTACT_EMAIL}</a>;

const sections = [
  {
    id: "about",
    title: "About this policy",
    body: (
      <p>
        This Privacy Policy explains how Baseline+ (&quot;Baseline+&quot;, &quot;we&quot;, &quot;us&quot; or
        &quot;our&quot;) collects, uses, shares and protects information about you when you use the Baseline+ website,
        web app and related services (the &quot;Service&quot;). It should be read together with our{" "}
        <Link href="/terms">Terms of Use</Link>. A plain-language overview of our commitments is on our{" "}
        <Link href="/security">Trust &amp; security</Link> page.
      </p>
    ),
  },
  {
    id: "collect",
    title: "Information we collect",
    body: (
      <>
        <h3>Information you provide</h3>
        <ul>
          <li>
            <strong>Account information:</strong> your email address and password. Passwords are stored only as a
            secure hash.
          </li>
          <li>
            <strong>Profile information:</strong> if you choose to answer our sign-up questions, your year of birth,
            health conditions, fitness goals, the activities you do and how often you exercise. Every question is
            optional, and you can change or clear your answers at any time.
          </li>
          <li>
            <strong>Health and fitness information:</strong> data you import or enter, including daily totals (such as
            steps, active energy, rest and breathwork), activities (such as runs or rides), readiness scores, heart rate
            variability, resting heart rate, high heart rate alerts, and symptoms you logged in Apple Health.
          </li>
          <li>
            <strong>Check-in information:</strong> symptom scores, notes, tags and other answers you record in daily
            check-ins, and the check-in fields you configure.
          </li>
          <li>
            <strong>Event plans:</strong> what you write in the iPhone app&apos;s event planner, which can include health
            information such as medication, and how the event went.
          </li>
          <li>
            <strong>Weekly plan:</strong> the workouts you plan in the iPhone app, the lighter versions you choose, and
            which ones you mark as done. If you connect a calendar on your iPhone, this includes the title, day and length
            of the workouts in the calendars you pick. Their times, places, notes and guests stay on your phone, and we
            never change your calendar.
          </li>
          <li>
            <strong>Notes for a coach or doctor:</strong> if you turn this on in the iPhone app, what you write about how
            your health affects you, what you limit and what helps, and which of your records you choose to add.
          </li>
          <li>
            <strong>Reminders:</strong> if you turn on the daily reminder, the time you chose, your time zone, and the
            notification address your browser gives us for that device.
          </li>
          <li>
            <strong>Beta access requests:</strong> if you ask for access or join the waitlist on our homepage, your email address, whether you
            have an iPhone and anything else you choose to tell us in the form, and the date you asked.
          </li>
          <li>
            <strong>Communications:</strong> the content of emails and feedback you send us. Feedback sent from
            the app also includes the page and browser you sent it from.
          </li>
        </ul>
        <h3>Information from other sources</h3>
        <ul>
          <li>
            <strong>Google:</strong> if you link a Google account, the account identifier and email address Google
            provides for sign-in.
          </li>
          <li>
            <strong>Connected devices:</strong> if you connect Oura or Garmin, the daily activity, sleep, breathing
            sessions, heart rate variability and resting heart rate that service shares, and the access credentials it
            issues, which we store encrypted. You choose whether to connect, and can disconnect at any time.
          </li>
          <li>
            <strong>Invitations:</strong> if you were invited, the email address the invitation was sent to, the date
            it was sent, and any private note we added.
          </li>
        </ul>
        <h3>Information collected automatically</h3>
        <ul>
          <li>
            Session cookies, and the limited technical data (such as IP address and browser type) that our hosting
            and infrastructure providers process to deliver and secure the Service.
          </li>
          <li>
            <strong>Usage counts:</strong> the days on which you opened the dashboard, the Symptoms page or the journal,
            saved a check-in, imported data or connected a device, or used the iPhone app. We record only that you used
            that part of the Service on that day. We do not record what you entered or saw there, such as symptoms,
            scores, notes, conditions or health readings.
          </li>
          <li>
            <strong>Error counts:</strong> how many times a page or request failed each day, where it failed and the
            type of error. These counts are not linked to you or your account.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "apple-health",
    title: "Apple Health",
    body: (
      <>
        <p>
          When you import an Apple Health export, the export file is processed in your browser on your own device. Only
          the results are sent to our servers: daily totals and heart readings, your workouts (type, start time,
          length, distance and average heart rate), and the symptoms you logged in the Health app. The original export file is never uploaded to or stored
          by Baseline+.
        </p>
        <p>
          If you connect Apple Health in the Baseline+ iPhone app, the app reads your steps, active energy, sleep, mindful
          minutes, heart rate variability, resting heart rate, high heart rate alerts and workouts on your phone, and sends
          us the daily results and your workouts (type, start time, length, distance and average heart rate). It asks for your permission first, never
          changes anything in Apple Health, and stops when you turn it off in the app. We don&apos;t use Apple Health data
          for advertising.
        </p>
      </>
    ),
  },
  {
    id: "use",
    title: "How we use information",
    body: (
      <>
        <p>We use the information described above only to:</p>
        <ul>
          <li>provide, operate and maintain the Service, including your dashboard, journal and check-in prompts, and to
            suggest check-in questions that fit the conditions you tell us about;</li>
          <li>create and secure your account and authenticate you when you sign in;</li>
          <li>send service emails, such as invitations, email verification and password resets;</li>
          <li>send you updates about how Baseline+ is improving, only if you ask for them. You can unsubscribe at any
            time;</li>
          <li>respond to your requests, including requests for beta access, and support inquiries;</li>
          <li>learn, from usage and error counts, whether people keep using the Service, which parts they use and what
            needs fixing; and</li>
          <li>comply with legal obligations and enforce our Terms of Use.</li>
        </ul>
        <p>
          We review usage counts as totals across everyone, and keep them in our own database. We do not send marketing
          emails, display advertising, or use third-party analytics or tracking tools in the Service. We do not record your health data or check-in notes in application logs, and we do not use your data to train AI
          models.
        </p>
      </>
    ),
  },
  {
    id: "health",
    title: "Health information",
    body: (
      <p>
        We treat all health and fitness information you provide as sensitive. We collect it only to provide the Service
        to you, and we do not sell it or use it for advertising. Baseline+ is not a healthcare provider or health plan,
        and the Service is generally not subject to the U.S. Health Insurance Portability and Accountability Act
        (HIPAA). We nonetheless apply the commitments in this policy to all of your health information.
      </p>
    ),
  },
  {
    id: "share",
    title: "How we share information",
    body: (
      <>
        <p>
          <strong>We do not sell or rent your personal information</strong>, and we do not share it with advertisers,
          data brokers, employers or insurers. We share information only as follows:
        </p>
        <ul>
          <li>
            <strong>Service providers</strong> that process data on our behalf and under our instructions: Neon
            (database hosting), GitHub (storage of encrypted backups), Resend (email delivery), Google (optional sign-in) and
            our website hosting provider.
            If you turn on reminders, they are delivered by your browser&apos;s notification service (Apple, Google,
            Mozilla or Microsoft). The message is encrypted and contains no health information.
          </li>
          <li>
            <strong>Legal requirements</strong>, where disclosure is required by law, regulation or valid legal
            process, or is necessary to protect the rights, safety or security of our users or others.
          </li>
          <li>
            <strong>Business transfers</strong>, in connection with a merger, acquisition or sale of assets. We will
            notify you before your information becomes subject to a different privacy policy.
          </li>
          <li>
            <strong>With your consent</strong>, or at your direction. If you make a page for a coach or doctor, the app
            creates it on your phone and you choose who to send it to. We do not send it to anyone.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        We use only strictly necessary cookies, to keep you signed in and secure your session. We do not use
        advertising, analytics or third-party tracking cookies.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights and choices",
    body: (
      <>
        <p>You can do the following at any time in the app:</p>
        <ul>
          <li>
            <strong>Access and export</strong> your data from <strong>Settings &gt; Your data &gt; Download my records</strong>.
          </li>
          <li>
            <strong>Correct or delete</strong> individual days from the Journal.
          </li>
          <li>
            <strong>Change or clear</strong> your answers to the sign-up questions from{" "}
            <strong>Settings &gt; About you</strong>.
          </li>
          <li>
            <strong>Delete all your data</strong> from <strong>Settings &gt; Delete all data</strong>, keeping your
            account. This also disconnects Oura and Garmin.
          </li>
          <li>
            <strong>Turn off usage counts</strong> from <strong>Settings &gt; Data &amp; privacy</strong>, which also
            deletes the counts we have for you.
          </li>
          <li>
            <strong>Disconnect a device</strong> from <strong>Settings &gt; Connected devices</strong>, which deletes the
            stored access credentials. Days already saved stay until you delete them.
          </li>
          <li>
            <strong>Delete your account</strong> from <strong>Settings</strong>, which removes your account, sign-in
            methods, records and check-ins.
          </li>
        </ul>
        <p>
          Depending on where you live, you may have additional rights, such as the right to request access to,
          correction of, or deletion of your personal information, or to object to or restrict certain processing. To
          exercise these rights, contact us at {mail}. We will not discriminate against you for exercising them.
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "Data retention",
    body: (
      <p>
        We keep your information for as long as your account is active. We make an encrypted backup of our
        database once a day and delete each backup after 14 days. Our database provider also retains a restore history of
        up to 6 hours. Data you delete is removed from the Service right away, and can remain in backups for up to 14 days
        before it is permanently removed. We use backups only to recover from a fault or mistake. If you ask for product updates, we keep your email address on our update list with our email provider until you
        ask us to remove it. If you unsubscribe, it stays there marked as unsubscribed, so that we don&apos;t email you again.
        Deleting your account does not take you off this list, so unsubscribe or contact us as well. Invitation records remain on our invitation
        list until removed; you may ask us to remove yours by contacting us. A request for beta access is deleted when we approve
        or dismiss it. If we approve it, your email address and whether you have an iPhone are kept with your invitation. Usage
        counts and error counts are deleted after 12 months. Your usage counts are deleted sooner if you turn them off, delete
        all your data or delete your account.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        We use reasonable technical and organizational measures to protect your information, including encryption in
        transit and hashed passwords. No method of transmission or storage is completely secure, and we cannot
        guarantee absolute security. If we become aware of a security incident affecting your personal information, we
        will notify you as required by applicable law. See <Link href="/security">Trust &amp; security</Link> for
        details.
      </p>
    ),
  },
  {
    id: "international",
    title: "International processing",
    body: (
      <p>
        Your information may be processed and stored in countries other than the one in which you live, including the
        United States, where data protection laws may differ from those in your country.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        The Service is intended for adults aged 18 and over. We do not knowingly collect personal information from
        anyone under 18. If you believe a minor has provided us with information, please contact us and we will delete
        it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We may update this policy from time to time. If we make material changes, we will notify you by email before
        the changes take effect. The &quot;Last updated&quot; date above shows when this policy was last revised.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    body: <p>If you have questions about this policy or our privacy practices, contact us at {mail}.</p>,
  },
];

export default function Privacy() {
  return (
    <LegalDocument path="/privacy" title="Privacy Policy" updated="December 28, 2026">
      <Sections sections={sections} />
    </LegalDocument>
  );
}
