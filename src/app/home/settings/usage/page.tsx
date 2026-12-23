import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isOwnerEmail } from "@/lib/betaInvites";
import { readUsageReport, tidyUsage } from "@/lib/usageCounts";
import { BetaUsage } from "../BetaUsage";

export const metadata = { title: "Beta usage · Baseline+" };

/** Owner only: everyone else gets a 404, as if the page didn't exist. */
export default async function UsageSettings() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  if (!(session.user.emailVerified && isOwnerEmail(session.user.email))) notFound();
  await tidyUsage();
  return <BetaUsage report={await readUsageReport()} />;
}
