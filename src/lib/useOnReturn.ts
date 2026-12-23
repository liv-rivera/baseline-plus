"use client";
import { useEffect, useEffectEvent } from "react";

/** Calls back when the window or tab gets focus. */
export function subscribeToFocus(onChange: () => void) {
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** Coming back to a tab fires both events, and one check covers them. */
const SAME_MOMENT_MS = 1000;

/** Runs `check` each time someone comes back to this tab, for changes made in another tab or on the phone. */
export function useOnReturn(check: () => void) {
  const run = useEffectEvent(check);
  useEffect(() => {
    let last = -Infinity;
    return subscribeToFocus(() => {
      if (document.visibilityState === "hidden" || performance.now() - last < SAME_MOMENT_MS) return;
      last = performance.now();
      run();
    });
  }, []);
}
