import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isOwnerEmail } from "@/lib/betaInvites";
import { ouraConfigured } from "@/lib/deviceSync/oura";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";
import { listConnections } from "@/lib/deviceSync/sync";
import styles from "../settings.module.css";
import { ConnectedDevices } from "./ConnectedDevices";
import { CONNECT_PROBLEMS } from "./messages";

export const metadata = { title: "Connected devices · Baseline+" };

function ago(date: Date) {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  const format = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (minutes < 1) return "just now";
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 60 * 24) return format.format(-Math.round(minutes / 60), "hour");
  return format.format(-Math.round(minutes / 60 / 24), "day");
}

export default async function ConnectionSettings({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; problem?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  const { connected, problem } = await searchParams;
  const connections = await listConnections(session.user.id);
  const find = (provider: string) => {
    const connection = connections.find((entry) => entry.provider === provider);
    return connection
      ? {
          needsReconnect: connection.status === "reauthorization_required",
          lastSynced: connection.lastSyncedAt ? ago(connection.lastSyncedAt) : null,
          error: connection.lastError,
        }
      : null;
  };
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
        oura={find("oura")}
        garmin={find("garmin")}
        ouraReady={canStore && ouraConfigured()}
        garminReady={canStore}
        justConnected={connected === "oura"}
      />
    </>
  );
}
