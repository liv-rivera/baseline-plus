import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DeleteAllData } from "../DeleteAllData";
import { YourData } from "../YourData";
import styles from "../settings.module.css";

export const metadata = { title: "Data & privacy · Baseline+" };

export default async function DataSettings() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  return (
    <>
      <p className={styles.lede}>What Baseline+ keeps, how to download it, and how to delete it.</p>
      <YourData />
      <DeleteAllData owner={session.user.id} />
      <p className={styles.hint}>
        Want to close your account entirely? That&apos;s under{" "}
        <a href="/home/settings/account">Account</a>.
      </p>
    </>
  );
}
