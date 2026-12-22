import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/reminders/reminders", () => ({ sendDueReminders: send }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: vi.fn() }));
import vercel from "../../../../../vercel.json";
import { GET } from "./route";

const call = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/check-in-reminders", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  send.mockReset().mockResolvedValue({ sent: 1, expired: 0, failed: 0 });
  vi.stubEnv("CRON_SECRET", "s3cret");
  vi.stubEnv("VAPID_PUBLIC_KEY", "public");
  vi.stubEnv("VAPID_PRIVATE_KEY", "private");
});
afterEach(() => vi.unstubAllEnvs());

it("runs only for the scheduler, and never when no secret is set", async () => {
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(401);
  expect(send).not.toHaveBeenCalled();
});

it("sends what's due, and leaves the database alone when push isn't set up", async () => {
  expect(await (await call("Bearer s3cret")).json()).toEqual({ sent: 1, expired: 0, failed: 0 });
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  expect(await (await call("Bearer s3cret")).json()).toEqual({ sent: 0, expired: 0, failed: 0 });
  expect(send).toHaveBeenCalledTimes(1);
});

it("is scheduled once in every hour of the day", () => {
  const schedules = vercel.crons.filter((c) => c.path === "/api/cron/check-in-reminders").map((c) => c.schedule);
  expect(new Set(schedules)).toEqual(new Set(Array.from({ length: 24 }, (_, hour) => `0 ${hour} * * *`)));
  expect(schedules).toHaveLength(24);
});
