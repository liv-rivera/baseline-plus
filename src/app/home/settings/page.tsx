import { redirect } from "next/navigation";

/** /home/settings opens the Account page. Keeps the old Google-link error flag working. */
export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  redirect(error ? `/home/settings/account?error=${encodeURIComponent(error)}` : "/home/settings/account");
}
