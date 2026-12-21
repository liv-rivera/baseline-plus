import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { syncEveryone } = vi.hoisted(() => ({ syncEveryone: vi.fn() }));
vi.mock("@/lib/deviceSync/sync", () => ({ syncEveryone }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: vi.fn() }));
import { GET } from "./route";

const call = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/device-sync", { headers: authorization ? { authorization } : {} }));

beforeEach(() => syncEveryone.mockReset().mockResolvedValue({ synced: 1, failed: 0, waiting: 0 }));
afterEach(() => vi.unstubAllEnvs());

it("runs only for the scheduler, and never when no secret is set", async () => {
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "s3cret");
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  expect(syncEveryone).not.toHaveBeenCalled();
  expect(await (await call("Bearer s3cret")).json()).toEqual({ synced: 1, failed: 0, waiting: 0 });
});
