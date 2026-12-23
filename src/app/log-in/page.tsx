import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import styles from "../page.module.css";
import { AuthForm } from "@/components/AuthForm";
import { SiteFooter } from "@/components/site/SiteFooter";
import { getRequestSession } from "@/lib/auth-session";

export const metadata: Metadata = { title: "Log in · Baseline+" };

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Messages for the error codes Better Auth adds when a link from an email fails. */
function linkError(code: string | undefined): string {
  if (!code) return "";
  if (code === "TOKEN_EXPIRED") return "That verification link has expired. Use Resend verification email below to get a new one.";
  return "That verification link didn't work. It may have been used already. Try logging in, or get a new link with Resend verification email below.";
}

export default async function LogIn({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; join?: string; error?: string }>;
}) {
  const params = await searchParams;
  if (await getRequestSession(await headers())) redirect("/home");

  const initialError =
    params.google === "failed"
      ? "Google sign-in couldn't finish. Log in with your password, then check your linked account in Settings."
      : linkError(typeof params.error === "string" ? params.error : undefined);
  const invitedEmail =
    typeof params.join === "string" && params.join.length <= 254 ? params.join.trim().toLowerCase() : "";
  return (
    <div className={styles.page}>
      <main className={styles.logIn}>
        <h1>
          <Link href="/">Baseline+</Link>
        </h1>
        <AuthForm
          googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)}
          invitedEmail={invitedEmail}
          initialError={initialError}
        />
      </main>
      <SiteFooter variant="compact" className={styles.footer} />
    </div>
  );
}
