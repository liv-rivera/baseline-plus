import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { getRequestSession } from "@/lib/auth-session";
import { readAboutYou } from "@/lib/aboutYouRepository";
import { getCheckInTime } from "@/lib/checkIns";
import { WelcomeForm } from "./WelcomeForm";
import styles from "./welcome.module.css";

export const metadata: Metadata = { title: "Welcome · Baseline+" };
export const runtime = "nodejs";

/** New accounts land here once after signing up (see home/layout.tsx). */
export default async function Welcome() {
  const session = await getRequestSession(await headers());
  if (!session) redirect("/log-in");
  const id = session.user.id;
  return (
    <div className={styles.page}>
      <p className={styles.brand}>
        <BrandMark className={styles.mark} />
        Baseline+
      </p>
      <main className={styles.main}>
        <WelcomeForm owner={id} answers={await readAboutYou(id)} time={await getCheckInTime(id)} />
      </main>
    </div>
  );
}
