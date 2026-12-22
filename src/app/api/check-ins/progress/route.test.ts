import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ session: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/checkInProgress", () => ({ readCheckInProgress: m.read }));
vi.mock("@/lib/database", () => ({ getDatabasePool: vi.fn() }));
import { GET } from "./route";

const get = (query = "") => GET(new Request(`http://localhost/api/check-ins/progress${query}`));

beforeEach(() => {
  m.session.mockReset().mockResolvedValue({ user: { id: "owner-1" } });
  m.read.mockReset().mockResolvedValue({ checkIns: 3 });
});

it("reads the signed-in person's progress for the phone's date, uncached", async () => {
  const response = await get("?date=2026-12-21");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ checkIns: 3 });
  expect(m.read).toHaveBeenCalledWith("owner-1", "2026-12-21");
});

it("refuses signed-out requests and bad dates", async () => {
  m.session.mockResolvedValueOnce(null);
  expect((await get("?date=2026-12-21")).status).toBe(401);
  expect((await get("?date=2026-02-30")).status).toBe(400);
  expect(m.read).not.toHaveBeenCalled();
});

it("hides database errors", async () => {
  m.read.mockRejectedValueOnce(new Error("secret"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await get("?date=2026-12-21");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
