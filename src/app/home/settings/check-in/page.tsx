import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCheckInTime, getFluidUnit, listCheckInFields } from "@/lib/checkIns";
import { vapidPublicKey } from "@/lib/reminders/push";
import { getReminderHour } from "@/lib/reminders/reminders";
import { CheckInSettings } from "../CheckInSettings";
import { ReminderSettings } from "../ReminderSettings";
import styles from "../settings.module.css";

export const metadata = { title: "Daily check-in settings · Baseline+" };

export default async function CheckInSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  const id = session.user.id;
  const time = await getCheckInTime(id);
  const publicKey = vapidPublicKey();
  return (
    <>
      <p className={styles.lede}>When you check in, your units, and which symptoms you follow.</p>
      {publicKey && <ReminderSettings owner={id} publicKey={publicKey} hour={await getReminderHour(id)} time={time} />}
      <CheckInSettings
        owner={id}
        time={time}
        fluidUnit={await getFluidUnit(id)}
        fields={await listCheckInFields(id, { includeRetired: true })}
      />
    </>
  );
}
