import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isOwnerEmail } from "@/lib/betaInvites";
import { ouraConfigured } from "@/lib/deviceSync/oura";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";
import styles from "../settings.module.css";
import { ConnectedDevices } from "./ConnectedDevices";
import { CONNECT_PROBLEMS } from "./messages";
import { readConnectionViews } from "./views";

export const metadata = { title: "Connected devices · Baseline+" };

export default async function ConnectionSettings({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; problem?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  const { connected, problem } = await searchParams;
  const views = await readConnectionViews(session.user.id);
  const canStore = canStoreSecrets();
  return (
    <>
      <p className={styles.lede}>
        Connect a service once and new days show up by themselves: when you open Baseline+, and once a day in the background.
      </p>
      {problem && Object.hasOwn(CONNECT_PROBLEMS, problem) && <p role="alert">{CONNECT_PROBLEMS[problem]}</p>}
      <ConnectedDevices
        owner={session.user.id}
        siteOwner={session.user.emailVerified && isOwnerEmail(session.user.email)}
        oura={views.oura}
        garmin={views.garmin}
        ouraReady={canStore && ouraConfigured()}
        garminReady={canStore}
        justConnected={connected === "oura"}
      />
    </>
  );
}
