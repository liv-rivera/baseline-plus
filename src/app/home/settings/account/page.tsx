import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DeleteAccount } from "../DeleteAccount";
import { OtherDevices, PasswordSettings } from "../PasswordSettings";
import { ProfileForm } from "../ProfileForm";
import { SignInMethods } from "../SignInMethods";
import styles from "../settings.module.css";

export const metadata = { title: "Account settings · Baseline+" };

const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });

export default async function AccountSettings({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  const accounts = await auth.api.listUserAccounts({ headers: await headers() });
  const { user } = session;
  return (
    <>
      <p className={styles.lede}>Your profile, how you sign in, and your account.</p>
      {(await searchParams).error && (
        <p role="alert">The sign-in change could not finish. Your password still works.</p>
      )}
      <ProfileForm
        name={user.name}
        image={user.image ?? null}
        email={user.email}
        verified={user.emailVerified}
        memberSince={longDate(new Date(user.createdAt))}
      />
      <section aria-labelledby="security-heading">
        <h2 id="security-heading">Sign-in &amp; security</h2>
        <PasswordSettings />
        <SignInMethods
          email={user.email}
          googleId={accounts.find((a) => a.providerId === "google")?.id}
          enabled={Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)}
        />
        <OtherDevices />
      </section>
      <section aria-labelledby="danger-heading" className={styles.danger}>
        <h2 id="danger-heading">Delete account</h2>
        <p>
          Closing your account removes everything: your records, check-ins and
          sign-in methods. To clear your data but keep the account, use{" "}
          <a href="/home/settings/data">Data &amp; privacy</a> instead.
        </p>
        <DeleteAccount owner={user.id} />
      </section>
    </>
  );
}
