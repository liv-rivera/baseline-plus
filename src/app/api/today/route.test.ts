import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ session: vi.fn(), readTodaySummary: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/todaySummary", () => ({ readTodaySummary: m.readTodaySummary }));
vi.mock("@/lib/database", () => ({ getDatabasePool: vi.fn() }));
import { GET } from "./route";

const get = (query = "") => GET(new Request(`http://localhost/api/today${query}`));

beforeEach(() => {
  m.session.mockReset().mockResolvedValue({ user: { id: "owner-1" } });
  m.readTodaySummary.mockReset().mockResolvedValue({ date: "2026-11-01" });
});
afterEach(() => vi.useRealTimers());

it("reads the summary for the phone's date", async () => {
  const response = await get("?date=2026-11-01");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ date: "2026-11-01" });
  expect(m.readTodaySummary).toHaveBeenCalledWith("owner-1", "2026-11-01");
});

it("falls back to the UTC date", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-19T05:00:00Z") });
  await get();
  expect(m.readTodaySummary).toHaveBeenCalledWith("owner-1", "2026-12-19");
});

it("refuses signed-out requests and bad dates", async () => {
  m.session.mockResolvedValueOnce(null);
  expect((await get("?date=2026-11-01")).status).toBe(401);
  expect((await get("?date=2026-13-01")).status).toBe(400);
  expect(m.readTodaySummary).not.toHaveBeenCalled();
});

it("hides database errors", async () => {
  m.readTodaySummary.mockRejectedValueOnce(new Error("secret"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await get("?date=2026-11-01");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
