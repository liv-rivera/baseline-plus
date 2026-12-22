"use client";
import { useEffect, useState } from "react";
import type { CheckInTime } from "@/lib/checkInValues";
import { turnOffReminder, turnOnReminder } from "./reminderActions";
import styles from "./checkInSettings.module.css";

type Support = "checking" | "home-screen" | "unsupported" | "ready";

const HOURS = Array.from({ length: 19 }, (_, i) => i + 5); // 5 AM to 11 PM
const hourName = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const toBytes = (base64Url: string) =>
  Uint8Array.from(atob(base64Url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function ReminderSettings({ owner, publicKey, hour, time }: { owner: string; publicKey: string; hour: number | null; time: CheckInTime }) {
  const [support, setSupport] = useState<Support>("checking");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [chosen, setChosen] = useState(hour ?? (time === "morning" ? 9 : 20));
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState({ ok: true, message: "" });

  useEffect(() => {
    let current = true;
    (async () => {
      // On an iPhone, Safari only allows notifications once the site is on the Home Screen.
      if (!canPush()) return isAppleMobile() ? "home-screen" : "unsupported";
      const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const existing = await registration.pushManager.getSubscription();
      if (current) setSubscription(existing);
      return "ready";
    })()
      .catch((): Support => "unsupported")
      .then((result) => current && setSupport(result as Support));
    return () => {
      current = false;
    };
  }, []);

  const run = async (work: () => Promise<{ ok: boolean; message: string }>) => {
    setPending(true);
    setStatus({ ok: true, message: "" });
    try {
      setStatus(await work());
    } catch {
      setStatus({ ok: false, message: "That didn't work. Please try again." });
    } finally {
      setPending(false);
    }
  };

  const save = () =>
    run(async () => {
      // Asked first, while the browser still counts this as a response to the tap.
      if ((await Notification.requestPermission()) !== "granted")
        return { ok: false, message: "Notifications are blocked. Allow them for Baseline+ in your device's settings, then try again." };
      const registration = await navigator.serviceWorker.ready;
      const active = subscription ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
      const result = await turnOnReminder(owner, {
        subscription: active.toJSON(),
        hour: chosen,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        first: !on,
      });
      if (result.ok) setSubscription(active);
      return result;
    });

  const stop = () =>
    run(async () => {
      if (!subscription) return { ok: true, message: "" };
      const result = await turnOffReminder(owner, subscription.endpoint);
      if (result.ok) {
        await subscription.unsubscribe();
        setSubscription(null);
      }
      return result;
    });

  const on = subscription !== null && hour !== null;
  return (
    <section id="reminder" className={styles.section}>
      <h2>Daily reminder</h2>
      <p className={styles.note}>
        One notification a day, only if you haven&apos;t checked in yet. Tap it to open today&apos;s check-in.
      </p>
      {support === "home-screen" && (
        <>
          <p>On an iPhone or iPad, add Baseline+ to your Home Screen first:</p>
          <ol className={styles.steps}>
            <li>In Safari, tap the Share button.</li>
            <li>Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
            <li>Open Baseline+ from its new icon, sign in, and come back to this page.</li>
          </ol>
        </>
      )}
      {support === "unsupported" && <p>This browser can&apos;t show notifications. Try your phone, or another browser.</p>}
      {support === "ready" && (
        <div className={styles.reminder}>
          <label>
            Remind me around{" "}
            <select value={chosen} onChange={(event) => setChosen(Number(event.target.value))} disabled={pending}>
              {HOURS.map((h) => <option key={h} value={h}>{hourName(h)}</option>)}
            </select>
          </label>
          <button type="button" onClick={save} disabled={pending || (on && chosen === hour)}>
            {on ? "Save time" : "Turn on for this device"}
          </button>
          {on && (
            <button type="button" className={styles.quiet} onClick={stop} disabled={pending}>
              Turn off
            </button>
          )}
        </div>
      )}
      {support === "ready" && (
        <p className={styles.note}>
          {on ? `On for this device, around ${hourName(hour)}. ` : ""}It arrives within the hour after the time you pick.
        </p>
      )}
      <p role="status" className={status.ok ? styles.ok : styles.problem}>{status.message}</p>
    </section>
  );
}
