import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { readAboutYou } from "@/lib/aboutYouRepository";
import { AboutYouForm } from "./AboutYouForm";
import styles from "../settings.module.css";

export const metadata = { title: "About you · Baseline+" };

export default async function AboutYouSettings() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  return (
    <>
      <p className={styles.lede}>Your age, conditions and fitness goals. Every question is optional.</p>
      <AboutYouForm owner={session.user.id} answers={await readAboutYou(session.user.id)} />
    </>
  );
}
