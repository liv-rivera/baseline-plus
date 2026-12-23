import type { Metadata } from "next";
import Link from "next/link";
import form from "@/components/AuthForm.module.css";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Verify your email · Baseline+", robots: { index: false } };

/** Where the verification link lands for accounts made in the iPhone app. */
export default async function Verified({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const failed = Boolean((await searchParams).error);
  return (
    <main className={`${styles.page} ${styles.recoverPage}`}>
      <section className={`${form.panel} ${form.centered}`} aria-labelledby="verified-title">
        <div className={form.heading}>
          <p className={form.eyebrow}>{failed ? "VERIFY YOUR EMAIL" : "ALL SET"}</p>
          <h1 id="verified-title">{failed ? "That link didn't work" : "Your email is verified"}</h1>
        </div>
        <p className={failed ? form.error : form.notice} role={failed ? "alert" : "status"}>
          {failed
            ? "It may have expired. Go back to the Baseline+ app and choose Send the link again."
            : "Go back to the Baseline+ app on your iPhone. If it doesn't log you in by itself, use your email and password."}
        </p>
        <div className={form.links}>
          <Link className={form.link} href={failed ? "/log-in" : "/home"}>
            {failed ? "Log in on the website instead" : "Continue on the website instead"}
          </Link>
        </div>
      </section>
    </main>
  );
}
