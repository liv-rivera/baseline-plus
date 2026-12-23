import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import styles from "./page.module.css";
import { AuthForm } from "@/components/AuthForm";
import { SiteFooter } from "@/components/site/SiteFooter";
import { buttonStyles } from "@/components/site/PublicPage";
import { SitePhoto } from "@/components/site/SitePhoto";
import { getRequestSession } from "@/lib/auth-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Messages for the error codes Better Auth adds when a link from an email fails. */
function linkError(code: string | undefined): string {
  if (!code) return "";
  if (code === "TOKEN_EXPIRED") return "That verification link has expired. Use Resend verification email below to get a new one.";
  return "That verification link didn't work. It may have been used already. Try logging in, or get a new link with Resend verification email below.";
}

export default async function Landing({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; join?: string; error?: string }>;
}) {
  const params = await searchParams;
  // A verified link signs the person in and lands here, so send them on to their dashboard.
  if (await getRequestSession(await headers())) redirect("/home");

  const initialError =
    params.google === "failed"
      ? "Google sign-in couldn't finish. Log in with your password, then check your linked account in Settings."
      : linkError(typeof params.error === "string" ? params.error : undefined);
  const invitedEmail =
    typeof params.join === "string" && params.join.length <= 254 ? params.join.trim().toLowerCase() : "";
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <section className={styles.intro} aria-labelledby="page-title">
          <p className={styles.kicker}>Personal project</p>
          <h1 id="page-title">Baseline+</h1>
          <p className={styles.description}>See how your training, sleep and symptoms line up over weeks, not just day to day.</p>
          <p className={styles.demo}>
            <Link className={buttonStyles.primary} href="/demo">
              Explore the sample dashboard
            </Link>
            <span>No account needed. The data is made up.</span>
          </p>
          <figure className={styles.photoFrame}>
            <SitePhoto
              photoKey="ride-together"
              className={styles.photo}
              sizes="(max-width: 600px) 100vw, 520px"
              priority
            />
            <figcaption className={styles.sampleCard} aria-label="Example readiness card from the sample dashboard">
              <span className={styles.sampleLabel}>Today</span>
              <strong>Steady</strong>
              <span className={styles.sampleRow}>
                HRV <b className="tabular">48 ms</b>
                <span>usual 42–55</span>
              </span>
              <span className={styles.sampleRow}>
                Energy <b className="tabular">3 of 5</b>
              </span>
            </figcaption>
          </figure>
          <p className={styles.caption}>
            New accounts are by invitation. The code is{" "}
            <a className="text-link" href="https://github.com/liv-rivera/baseline-plus">on GitHub</a>, and{" "}
            <Link className="text-link" href="/how-it-works">here&apos;s how it works</Link>.
          </p>
        </section>
        <div>
          <AuthForm
            googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)}
            invitedEmail={invitedEmail}
            initialError={initialError}
          />
        </div>
      </main>
      <SiteFooter variant="compact" className={styles.footer} />
    </div>
  );
}
