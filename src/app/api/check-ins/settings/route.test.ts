import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  listCheckInFields: vi.fn(),
  getCheckInTime: vi.fn(),
  getFluidUnit: vi.fn(),
  recentCheckInTags: vi.fn(),
}));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/checkIns", () => ({
  listCheckInFields: m.listCheckInFields,
  getCheckInTime: m.getCheckInTime,
  getFluidUnit: m.getFluidUnit,
  recentCheckInTags: m.recentCheckInTags,
}));
import { GET } from "./route";

const get = () => GET(new Request("http://localhost/api/check-ins/settings"));

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.session.mockResolvedValue({ user: { id: "owner-1" } });
  m.listCheckInFields.mockResolvedValue([{ id: "f1", label: "Energy", kind: "score" }]);
  m.getCheckInTime.mockResolvedValue("evening");
  m.getFluidUnit.mockResolvedValue("oz");
  m.recentCheckInTags.mockResolvedValue(["travel"]);
});

it("returns the owner's fields and settings", async () => {
  const response = await get();
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({
    checkInTime: "evening",
    fluidUnit: "oz",
    fields: [{ id: "f1", label: "Energy" }],
    recentTags: ["travel"],
    faces: ["😞", "😐", "🙂", "😃"],
  });
  expect(body.limits.note).toBe(240);
  for (const fn of [m.listCheckInFields, m.getCheckInTime, m.getFluidUnit, m.recentCheckInTags])
    expect(fn).toHaveBeenCalledWith("owner-1");
});

it("refuses signed-out requests", async () => {
  m.session.mockResolvedValueOnce(null);
  expect((await get()).status).toBe(401);
  expect(m.listCheckInFields).not.toHaveBeenCalled();
});

it("hides database errors", async () => {
  m.listCheckInFields.mockRejectedValueOnce(new Error("secret"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await get();
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
