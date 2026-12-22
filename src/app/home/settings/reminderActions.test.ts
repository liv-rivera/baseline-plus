import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), save: vi.fn(), remove: vi.fn(), confirm: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: mocks.session }));
vi.mock("@/lib/reminders/reminders", () => ({ saveReminder: mocks.save, removeReminder: mocks.remove, sendConfirmation: mocks.confirm }));
const { turnOffReminder, turnOnReminder } = await import("./reminderActions");

const subscription = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };
const input = { subscription, hour: 20, timeZone: "Pacific/Honolulu", first: true };

beforeEach(() => {
  vi.stubEnv("VAPID_PUBLIC_KEY", "public");
  vi.stubEnv("VAPID_PRIVATE_KEY", "private");
  mocks.session.mockReset().mockResolvedValue({ user: { id: "u1" } });
  mocks.save.mockReset().mockResolvedValue(true);
  mocks.remove.mockReset();
  mocks.confirm.mockReset().mockResolvedValue("sent");
});
afterEach(() => vi.unstubAllEnvs());

it("saves the reminder and sends one straight away the first time only", async () => {
  expect(await turnOnReminder("u1", input)).toMatchObject({ ok: true, message: expect.stringMatching(/on its way/) });
  expect(mocks.save).toHaveBeenCalledWith("u1", subscription, 20, "Pacific/Honolulu");
  expect(await turnOnReminder("u1", { ...input, hour: 21, first: false })).toEqual({ ok: true, message: "Saved the new time." });
  expect(mocks.confirm).toHaveBeenCalledTimes(1);
});

it("refuses another account, an unknown push address and a bad hour", async () => {
  expect((await turnOnReminder("u2", input)).ok).toBe(false);
  expect((await turnOffReminder("u2", subscription.endpoint)).ok).toBe(false);
  expect((await turnOnReminder("u1", { ...input, subscription: { ...subscription, endpoint: "https://evil.example/" } })).ok).toBe(false);
  expect((await turnOnReminder("u1", { ...input, hour: 25 })).ok).toBe(false);
  expect(mocks.save).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});
