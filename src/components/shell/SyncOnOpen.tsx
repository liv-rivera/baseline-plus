"use client";
import { useEffect } from "react";
import { SYNCED_EVENT } from "@/lib/deviceSync/syncOnOpen";

const HOUR = 60 * 60 * 1000;
let lastAsked = 0;

/**
 * Syncs connected devices when the app is opened or brought back to the front. The server
 * decides whether a sync is due, so this can ask freely. Failures show under Settings >
 * Connected devices rather than interrupting here.
 */
export function SyncOnOpen() {
  useEffect(() => {
    async function sync() {
      if (document.visibilityState !== "visible" || Date.now() - lastAsked < HOUR) return;
      // That page runs its own syncs and shows how they went.
      if (location.pathname === "/home/settings/connections") return;
      lastAsked = Date.now();
      try {
        const response = await fetch("/api/connections/sync", { method: "POST" });
        if (!response.ok) return;
        const { results } = (await response.json()) as { results: { changedDays: number }[] };
        if (results.some((result) => result.changedDays > 0)) window.dispatchEvent(new Event(SYNCED_EVENT));
      } catch {
        // Offline, or the page is closing. The next visit or the daily run catches up.
      }
    }
    void sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  return null;
}
