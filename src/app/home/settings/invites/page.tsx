import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canEmailOthers } from "@/lib/accountEmail";
import { isOwnerEmail, listInvites, signUpLink } from "@/lib/betaInvites";
import { BetaInvites } from "../BetaInvites";
import styles from "../settings.module.css";

export const metadata = { title: "Beta invites · Baseline+" };

/** Owner only: everyone else gets a 404, as if the page didn't exist. */
export default async function InviteSettings() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  if (!(session.user.emailVerified && isOwnerEmail(session.user.email))) notFound();
  const invites = (await listInvites()).map((invite) => ({
    ...invite,
    createdAt: invite.createdAt.toISOString(),
    emailedAt: invite.emailedAt?.toISOString() ?? null,
    link: signUpLink(invite.email),
  }));
  return (
    <>
      <p className={styles.lede}>Who can create an account. Only you see this page.</p>
      <BetaInvites invites={invites} canEmail={canEmailOthers()} />
    </>
  );
}
