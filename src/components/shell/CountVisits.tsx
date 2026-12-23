"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { pageFeature } from "@/lib/usageFeatures";

// The server keeps one row a day, so asking again the same day would be wasted.
const sent = new Set<string>();

/** Reports which page was opened. Only rendered for people whose use is counted (see home/layout.tsx). */
export function CountVisits() {
  const page = pageFeature(usePathname() ?? "");
  useEffect(() => {
    if (!page) return;
    const key = `${new Date().toISOString().slice(0, 10)} ${page}`;
    if (sent.has(key)) return;
    sent.add(key);
    fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page }),
      keepalive: true,
    }).catch(() => sent.delete(key));
  }, [page]);
  return null;
}
