import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCheckInTime, getFluidUnit, listCheckInFields } from "@/lib/checkIns";
import { CheckInSettings } from "../CheckInSettings";
import styles from "../settings.module.css";

export const metadata = { title: "Daily check-in settings · Baseline+" };

export default async function CheckInSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const id = session.user.id;
  return (
    <>
      <p className={styles.lede}>When you check in, your units, and which symptoms you follow.</p>
      <CheckInSettings
        owner={id}
        time={await getCheckInTime(id)}
        fluidUnit={await getFluidUnit(id)}
        fields={await listCheckInFields(id, { includeRetired: true })}
      />
    </>
  );
}
