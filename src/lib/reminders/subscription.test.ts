import { expect, it } from "vitest";
import { isReminderHour, parseSubscription } from "./subscription";

const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

it.each([
  "https://web.push.apple.com/QGx",
  "https://fcm.googleapis.com/fcm/send/abc:def",
  "https://updates.push.services.mozilla.com/wpush/v2/abc",
  "https://wns2-bl2p.notify.windows.com/w/?token=abc",
])("accepts %s", (endpoint) => {
  expect(parseSubscription({ endpoint, expirationTime: null, keys })).toEqual({ endpoint, keys });
});

it.each([
  "http://web.push.apple.com/abc",
  "https://web.push.apple.com.evil.example/abc",
  "https://evilpush.services.mozilla.com/abc",
  "https://169.254.169.254/latest/meta-data",
  "https://fcm.googleapis.com:8443/abc",
  "https://user@fcm.googleapis.com/abc",
  "not a url",
])("refuses %s", (endpoint) => {
  expect(parseSubscription({ endpoint, keys })).toBeNull();
});

it("refuses missing or malformed keys and hours", () => {
  const endpoint = "https://web.push.apple.com/abc";
  expect(parseSubscription(null)).toBeNull();
  expect(parseSubscription({ endpoint })).toBeNull();
  expect(parseSubscription({ endpoint, keys: { ...keys, auth: "no spaces allowed here" } })).toBeNull();
  expect([0, 23].every(isReminderHour)).toBe(true);
  expect([-1, 24, 8.5, "8", null].some(isReminderHour)).toBe(false);
});
